/** Builds exams from the real bundled content, so content changes are covered too. */
import { describe, expect, it } from 'vitest';

import { seedCatalog } from '@/test/seed';

import { buildExamItems, examPool } from '../materialize';
import type { ExamConfig } from '../types';
import { MIN_WEAKNESS } from '../weakness';

/** The courses bundled with the app. */
const catalog = seedCatalog();

/** More questions than any pool holds, to ask for everything. */
const ALL = 100_000;

const chapterIds = catalog.allChapterIds();
/** A chapter with enough cards and questions for a 5-question exam, whatever the content order. */
const bigChapter = chapterIds.find((id) => {
  const chapter = catalog.chapter(id)!;
  return chapter.cardIds.length + chapter.questionIds.length >= 5;
})!;

function config(overrides: Partial<ExamConfig> = {}): ExamConfig {
  return {
    chapterIds,
    count: 10,
    sources: { bank: true, cards: true },
    timeLimit: 0,
    feedback: 'immediate',
    seed: 123,
    ...overrides,
  };
}

describe('buildExamItems', () => {
  it('returns the requested number of questions from the chosen chapters', () => {
    expect(bigChapter).toBeDefined();
    const items = buildExamItems(catalog, config({ count: 5, chapterIds: [bigChapter] }));
    expect(items).toHaveLength(5);
    expect(items.every((i) => i.chapterId === bigChapter)).toBe(true);
  });

  it('never repeats a source and never exceeds the pool', () => {
    const pool = examPool(catalog, config());
    const items = buildExamItems(catalog, config({ count: ALL }));
    expect(items).toHaveLength(pool.questions.length + pool.cards.length);
    expect(new Set(items.map((i) => i.sourceId)).size).toBe(items.length);
  });

  it('honours the source switches', () => {
    expect(buildExamItems(catalog, config({ sources: { bank: true, cards: false } })).every((i) => i.origin === 'bank')).toBe(true);
    expect(buildExamItems(catalog, config({ sources: { bank: false, cards: true } })).every((i) => i.origin === 'card')).toBe(true);
    expect(buildExamItems(catalog, config({ sources: { bank: false, cards: false } }))).toEqual([]);
  });

  it('is reproducible from its seed', () => {
    expect(buildExamItems(catalog, config())).toEqual(buildExamItems(catalog, config()));
  });

  it('with a weak focus, mostly asks the weakest questions', () => {
    // The two textbooks keep growing as pages are added, so the number of badly known cards follows the pool (10 in 260).
    const plant = ['basics', 'rashed'].flatMap((id) => catalog.book('plant-anatomy-physiology', id)?.chapterIds ?? []);
    const pool = examPool(catalog, config({ chapterIds: plant, sources: { bank: false, cards: true } }));
    // About one card in 26 is badly known; every other one is known well (at the lowest weight).
    const weak = new Set(pool.cards.slice(0, Math.round(pool.cards.length / 26)).map((c) => c.id));
    const weaknessOf = (id: string) => (weak.has(id) ? 1 : MIN_WEAKNESS);
    let hits = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const items = buildExamItems(
        catalog,
        config({ chapterIds: plant, sources: { bank: false, cards: true }, focus: 'weak', seed }),
        weaknessOf,
      );
      expect(items).toHaveLength(10);
      expect(new Set(items.map((i) => i.sourceId)).size).toBe(10);
      hits += items.filter((i) => weak.has(i.sourceId)).length;
    }
    // At random only about 1 question in 26 would be a weak one; weighted, most are.
    expect(pool.cards.length).toBeGreaterThan(100);
    expect(hits / 200).toBeGreaterThan(0.6);
  });

  it('ignores the weakness of questions in a random exam', () => {
    const weaknessOf = () => 1;
    expect(buildExamItems(catalog, config(), weaknessOf)).toEqual(buildExamItems(catalog, config()));
  });

  it('only produces choice questions whose correct indexes point at real options', () => {
    for (const item of buildExamItems(catalog, config({ count: ALL }))) {
      if (item.kind !== 'choice') continue;
      expect(item.correct.length).toBeGreaterThan(0);
      for (const i of item.correct) expect(item.options[i]).toBeDefined();
    }
  });
});

describe('the kind of questions a course asks', () => {
  const chaptersOf = (courseId: string) => catalog.course(courseId)!.chapterIds;
  const whole = (ids: string[]) => buildExamItems(catalog, config({ chapterIds: ids, count: ALL }));

  it('asks a multiple-choice course as four-option questions with one right answer', () => {
    const items = whole(chaptersOf('persian'));
    expect(items).toHaveLength(catalog.questionsIn(chaptersOf('persian')).length);
    expect(items.length).toBeGreaterThan(200);
    for (const item of items) {
      if (item.kind !== 'choice') throw new Error(`${item.sourceId} is not a choice question`);
      expect(item.options).toHaveLength(4);
      expect(item.correct).toHaveLength(1);
      expect(item.explanation.length).toBeGreaterThan(0);
    }
  });

  it('keeps the other courses in writing, also in an exam mixed with a multiple-choice one', () => {
    for (const id of ['plant-anatomy-physiology', 'chemistry']) {
      expect(new Set(whole(chaptersOf(id)).map((i) => i.kind))).toEqual(new Set(['open']));
    }
    const choice = new Set(chaptersOf('persian'));
    for (const item of whole(chapterIds)) expect(item.kind).toBe(choice.has(item.chapterId) ? 'choice' : 'open');
  });

  it('can ask every question of one of its chapters, each once, in another order each time', () => {
    for (const id of chaptersOf('persian')) {
      const { questionIds } = catalog.chapter(id)!;
      const quiz = (seed: number) =>
        buildExamItems(catalog, config({ chapterIds: [id], count: questionIds.length, sources: { bank: true, cards: false }, seed })).map((i) => i.sourceId);
      expect(quiz(1).toSorted()).toEqual(questionIds.toSorted());
      expect(quiz(2).toSorted()).toEqual(questionIds.toSorted());
      expect(quiz(1)).not.toEqual(quiz(2));
    }
  });
});

describe('bundled content', () => {
  it('has every referenced image bundled', () => {
    const json = JSON.stringify(chapterIds.map((id) => catalog.chapter(id)));
    const assets = [...json.matchAll(/"asset":"([^"]+)"/g)].map((m) => m[1]);
    for (const asset of assets) expect(catalog.image(asset)).toBeDefined();
  });
});
