/** «سوالات امتحانی», on a small made-up course. With the real questions: likely.course.test.ts. */
import { describe, expect, it } from 'vitest';

import { Catalog } from '@/catalog/catalog';
import type { CourseSnapshot } from '@/catalog/snapshot';
import type { ChoiceQuestion, OpenQuestion, Question } from '@/catalog/types';

import {
  countKnown,
  LIKELY_EXAM_QUESTIONS,
  LIKELY_TAG,
  likelyCourses,
  likelyIn,
  likelyList,
  likelyParts,
  PAST_TAG,
  practiceConfig,
  PRACTICE_SIZE,
  practiceSet,
  PRIORITY_TAG,
  PROBLEM_TAG,
  trialConfig,
  trialMark,
  trialSet,
  type LastAnswer,
  type LikelyPart,
} from '../likely';
import { buildExamItems } from '../materialize';
import { MINUTES_PER_QUESTION } from '../mock';
import type { Outcome } from '../types';

const NONE: ReadonlyMap<string, LastAnswer> = new Map();

const ids = (questions: readonly Question[]) => questions.map((q) => q.id);

function question(id: string, tags: string[] = [], chapterId = 'c.1'): OpenQuestion {
  return { id, courseId: 'c', chapterId, type: 'open', prompt: [], answer: [], explanation: [], tags: [LIKELY_TAG, ...tags] };
}

function answers(list: [id: string, outcome: Outcome, answeredAt: number][]): Map<string, LastAnswer> {
  return new Map(list.map(([id, outcome, answeredAt]) => [id, { outcome, answeredAt }]));
}

/** A course, from its chapters with their questions and its parts. */
function course(id: string, chapters: Record<string, Question[]>, parts: [title: string, chapterIds: string[]][]): CourseSnapshot {
  const chapterIds = Object.keys(chapters);
  return {
    format: 1,
    schemaVersion: 3,
    courseId: id,
    version: 1,
    publishedAt: 0,
    contentHash: id,
    course: { id, kind: 'course', title: id, description: [], chapterIds, parts: parts.map(([title, of]) => ({ title, chapterIds: of })) },
    chapters: chapterIds.map((chapterId, i) => ({
      id: chapterId,
      courseId: id,
      title: chapterId,
      number: i + 1,
      summary: [],
      cardIds: [],
      questionIds: ids(chapters[chapterId]),
    })),
    cards: [],
    questions: Object.values(chapters).flat(),
    figures: {},
    images: {},
  };
}

const plain: OpenQuestion = { ...question('plain'), tags: [] };
const choice: ChoiceQuestion = { ...question('choice'), type: 'choice', options: [[], []], correct: [0], shuffle: true };
const catalog = new Catalog([
  course(
    'c',
    {
      'c.1': [plain, question('a', [PROBLEM_TAG]), choice, question('b', [PRIORITY_TAG])],
      'c.2': [question('c', [PROBLEM_TAG, PRIORITY_TAG, PAST_TAG], 'c.2')],
      'c.3': [{ ...plain, id: 'plain-2', chapterId: 'c.3' }],
      'c.4': [question('d', [], 'c.4')],
    },
    [
      ['یک', ['c.1', 'c.2']],
      ['دو', ['c.3']],
      ['سه', ['c.4']],
    ],
  ),
  course('empty', { 'empty.1': [{ ...plain, id: 'plain-3', courseId: 'empty', chapterId: 'empty.1' }] }, []),
]);

describe('the questions of the section', () => {
  it('are the written ones that carry the tag, in content order', () => {
    expect(ids(likelyIn(catalog, ['c.1', 'c.2', 'c.3', 'c.4']))).toEqual(['a', 'b', 'c', 'd']);
  });

  it('come part by part, without the parts that have none', () => {
    const parts = likelyParts(catalog, 'c');
    expect(parts.map((part) => [part.title, ids(part.questions)])).toEqual([
      ['یک', ['a', 'b', 'c']],
      ['سه', ['d']],
    ]);
    expect(parts[0].chapters.map(({ chapter, questions }) => [chapter.id, ids(questions)])).toEqual([
      ['c.1', ['a', 'b']],
      ['c.2', ['c']],
    ]);
  });

  it('belong only to the courses that have some', () => {
    expect(likelyCourses(catalog).map((one) => one.id)).toEqual(['c']);
    expect(likelyParts(catalog, 'empty')).toEqual([]);
    expect(likelyParts(catalog, 'no-such-course')).toEqual([]);
  });

  it('are listed by kind, by importance, by chapter and as the past ones', () => {
    const list = (of: Partial<Parameters<typeof likelyList>[2]>) => ids(likelyList(catalog, 'c', { kind: 'all', priority: false, ...of }));
    expect(list({})).toEqual(['a', 'b', 'c', 'd']);
    expect(list({ kind: 'problem' })).toEqual(['a', 'c']);
    expect(list({ kind: 'explain' })).toEqual(['b', 'd']);
    expect(list({ priority: true })).toEqual(['b', 'c']);
    expect(list({ kind: 'problem', priority: true })).toEqual(['c']);
    expect(list({ past: true })).toEqual(['c']);
    expect(list({ chapterId: 'c.1' })).toEqual(['a', 'b']);
  });
});

