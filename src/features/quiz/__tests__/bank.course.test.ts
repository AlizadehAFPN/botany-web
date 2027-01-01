/** A course's questions as they are practised, from the real bundled content and from made-up sets. */
import { describe, expect, it } from 'vitest';

import type { OpenQuestion, Question } from '@/catalog/types';
import { seedCatalog } from '@/test/seed';
import { shelfOf } from '@/features/library/shelf';

import {
  isLikely,
  isPast,
  isPriority,
  isProblem,
  LIKELY_TAG,
  NO_FILTER,
  PAST_TAG,
  practiceConfig,
  practiceSet,
  PRACTICE_SIZE,
  PRIORITY_TAG,
  PROBLEM_TAG,
  questionList,
  questionSources,
} from '../bank';
import { examUse } from '../kinds';
import { buildExamItems } from '../materialize';
import { askedIn, masteryOf, type LastAnswer } from '../standing';
import type { Outcome } from '../types';

const catalog = seedCatalog();
const COURSE = 'chemistry';
const TEST_COURSE = 'persian';
const notes = shelfOf(catalog, COURSE).find((volume) => volume.kind === 'jozve')!;
const source = questionSources(catalog, COURSE).find((s) => s.volume.id === notes.id)!;
const likely = source.questions.filter(isLikely) as OpenQuestion[];
const NONE: ReadonlyMap<string, LastAnswer> = new Map();

const ids = (questions: readonly Question[]) => questions.map((q) => q.id);

function question(id: string, tags: string[] = []): OpenQuestion {
  return { id, courseId: 'c', chapterId: 'c.1', type: 'open', prompt: [], answer: [], explanation: [], tags: [LIKELY_TAG, ...tags] };
}

function answers(list: [id: string, outcome: Outcome, answeredAt: number][]): Map<string, LastAnswer> {
  return new Map(list.map(([id, outcome, answeredAt]) => [id, { outcome, answeredAt }]));
}

describe('the likely questions of chemistry', () => {
  it('has some in every chapter of the notes', () => {
    for (const id of notes.chapterIds) expect({ id, likely: askedIn(catalog, [id]).some(isLikely) }).toEqual({ id, likely: true });
  });

  it('marks every one of them point by point, and answers it in full', () => {
    for (const q of likely) {
      expect({ id: q.id, points: (q.key ?? []).length >= 2, answered: q.answer.length > 0 }).toEqual({ id: q.id, points: true, answered: true });
    }
  });

  it('uses its tags on likely questions only', () => {
    const tagged = catalog.questionsIn(catalog.allChapterIds()).filter((q) => [PAST_TAG, PROBLEM_TAG, PRIORITY_TAG].some((tag) => q.tags.includes(tag)));
    expect(tagged.filter((q) => !isLikely(q)).map((q) => q.id)).toEqual([]);
  });

  it('knows the questions the professor sent from past exams, and asks them first', () => {
    const past = likely.filter(isPast);
    expect(past.length).toBeGreaterThanOrEqual(2);
    expect(past.every(isPriority)).toBe(true);
    expect(ids(questionList(catalog, COURSE, { ...NO_FILTER, past: true }))).toEqual(ids(past));
  });
});

describe('the questions of a course, source by source', () => {
  it('groups a source of several parts by part, in the order of the book', () => {
    expect(source.groups.map((g) => g.title)).toEqual(catalog.bookPartsOf(COURSE, notes.id).map((part) => part.title));
    expect(source.groups.every((g) => g.caption === null)).toBe(true);
    expect(ids(source.questions)).toEqual(ids(askedIn(catalog, notes.chapterIds)));
  });

  it('groups a source of one part by chapter', () => {
    const [book] = questionSources(catalog, TEST_COURSE);
    expect(book.groups.length).toBeGreaterThan(1);
    expect(book.groups.every((g) => g.chapters.length === 1 && g.caption !== null)).toBe(true);
  });

  it('has every question that is asked, once, in every course', () => {
    for (const course of catalog.courses) {
      const listed = ids(questionSources(catalog, course.id).flatMap((s) => s.questions));
      expect(new Set(listed).size).toBe(listed.length);
      expect([...listed].sort()).toEqual(ids(askedIn(catalog, course.chapterIds)).sort());
    }
  });

  it('asks only written questions where the exam is written, and multiple choice where it is not', () => {
    expect(questionList(catalog, COURSE, NO_FILTER).every((q) => q.type === 'open')).toBe(true);
    expect(questionList(catalog, TEST_COURSE, NO_FILTER).some((q) => q.type === 'choice')).toBe(true);
  });

  it('filters by nature and by importance, and keeps its groups in shape', () => {
    const all = questionList(catalog, COURSE, NO_FILTER);
    const problems = questionList(catalog, COURSE, { nature: 'problem', priority: false });
    const explanations = questionList(catalog, COURSE, { nature: 'explain', priority: false });
    expect(problems.every(isProblem)).toBe(true);
    expect(explanations.some(isProblem)).toBe(false);
    expect(problems.length + explanations.length).toBe(all.length);
    const first = questionSources(catalog, COURSE, { nature: 'all', priority: true });
    expect(first.flatMap((s) => s.questions).every(isPriority)).toBe(true);
    // Every part of the notes has something to begin with.
    expect(first[0].groups.map((g) => g.key)).toEqual(source.groups.map((g) => g.key));
  });

  it('lists the questions of one chapter', () => {
    const [chapterId] = notes.chapterIds;
    expect(ids(questionList(catalog, COURSE, { ...NO_FILTER, chapterId }))).toEqual(ids(askedIn(catalog, [chapterId])));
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
    expect(masteryOf(few, last)).toEqual({ known: 4, weak: 2, unseen: 0, total: 6 });
  });
});

describe('practice', () => {
  it('asks exactly the picked questions without a clock, marking each answer at once', () => {
    const picked = practiceSet(source.groups[0].questions, NONE);
    const config = practiceConfig(picked);
    expect(config).toMatchObject({ timeLimit: 0, feedback: 'immediate', count: picked.length });
    expect(examUse(config)).toBe('practice');
    expect(buildExamItems(catalog, config).map((item) => item.sourceId)).toEqual(ids(picked));
  });

  it('leaves out a question that is no longer in the content', () => {
    const [first] = likely;
    const items = buildExamItems(catalog, practiceConfig([question('gone'), first]));
    expect(items.map((item) => item.sourceId)).toEqual([first.id]);
  });
});
