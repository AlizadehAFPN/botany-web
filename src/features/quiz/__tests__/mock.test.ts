/** The mock exam of each course, built from the real bundled content. */
import { describe, expect, it } from 'vitest';

import type { OpenQuestion } from '@/catalog/types';
import { seedCatalog } from '@/test/seed';
import { shelfOf } from '@/features/library/shelf';
import type { ReadingMark } from '@/features/reader/next';

import { PRIORITY_TAG } from '../bank';
import { scoreAnswers, tickResponse } from '../grading';
import { examUse } from '../kinds';
import { buildExamItems } from '../materialize';
import { MOCK_SIZE, mockConfig, mockPlans, mockSet } from '../mock';
import { askedIn, type LastAnswer } from '../standing';
import type { Outcome } from '../types';

const catalog = seedCatalog();
const PLANT = 'plant-anatomy-physiology';
const jozve = shelfOf(catalog, PLANT).find((volume) => volume.kind === 'jozve')!;
const NONE: ReadonlyMap<string, LastAnswer> = new Map();
const UNREAD: ReadonlyMap<string, ReadingMark> = new Map();

const read = (ids: readonly string[]) => new Map<string, ReadingMark>(ids.map((id) => [id, { openedAt: 1, completedAt: 2 }]));
const plans = (courseId: string, marks = UNREAD) => mockPlans(catalog, courseId, marks)!;

function question(id: string, tags: string[] = []): OpenQuestion {
  return { id, courseId: 'c', chapterId: 'c.1', type: 'open', prompt: [], answer: [], explanation: [], tags };
}

const answered = (list: [id: string, outcome: Outcome][]) =>
  new Map<string, LastAnswer>(list.map(([id, outcome]) => [id, { outcome, answeredAt: 1 }]));

describe('mockPlans', () => {
  it('offers one in every course that has questions, in the size of its kind', () => {
    expect(plans('chemistry').all).toMatchObject({ count: 10, minutes: 60 });
    expect(plans(PLANT).all).toMatchObject({ count: 10, minutes: 60 });
    expect(plans('persian').all).toMatchObject({ count: 20, minutes: 20 });
    expect(mockPlans(catalog, 'gone', UNREAD)).toBeNull();
  });

  it('is made from the professor\'s notes where there are some', () => {
    const fromNotes = new Set(askedIn(catalog, jozve.chapterIds).map((q) => q.id));
    const all = plans(PLANT).all.groups.flatMap((g) => g.questions);
    expect(all).toHaveLength(fromNotes.size);
    expect(all.every((q) => fromNotes.has(q.id))).toBe(true);
  });

  it('keeps the marks earlier versions of the app and the web site use', () => {
    expect(plans('chemistry').mark).toBe('likely:chemistry');
    expect(plans(PLANT).mark).toBe(`book:${PLANT}:jozve`);
    expect(plans('persian').mark).toBe('course:persian');
  });

  it('asks everything before a chapter is read, without offering a choice', () => {
    expect(plans(PLANT)).toMatchObject({ first: 'all', choice: false, read: { count: 0, available: 0 } });
  });

  it('counts only chapters marked read, and not ones only opened', () => {
    const [first, second] = jozve.chapterIds.filter((id) => askedIn(catalog, [id]).length > 0);
    const marks = read([first]);
    marks.set(second, { openedAt: 1, completedAt: null });
    const result = plans(PLANT, marks);
    expect(result.read.available).toBe(askedIn(catalog, [first]).length);
    expect(result.choice).toBe(true);
  });

  it('offers the read chapters first once they make a full exam', () => {
    const half = jozve.chapterIds.slice(0, Math.ceil(jozve.chapterIds.length / 2));
    const result = plans(PLANT, read(half));
    expect(result.read.count).toBe(MOCK_SIZE.written.questions);
    expect(result).toMatchObject({ first: 'read', choice: true });
    // With everything read the two are one.
    expect(plans(PLANT, read(jozve.chapterIds))).toMatchObject({ first: 'read', choice: false });
  });
});

describe('mockSet', () => {
  const { groups } = plans('chemistry').all;

  it('asks from every part of the notes, each question once', () => {
    for (let seed = 1; seed <= 25; seed++) {
      const picked = mockSet(groups, NONE, seed, 10);
      expect(new Set(picked.map((q) => q.id)).size).toBe(10);
      for (const group of groups) expect(picked.some((q) => group.questions.includes(q))).toBe(true);
    }
  });

  it('is the same for the same seed', () => {
    expect(mockSet(groups, NONE, 7, 10)).toEqual(mockSet(groups, NONE, 7, 10));
  });

  it('asks everything there is when that is less than an exam', () => {
    const small = [{ questions: [question('a'), question('b'), question('c')] }, { questions: [question('d')] }];
    expect(mockSet(small, NONE, 3, 10).map((q) => q.id).sort()).toEqual(['a', 'b', 'c', 'd']);
    expect(mockSet([], NONE, 3, 10)).toEqual([]);
  });

  it('leans on the important and the missed questions, and off the known ones', () => {
    const group = { questions: [question('important', [PRIORITY_TAG]), question('missed'), question('plain'), question('known')] };
    const last = answered([['known', 'correct'], ['missed', 'wrong']]);
    const times: Record<string, number> = { important: 0, missed: 0, plain: 0, known: 0 };
    for (let seed = 1; seed <= 600; seed++) times[mockSet([group], last, seed, 1)[0].id]++;
    expect(times.important).toBeGreaterThan(times.missed);
    expect(times.missed).toBeGreaterThan(times.plain);
    expect(times.plain).toBeGreaterThan(times.known);
  });
});

describe('the mock exam', () => {
  const { all, mark } = plans(PLANT);
  const config = mockConfig(all, mark, NONE, 42);

  it('is timed and marked at the end', () => {
    expect(config).toMatchObject({ count: 10, timeLimit: 60, feedback: 'end', sources: { bank: true, cards: false }, mock: mark });
    expect(examUse(config)).toBe('mock');
  });

  it('asks the picked questions, written ones with their mark keys', () => {
    const items = buildExamItems(catalog, config);
    expect(items.map((item) => item.sourceId)).toEqual(config.questionIds);
    for (const item of items) expect(item.kind === 'open' && item.key ? item.key.length : 0).toBeGreaterThanOrEqual(2);
  });

  it('asks multiple choice where the real exam is', () => {
    const persian = plans('persian');
    const items = buildExamItems(catalog, mockConfig(persian.all, persian.mark, NONE, 5));
    expect(items).toHaveLength(20);
    expect(items.every((item) => item.kind !== 'open')).toBe(true);
  });

  it('is graded out of the points ticked', () => {
    const items = buildExamItems(catalog, config);
    const responses = items.map((item, i) =>
      item.kind === 'open' && item.key ? tickResponse(i % 2 === 0 ? item.key.map((_, j) => j) : [], item.key.length) : null,
    );
    expect(scoreAnswers(items, (i) => responses[i]).ratio).toBe(0.5);
  });
});
