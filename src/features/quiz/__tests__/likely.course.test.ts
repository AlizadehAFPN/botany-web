/** «سوالات امتحانی» with the real questions of chemistry: the section holds on real content. */
import { describe, expect, it } from 'vitest';

import type { Question } from '@/catalog/types';
import { shelfOf } from '@/features/library/shelf';
import { seedCatalog } from '@/test/seed';

import {
  isLikely,
  isPast,
  isPriority,
  isProblem,
  LIKELY_EXAM_QUESTIONS,
  likelyCourses,
  likelyIn,
  likelyList,
  likelyParts,
  PAST_TAG,
  practiceConfig,
  practiceSet,
  PRIORITY_TAG,
  PROBLEM_TAG,
  trialConfig,
  trialSet,
} from '../likely';
import { buildExamItems } from '../materialize';

const catalog = seedCatalog();
const COURSE = 'chemistry';
const notes = shelfOf(catalog, COURSE).find((volume) => volume.kind === 'jozve')!;
const parts = likelyParts(catalog, COURSE);
const all = parts.flatMap((part) => part.questions);

const ids = (questions: readonly Question[]) => questions.map((q) => q.id);

describe('the likely questions of chemistry', () => {
  it('are in every part and every chapter of the notes, in the order of the notes', () => {
    expect(parts.map((part) => part.title)).toEqual(catalog.bookPartsOf(COURSE, notes.id).map((part) => part.title));
    expect(ids(all)).toEqual(ids(likelyIn(catalog, notes.chapterIds)));
    expect(likelyCourses(catalog).map((course) => course.id)).toEqual([COURSE]);
    for (const id of notes.chapterIds) expect({ id, likely: likelyIn(catalog, [id]).length > 0 }).toEqual({ id, likely: true });
  });

  it('are marked point by point, and answered in full', () => {
    for (const q of all) {
      expect({ id: q.id, points: (q.key ?? []).length >= 2, answered: q.answer.length > 0 }).toEqual({ id: q.id, points: true, answered: true });
    }
  });

  it('carry the other tags only together with their own', () => {
    const tagged = catalog.questionsIn(catalog.allChapterIds()).filter((q) => [PAST_TAG, PROBLEM_TAG, PRIORITY_TAG].some((tag) => q.tags.includes(tag)));
    expect(tagged.filter((q) => !isLikely(q)).map((q) => q.id)).toEqual([]);
  });

  it('have the questions the professor sent from past exams, to be practised first', () => {
    const past = all.filter(isPast);
    expect(past.length).toBeGreaterThanOrEqual(2);
    expect(past.every(isPriority)).toBe(true);
    expect(ids(likelyList(catalog, COURSE, { kind: 'all', priority: false, past: true }))).toEqual(ids(past));
  });

  it('split into problems and explanations, with some to begin with in every part', () => {
    const problems = likelyList(catalog, COURSE, { kind: 'problem', priority: false });
    const explanations = likelyList(catalog, COURSE, { kind: 'explain', priority: false });
    expect(problems.every(isProblem)).toBe(true);
    expect(explanations.some(isProblem)).toBe(false);
    expect(problems.length + explanations.length).toBe(all.length);
    expect(likelyParts(catalog, COURSE, { kind: 'all', priority: true })).toHaveLength(parts.length);
  });

  it('make a trial exam from every part, each question with its mark key', () => {
    for (let seed = 1; seed <= 25; seed++) {
      const picked = trialSet(parts, new Map(), seed);
      expect(new Set(ids(picked)).size).toBe(LIKELY_EXAM_QUESTIONS);
      for (const part of parts) expect(picked.some((q) => part.questions.includes(q))).toBe(true);
      const items = buildExamItems(catalog, trialConfig(COURSE, picked));
      expect(items.map((item) => item.sourceId)).toEqual(ids(picked));
      for (const item of items) expect(item.kind === 'open' && (item.key ?? []).length >= 2).toBe(true);
    }
  });

  it('make a sitting of practice from one part', () => {
    const picked = practiceSet(parts[0].questions, new Map());
    expect(buildExamItems(catalog, practiceConfig(picked)).map((item) => item.sourceId)).toEqual(ids(picked));
  });
});