describe('practiceSet', () => {
  const list = Array.from({ length: 20 }, (_, i) => question(`q${i}`, i % 5 === 4 ? [PRIORITY_TAG] : []));

  it('starts with the important ones, then the rest, in content order', () => {
    expect(ids(practiceSet(list, NONE, 4))).toEqual(['q4', 'q9', 'q14', 'q19']);
    expect(ids(practiceSet(list, NONE, 6))).toEqual(['q0', 'q1', 'q4', 'q9', 'q14', 'q19']);
    expect(practiceSet(list, NONE)).toHaveLength(PRACTICE_SIZE);
  });

  it('asks a few missed ones again, the longest ago first, beside new ones', () => {
    const last = answers([
      ['q0', 'wrong', 50],
      ['q1', 'partial', 10],
      ['q2', 'wrong', 30],
      ['q3', 'partial', 20],
      ['q4', 'correct', 5],
    ]);
    expect(ids(practiceSet(list, last, 6))).toEqual(['q1', 'q2', 'q3', 'q9', 'q14', 'q19']);
  });

  it('goes on to the missed and then the known ones when nothing is new', () => {
    const few = list.slice(0, 6);
    const last = answers([
      ['q0', 'correct', 1],
      ['q1', 'wrong', 2],
      ['q2', 'correct', 3],
      ['q3', 'partial', 4],
      ['q4', 'correct', 5],
      ['q5', 'correct', 6],
    ]);
    expect(ids(practiceSet(few, last, 3))).toEqual(['q0', 'q1', 'q3']);
    expect(practiceSet(few, last)).toHaveLength(6);
    expect(countKnown(few, last)).toBe(4);
  });
});

describe('trialSet', () => {
  const part = (title: string, questions: OpenQuestion[]): LikelyPart => ({ title, chapters: [], questions });
  const many = (name: string, n: number) => part(name, Array.from({ length: n }, (_, i) => question(`${name}${i}`)));

  it('asks from every part, each question once', () => {
    const parts = [many('a', 30), many('b', 4), many('c', 1), many('d', 12)];
    for (let seed = 1; seed <= 25; seed++) {
      const picked = trialSet(parts, NONE, seed);
      expect(picked).toHaveLength(LIKELY_EXAM_QUESTIONS);
      expect(new Set(ids(picked)).size).toBe(LIKELY_EXAM_QUESTIONS);
      for (const one of parts) expect(picked.some((q) => one.questions.includes(q))).toBe(true);
    }
  });

  it('is the same for the same seed', () => {
    const parts = [many('a', 30), many('b', 20)];
    expect(ids(trialSet(parts, NONE, 7))).toEqual(ids(trialSet(parts, NONE, 7)));
  });

  it('asks everything there is when that is less than an exam', () => {
    const small = [part('یک', [question('a'), question('b'), question('c')]), part('دو', [question('d')])];
    expect(ids(trialSet(small, NONE, 3)).sort()).toEqual(['a', 'b', 'c', 'd']);
    expect(trialSet([], NONE, 3)).toEqual([]);
  });

  it('leans on the important questions and off the known ones', () => {
    const one = part('یک', [question('important', [PRIORITY_TAG]), question('plain'), question('known')]);
    const last = answers([['known', 'correct', 1]]);
    const times: Record<string, number> = { important: 0, plain: 0, known: 0 };
    for (let seed = 1; seed <= 300; seed++) times[trialSet([one], last, seed, 1)[0].id]++;
    expect(times.important).toBeGreaterThan(times.plain);
    expect(times.plain).toBeGreaterThan(times.known);
  });
});

describe('the exams made of them', () => {
  const all = likelyIn(catalog, ['c.1', 'c.2', 'c.4']);

  it('ask exactly the picked questions, in their order', () => {
    const picked = [all[3], all[0], all[2]];
    const config = trialConfig('c', picked);
    expect(config).toMatchObject({ count: 3, timeLimit: 3 * MINUTES_PER_QUESTION, feedback: 'end', mock: trialMark('c'), chapterIds: ['c.4', 'c.1', 'c.2'] });
    expect(buildExamItems(catalog, config).map((item) => item.sourceId)).toEqual(['d', 'a', 'c']);
  });

  it('are the same on the phone and here: the questions come from the config, not from the seed', () => {
    // As it arrives from the phone, where it was made.
    const config = { ...JSON.parse(JSON.stringify(trialConfig('c', [all[1], all[3]]))), seed: 12345 };
    expect(buildExamItems(catalog, config).map((item) => item.sourceId)).toEqual(['b', 'd']);
  });

  it('practise without a clock, marking each answer at once', () => {
    const config = practiceConfig(all);
    expect(config).toMatchObject({ timeLimit: 0, feedback: 'immediate', count: 4 });
    expect(config.mock).toBeUndefined();
  });

  it('leave out a question that is no longer in the content', () => {
    expect(buildExamItems(catalog, practiceConfig([question('gone'), all[0]])).map((item) => item.sourceId)).toEqual(['a']);
  });
});
