/**
 * Which courses are studied here, the courses sync downloaded, and the server's list of courses
 * (stores enrollment, course_content, course_version and course_listing).
 *
 * Joining or leaving a course is saved here first (pending) and sent at the next sync, so it
 * works offline; until then the server's answer never overrides it.
 */
import type { CourseSnapshot, ListedCourse } from '@/catalog/snapshot';
import { write, type Db, type EnrollmentRow, type WriteTx } from '@/db/database';

export interface Enrollment {
  courseId: string;
  enrolled: boolean;
  changedAt: number;
  /** Changed here and not sent yet. */
  pending: boolean;
}

export async function loadEnrollments(db: Db): Promise<Enrollment[]> {
  const rows = await db.getAll('enrollment');
  return rows.map((r) => ({ courseId: r.course_id, enrolled: r.enrolled === 1, changedAt: r.changed_at, pending: r.pending === 1 }));
}

/** The user joined or left a course here. */
export async function setEnrolled(db: Db, courseId: string, enrolled: boolean, at = Date.now()): Promise<void> {
  await db.put('enrollment', { course_id: courseId, enrolled: enrolled ? 1 : 0, changed_at: at, pending: 1 });
}

/**
 * Takes the server's word on which courses this account studies. A change sent in this sync
 * is settled (unless the user changed it again meanwhile); one still waiting is kept.
 */
export async function applyServerEnrollments(
  tx: WriteTx,
  courses: readonly ListedCourse[],
  sent: readonly Enrollment[],
  at = Date.now(),
): Promise<void> {
  const store = tx.objectStore('enrollment');
  const rows = new Map<string, EnrollmentRow>((await store.getAll()).map((r) => [r.course_id, r]));
  for (const e of sent) {
    const row = rows.get(e.courseId);
    if (row?.changed_at === e.changedAt) rows.set(e.courseId, { ...row, pending: 0 });
  }
  const listed = new Map(courses.map((c) => [c.id, c.enrolled ? (1 as const) : (0 as const)]));
  for (const [id, enrolled] of listed) {
    const row = rows.get(id);
    if (!row) rows.set(id, { course_id: id, enrolled, changed_at: at, pending: 0 });
    else if (row.pending === 0) rows.set(id, { ...row, enrolled });
  }
  // A course the server does not list is one this account does not study (or no longer exists).
  for (const [id, row] of rows) if (row.pending === 0 && !listed.has(id)) rows.set(id, { ...row, enrolled: 0 });
  for (const row of rows.values()) await store.put(row);
}

/**
 * When a browser that has progress connects to a sync code, its courses are added to the
 * account rather than replaced by the account's.
 */
export async function claimLocalCourses(db: Db): Promise<void> {
  await write(db, async (tx) => {
    let used = 0;
    for (const name of ['card_state', 'review_log', 'chapter_progress', 'exam_attempt'] as const) used += await tx.objectStore(name).count();
    if (used === 0) return;
    const store = tx.objectStore('enrollment');
    for (const row of await store.getAll()) if (row.enrolled === 1) await store.put({ ...row, pending: 1 });
  });
}

// ── Downloaded courses ──────────────────────────────────────────────────────

/** Every downloaded course version. */
export async function loadInstalled(db: Db): Promise<CourseSnapshot[]> {
  return (await db.getAll('course_content')).map((r) => r.snapshot);
}

/** The downloaded version of one course, if this browser has one. */
export async function loadInstalledCourse(db: Db, courseId: string): Promise<CourseSnapshot | null> {
  return (await db.get('course_content', courseId))?.snapshot ?? null;
}

/** Version and content of each downloaded course, without reading the courses themselves. */
export async function loadInstalledVersions(db: Db): Promise<Map<string, { version: number; contentHash: string }>> {
  const rows = await db.getAll('course_version');
  return new Map(rows.map((r) => [r.course_id, { version: r.version, contentHash: r.content_hash }]));
}

export async function installCourse(tx: WriteTx, snapshot: CourseSnapshot): Promise<void> {
  await tx.objectStore('course_content').put({ course_id: snapshot.courseId, snapshot });
  await tx.objectStore('course_version').put({
    course_id: snapshot.courseId,
    version: snapshot.version,
    content_hash: snapshot.contentHash,
  });
}

/** Deletes downloaded courses no longer studied here; returns how many. */
export async function removeUnstudied(tx: WriteTx): Promise<number> {
  const studied = new Set((await tx.objectStore('enrollment').getAll()).filter((e) => e.enrolled === 1).map((e) => e.course_id));
  const gone = (await tx.objectStore('course_version').getAllKeys()).filter((id) => !studied.has(id));
  for (const id of gone) {
    await tx.objectStore('course_content').delete(id);
    await tx.objectStore('course_version').delete(id);
  }
  return gone.length;
}

// ── The server's course list ────────────────────────────────────────────────

export async function loadListing(db: Db): Promise<ListedCourse[]> {
  return (await db.getAll('course_listing')).sort((a, b) => a.position - b.position).map((r) => r.entry);
}

/**
 * The server's list names a newer version of a course that this browser already installed by
 * itself (an edit made here), so the course does not read as waiting for an update.
 */
export async function setListedVersion(
  tx: WriteTx,
  courseId: string,
  version: { version: number; contentHash: string; publishedAt: number },
): Promise<void> {
  const store = tx.objectStore('course_listing');
  const row = await store.get(courseId);
  if (row && row.entry.version < version.version) await store.put({ ...row, entry: { ...row.entry, ...version } });
}

export async function saveListing(tx: WriteTx, courses: readonly ListedCourse[]): Promise<void> {
  const store = tx.objectStore('course_listing');
  await store.clear();
  for (const [position, entry] of courses.entries()) await store.put({ course_id: entry.id, position, entry });
}
