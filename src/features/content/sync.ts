/**
 * The courses part of a sync:
 *  1. sends the courses joined or left here, and gets the server's course list;
 *  2. downloads every studied course whose content differs from this browser's copy;
 *  3. deletes the courses no longer studied.
 *
 * Interrupted, the next sync picks up where it stopped. Pictures are not part of it: a page
 * loads the ones it shows, and `keepImages` (images.ts) brings the rest for reading offline.
 */
import { SNAPSHOT_FORMAT, type CourseSnapshot, type ListedCourse } from '@/catalog/snapshot';
import { CATALOG_SCHEMA_VERSION } from '@/catalog/types';
import type { Db } from '@/db/database';
import { SyncError } from '@/features/sync/api';
import { writeUnlessStopped } from '@/features/sync/engine';

import { applyServerEnrollments, installCourse, loadEnrollments, loadInstalledVersions, removeUnstudied, saveListing } from './storage';

export interface EnrollmentChange {
  enroll: string[];
  unenroll: string[];
}

/** What course sync needs from the server; `features/sync/api.ts` implements it over HTTP. */
export interface ContentApi {
  catalog(): Promise<ListedCourse[]>;
  /** Joins and leaves courses; returns the course list after the change. */
  enrollments(change: EnrollmentChange): Promise<ListedCourse[]>;
  snapshot(courseId: string, version: number): Promise<CourseSnapshot>;
}

export interface CoursesResult {
  /** Course versions downloaded and installed. */
  installed: number;
  /** Downloaded courses removed because the account no longer studies them. */
  removed: number;
}

export async function syncCourses(db: Db, api: ContentApi, stopped: () => boolean = () => false): Promise<CoursesResult> {
  const result: CoursesResult = { installed: 0, removed: 0 };

  // 1. Enrollments, both ways.
  const pending = (await loadEnrollments(db)).filter((e) => e.pending);
  const listing = pending.length
    ? await api.enrollments({
        enroll: pending.filter((e) => e.enrolled).map((e) => e.courseId),
        unenroll: pending.filter((e) => !e.enrolled).map((e) => e.courseId),
      })
    : await api.catalog();
  const wrote = await writeUnlessStopped(db, stopped, async (tx) => {
    await saveListing(tx, listing);
    await applyServerEnrollments(tx, listing, pending);
  });
  if (!wrote) return result;

  // 2. New and changed courses.
  const studied = new Set((await loadEnrollments(db)).filter((e) => e.enrolled).map((e) => e.courseId));
  const have = await loadInstalledVersions(db);
  for (const course of listing) {
    // A course made for a newer app stays as this browser has it until the site is updated.
    if (!studied.has(course.id) || course.schemaVersion !== CATALOG_SCHEMA_VERSION) continue;
    if (have.get(course.id)?.contentHash === course.contentHash) continue;
    const snapshot = await api.snapshot(course.id, course.version);
    checkSnapshot(snapshot, course);
    if (!(await writeUnlessStopped(db, stopped, (tx) => installCourse(tx, snapshot)))) return result;
    result.installed++;
  }

  // 3. Courses left.
  await writeUnlessStopped(db, stopped, async (tx) => {
    result.removed = await removeUnstudied(tx);
  });
  return result;
}

/** The file is the version the list promised, in a format this app reads. */
function checkSnapshot(s: CourseSnapshot, course: ListedCourse): void {
  const ok =
    s?.format === SNAPSHOT_FORMAT &&
    s.schemaVersion === CATALOG_SCHEMA_VERSION &&
    s.courseId === course.id &&
    s.version === course.version &&
    s.contentHash === course.contentHash &&
    s.course?.id === course.id &&
    [s.chapters, s.cards, s.questions].every(Array.isArray) &&
    typeof s.images === 'object' &&
    typeof s.figures === 'object';
  if (!ok) throw new SyncError('server', `Course ${course.id} v${course.version} is not what the list says`);
}
