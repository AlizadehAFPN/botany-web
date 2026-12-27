import { describe, expect, it } from 'vitest';

import type { CourseSnapshot, ListedCourse, SnapshotImage } from '@/catalog/snapshot';
import type { Db } from '@/db/database';
import { markChapterOpened } from '@/features/reader/storage';
import { openTestDatabase } from '@/test/database';
import { seedSnapshot } from '@/test/seed';

import { courseChoices } from '../hooks';
import { loadCatalog } from '../load';
import { claimLocalCourses, loadEnrollments, loadInstalledVersions, loadListing, setEnrolled } from '../storage';
import { syncCourses, type ContentApi, type EnrollmentChange } from '../sync';

const PLANT = 'plant-anatomy-physiology';
const CHEMISTRY = 'chemistry';

/** The server's courses and one account's enrollments, as the Worker keeps them. */
class FakeServer implements ContentApi {
  courses = new Map<string, { versions: CourseSnapshot[]; archived: boolean }>();
  enrolled = new Set<string>();
  served: string[] = [];

  publish(snapshot: CourseSnapshot) {
    const course = this.courses.get(snapshot.courseId) ?? { versions: [], archived: false };
    course.versions.push(snapshot);
    this.courses.set(snapshot.courseId, course);
  }

  async catalog(): Promise<ListedCourse[]> {
    return [...this.courses.entries()]
      .filter(([id, c]) => !c.archived || this.enrolled.has(id))
      .map(([id, c]) => {
        const s = c.versions[c.versions.length - 1];
        return {
          id,
          kind: s.course.kind,
          title: s.course.title,
          description: s.course.description,
          version: s.version,
          publishedAt: s.publishedAt,
          chapters: s.chapters.length,
          cards: s.cards.length,
          questions: s.questions.length,
          bytes: 1000,
          contentHash: s.contentHash,
          schemaVersion: s.schemaVersion,
          enrolled: this.enrolled.has(id),
          archived: c.archived,
        };
      });
  }

  async enrollments({ enroll, unenroll }: EnrollmentChange): Promise<ListedCourse[]> {
    for (const id of enroll) if (this.courses.has(id) && !this.courses.get(id)!.archived) this.enrolled.add(id);
    for (const id of unenroll) this.enrolled.delete(id);
    return this.catalog();
  }

  async snapshot(courseId: string, version: number): Promise<CourseSnapshot> {
    this.served.push(`${courseId}@${version}`);
    const s = this.courses.get(courseId)?.versions.find((v) => v.version === version);
    if (!s) throw new Error('404');
    return structuredClone(s);
  }
}

const image: SnapshotImage = { sha256: 'f'.repeat(64), bytes: 100, width: 10, height: 10, type: 'image/png' };

/** A new version of a course: one card reworded and one new image. */
function nextVersion(courseId: string, changes: Partial<CourseSnapshot> = {}): CourseSnapshot {
  const s = structuredClone(seedSnapshot(courseId)!);
  s.version = 2;
  s.contentHash = 'changed000000002';
  s.cards[0].backText = 'reworded';
  s.images[`courses/${courseId}/new.png`] = image;
  return { ...s, ...changes };
}

function newCourse(id: string): CourseSnapshot {
  const base = structuredClone(seedSnapshot(CHEMISTRY)!);
  return {
    ...base,
    courseId: id,
    contentHash: `${id}-hash`.padEnd(16, '0').slice(0, 16),
    course: { ...base.course, id, title: `Course ${id}`, chapterIds: [] },
    chapters: [],
    images: {},
  };
}

function serverWith(...enrolled: string[]): FakeServer {
  const server = new FakeServer();
  server.publish(seedSnapshot(PLANT)!);
  server.publish(seedSnapshot(CHEMISTRY)!);
  server.enrolled = new Set(enrolled);
  return server;
}

const studied = async (db: Db) => (await loadEnrollments(db)).filter((e) => e.enrolled).map((e) => e.courseId);
const pending = async (db: Db) => (await loadEnrollments(db)).filter((e) => e.pending).map((e) => e.courseId);
const shown = async (db: Db) => (await loadCatalog(db)).courses.map((c) => c.id);

