/**
 * The real courses, for the tests that check the site against real content. They are not part of
 * this repository; they come from a checkout of the phone app beside it (or at BOTANY_APP).
 * Without one, vitest.config.ts leaves out every test that imports this file.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';

import { Catalog } from '@/catalog/catalog';
import type { CourseSnapshot } from '@/catalog/snapshot';

const FOLDER = path.join(process.env.BOTANY_APP ?? path.join(process.cwd(), '..', 'Botany'), 'src/catalog/generated/seed');

const seedCourses = ['plant-anatomy-physiology', 'chemistry', 'persian'].map(
  (id) => JSON.parse(readFileSync(path.join(FOLDER, `${id}.json`), 'utf8')) as CourseSnapshot,
);

export function seedSnapshot(courseId: string): CourseSnapshot | undefined {
  return seedCourses.find((s) => s.courseId === courseId);
}

export function seedCatalog(): Catalog {
  return new Catalog(seedCourses, (image) => ({ uri: `/api/v1/images/${image.sha256}` }));
}
