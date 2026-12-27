/** The course list (which courses there are, which ones are studied here) and joining or leaving one. */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { ListedCourse } from '@/catalog/snapshot';
import { CATALOG_SCHEMA_VERSION } from '@/catalog/types';
import { useDb, type Db } from '@/db/database';
import { queryKeys } from '@/db/queries';
import { announce } from '@/db/tabs';

import { refreshCatalog } from './load';
import { loadEnrollments, loadInstalledVersions, loadListing, setEnrolled, type Enrollment } from './storage';

export interface CourseChoice {
  course: ListedCourse;
  enrolled: boolean;
  /** Its content is in this browser. */
  onDevice: boolean;
  /** The server has a newer version than this browser's. */
  updateWaiting: boolean;
  /** No longer offered: once left, it cannot be joined again. */
  archived: boolean;
}

/** Every course the user can study, in library order: the server's list as of the last sync. */
export function courseChoices(
  listing: readonly ListedCourse[],
  enrollments: readonly Enrollment[],
  installed: ReadonlyMap<string, { version: number; contentHash: string }>,
): CourseChoice[] {
  const enrolled = new Map(enrollments.map((e) => [e.courseId, e.enrolled]));
  return listing.map((c) => {
    const have = installed.get(c.id);
    return {
      course: c,
      enrolled: enrolled.get(c.id) ?? false,
      onDevice: !!have,
      updateWaiting: !!have && have.contentHash !== c.contentHash && c.schemaVersion === CATALOG_SCHEMA_VERSION,
      archived: c.archived,
    };
  });
}

async function loadCourseChoices(db: Db): Promise<CourseChoice[]> {
  const [listing, enrollments, installed] = await Promise.all([loadListing(db), loadEnrollments(db), loadInstalledVersions(db)]);
  return courseChoices(listing, enrollments, installed);
}

export function useCourseChoices() {
  const db = useDb();
  return useQuery({ queryKey: queryKeys.courses, queryFn: () => loadCourseChoices(db) });
}

/**
 * Joins or leaves a course here; the server hears of it at the next sync. A course whose
 * content is already here shows up (or goes) at once.
 */
export function useSetEnrolled() {
  const db = useDb();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ courseId, enrolled }: { courseId: string; enrolled: boolean }) => {
      await setEnrolled(db, courseId, enrolled);
      return refreshCatalog(db);
    },
    onSuccess: (catalogChanged) => {
      announce('courses');
      // Screens built from the catalog start over when it changed; otherwise only the course list.
      return queryClient.invalidateQueries(catalogChanged ? undefined : { queryKey: queryKeys.courses });
    },
  });
}