describe('courses in a browser', () => {
  it('starts empty, and takes the courses of the account in library order', async () => {
    const server = serverWith(PLANT, CHEMISTRY);
    const db = await openTestDatabase();
    expect(await shown(db)).toEqual([]);

    expect(await syncCourses(db, server)).toEqual({ installed: 2, removed: 0 });
    expect(await shown(db)).toEqual([PLANT, CHEMISTRY]);
    expect((await loadCatalog(db)).totals.cards).toBe(seedSnapshot(PLANT)!.cards.length + seedSnapshot(CHEMISTRY)!.cards.length);

    // Up to date now: the next sync downloads nothing.
    server.served = [];
    expect(await syncCourses(db, server)).toEqual({ installed: 0, removed: 0 });
    expect(server.served).toEqual([]);
  });

  it('finds every picture of a course at its own address', async () => {
    const db = await openTestDatabase();
    await syncCourses(db, serverWith(PLANT));
    const [asset, picture] = Object.entries(seedSnapshot(PLANT)!.images)[0];
    expect((await loadCatalog(db)).image(asset)).toEqual({ uri: `/api/v1/images/${picture.sha256}` });
  });

  it('downloads a new version, and shows it', async () => {
    const server = serverWith(PLANT);
    const db = await openTestDatabase();
    await syncCourses(db, server);
    server.publish(nextVersion(PLANT));
    server.served = [];

    expect(await syncCourses(db, server)).toEqual({ installed: 1, removed: 0 });
    expect(server.served).toEqual([`${PLANT}@2`]);
    const catalog = await loadCatalog(db);
    expect(catalog.versions.get(PLANT)).toEqual({ version: 2, contentHash: 'changed000000002' });
    expect(catalog.card(seedSnapshot(PLANT)!.cards[0].id)?.backText).toBe('reworded');
  });

  it('downloads a course joined here, and removes it once left', async () => {
    const server = serverWith(PLANT);
    server.publish(newCourse('genetics'));
    const db = await openTestDatabase();
    await syncCourses(db, server);
    expect((await loadListing(db)).map((c) => c.id)).toEqual([PLANT, CHEMISTRY, 'genetics']);

    await setEnrolled(db, 'genetics', true);
    expect(await shown(db)).toEqual([PLANT]); // not downloaded yet
    await syncCourses(db, server);
    expect(server.enrolled.has('genetics')).toBe(true);
    expect(await shown(db)).toEqual([PLANT, 'genetics']);

    await setEnrolled(db, 'genetics', false);
    expect(await shown(db)).toEqual([PLANT]); // gone at once
    expect(await syncCourses(db, server)).toEqual({ installed: 0, removed: 1 });
    expect(server.enrolled.has('genetics')).toBe(false);
    expect([...(await loadInstalledVersions(db)).keys()]).toEqual([PLANT]);
  });

  it('keeps a change made while offline until the server has it', async () => {
    const server = serverWith(PLANT, CHEMISTRY);
    const db = await openTestDatabase();
    await syncCourses(db, server);
    await setEnrolled(db, CHEMISTRY, false);
    expect(await pending(db)).toEqual([CHEMISTRY]);
    await syncCourses(db, server);
    expect(server.enrolled.has(CHEMISTRY)).toBe(false);
    expect(await studied(db)).toEqual([PLANT]);
    expect(await pending(db)).toEqual([]);
  });

  it('adds the courses of a browser with progress to the account it connects to', async () => {
    const db = await openTestDatabase();
    await syncCourses(db, serverWith(PLANT));
    await claimLocalCourses(db);
    expect(await pending(db)).toEqual([]); // nothing studied: the account decides

    await markChapterOpened(db, `${PLANT}.x`, 1);
    await claimLocalCourses(db);
    const other = serverWith(CHEMISTRY);
    await syncCourses(db, other);
    expect([...other.enrolled].sort()).toEqual([CHEMISTRY, PLANT]);
  });

  it('leaves a course made for a newer app as it is here', async () => {
    const server = serverWith(PLANT);
    const db = await openTestDatabase();
    await syncCourses(db, server);
    server.publish(nextVersion(PLANT, { schemaVersion: 99 }));
    await syncCourses(db, server);
    expect((await loadCatalog(db)).versions.get(PLANT)?.version).toBe(seedSnapshot(PLANT)!.version);
  });

  it('rejects a course file that is not what the list promised', async () => {
    const server = serverWith(PLANT);
    server.snapshot = async () => ({ ...seedSnapshot(PLANT)!, version: 7 });
    const db = await openTestDatabase();
    await expect(syncCourses(db, server)).rejects.toMatchObject({ kind: 'server' });
    expect((await loadInstalledVersions(db)).size).toBe(0);
  });

  it('writes nothing once stopped (disconnected while syncing)', async () => {
    const db = await openTestDatabase();
    await syncCourses(db, serverWith(PLANT), () => true);
    expect(await studied(db)).toEqual([]);
    expect(await loadListing(db)).toEqual([]);
  });
});

describe('the course list', () => {
  it("follows the server's list, and says what is waiting", async () => {
    const server = serverWith(PLANT);
    server.publish(nextVersion(PLANT));
    const { version, contentHash } = seedSnapshot(PLANT)!;
    const choices = courseChoices(
      await server.catalog(),
      [{ courseId: PLANT, enrolled: true, changedAt: 1, pending: false }],
      new Map([[PLANT, { version, contentHash }]]),
    );
    expect(choices.map((c) => [c.course.id, c.enrolled, c.onDevice, c.updateWaiting])).toEqual([
      [PLANT, true, true, true],
      [CHEMISTRY, false, false, false],
    ]);
  });
});
