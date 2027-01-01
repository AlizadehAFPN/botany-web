/**
 * «سوالات امتحانی»: the written questions most likely to come up in a course's real exam, each
 * with its full solution. Pure.
 *
 * They are ordinary questions of the bank that the content marks with tags (content/README.md),
 * so a course has this section as soon as its questions carry them. Nothing about it is stored:
 * how each question went is read from the exams taken.
 */
import type { Catalog } from '@/catalog/catalog';
import type { Chapter, Course, OpenQuestion, Question } from '@/catalog/types';
import { shelfOf, volumeParts } from '@/features/library/shelf';
import { createRng, randomSeed, shuffle, weightedSample } from '@/lib/random';

import { MINUTES_PER_QUESTION } from './mock';
import type { ExamConfig, Outcome } from './types';

/** On every question of this section. */
export const LIKELY_TAG = 'محتمل';
/** The professor's own question, from the exam of an earlier term. Never on a question written for the app. */
export const PAST_TAG = 'امتحان';
/** Something has to be worked out (a number, a formula, a shape); without it the answer is an explanation. */
export const PROBLEM_TAG = 'مسئله';
/** To be practised first, when time is short. */
export const PRIORITY_TAG = 'اولویت';

export const isLikely = (q: Question): q is OpenQuestion => q.type === 'open' && q.tags.includes(LIKELY_TAG);
export const isPast = (q: Question): boolean => q.tags.includes(PAST_TAG);
export const isProblem = (q: Question): boolean => q.tags.includes(PROBLEM_TAG);
export const isPriority = (q: Question): boolean => q.tags.includes(PRIORITY_TAG);

export type LikelyKind = 'all' | 'problem' | 'explain';

export interface LikelyFilter {
  kind: LikelyKind;
  /** Only the ones to practise first. */
  priority: boolean;
}

export const NO_FILTER: LikelyFilter = { kind: 'all', priority: false };

function matches(q: OpenQuestion, filter: LikelyFilter): boolean {
  if (filter.priority && !isPriority(q)) return false;
  return filter.kind === 'all' || (filter.kind === 'problem') === isProblem(q);
}

/** One part of the notes («گازها»), with its likely questions chapter by chapter. */
export interface LikelyPart {
  title: string;
  chapters: { chapter: Chapter; questions: OpenQuestion[] }[];
  /** The questions of all its chapters, in order. */
  questions: OpenQuestion[];
}

/** The likely questions of some chapters, in content order. */
export function likelyIn(catalog: Catalog, chapterIds: readonly string[]): OpenQuestion[] {
  return catalog.questionsIn(chapterIds).filter(isLikely);
}

/** A course's likely questions, part by part in shelf order; parts with none are left out. */
export function likelyParts(catalog: Catalog, courseId: string, filter: LikelyFilter = NO_FILTER): LikelyPart[] {
  return shelfOf(catalog, courseId).flatMap((volume) =>
    volumeParts(catalog, volume).flatMap((part) => {
      const chapters = part.chapters
        .map((chapter) => ({ chapter, questions: likelyIn(catalog, [chapter.id]).filter((q) => matches(q, filter)) }))
        .filter(({ questions }) => questions.length > 0);
      if (chapters.length === 0) return [];
      return [{ title: part.title ?? volume.title, chapters, questions: chapters.flatMap((c) => c.questions) }];
    }),
  );
}

/** What a question is read among, one after the other: those of one chapter, the past ones, or a filtered list. */
export interface LikelyList extends LikelyFilter {
  chapterId?: string;
  past?: boolean;
}

export function likelyList(catalog: Catalog, courseId: string, { chapterId, past, ...filter }: LikelyList): OpenQuestion[] {
  if (chapterId) return likelyIn(catalog, [chapterId]);
  const questions = likelyParts(catalog, courseId, filter).flatMap((part) => part.questions);
  return past ? questions.filter(isPast) : questions;
}

/** The courses that have likely questions, in library order. */
export function likelyCourses(catalog: Catalog): Course[] {
  return catalog.courses.filter((course) => likelyIn(catalog, course.chapterIds).length > 0);
}

/** The latest answer given to a question, in any exam. */
export interface LastAnswer {
  outcome: Outcome;
  answeredAt: number;
}

/** How many of these questions were written in full the last time they were asked. */
export function countKnown(questions: readonly OpenQuestion[], last: ReadonlyMap<string, LastAnswer>): number {
  return questions.filter((q) => last.get(q.id)?.outcome === 'correct').length;
}

/** How many questions one sitting of practice asks. */
export const PRACTICE_SIZE = 10;
/** How many of them may be ones not written in full last time: the rest go on to new ones. */
const PRACTICE_AGAIN = 3;

/**
 * The next questions to practise: a few that were not written in full last time (the longest ago
 * first), then ones never asked, the more important first. Once every question has been asked,
 * the missed ones, and after them the ones known, the longest ago first. In content order.
 */
export function practiceSet(
  questions: readonly OpenQuestion[],
  last: ReadonlyMap<string, LastAnswer>,
  size = PRACTICE_SIZE,
): OpenQuestion[] {
  const oldest = (a: OpenQuestion, b: OpenQuestion) => (last.get(a.id)?.answeredAt ?? 0) - (last.get(b.id)?.answeredAt ?? 0);
  const fresh = questions.filter((q) => !last.has(q.id));
  const known = questions.filter((q) => last.get(q.id)?.outcome === 'correct').sort(oldest);
  const missed = questions.filter((q) => last.has(q.id) && last.get(q.id)?.outcome !== 'correct').sort(oldest);
  const order = [
    ...missed.slice(0, PRACTICE_AGAIN),
    ...fresh.filter(isPriority),
    ...fresh.filter((q) => !isPriority(q)),
    ...missed.slice(PRACTICE_AGAIN),
    ...known,
  ];
  const picked = new Set(order.slice(0, size));
  return questions.filter((q) => picked.has(q));
}

/** How many questions the trial exam asks, when there are that many to ask. */
export const LIKELY_EXAM_QUESTIONS = 10;

/** How much likelier an important question is to be asked, and one already written in full not to be. */
const PRIORITY_WEIGHT = 3;
const KNOWN_WEIGHT = 0.25;

/**
 * The questions of a trial exam: spread evenly over every part of the notes, as the real one is;
 * what is left over goes to some of the parts, more likely to those with more questions. In
 * mixed order.
 */
export function trialSet(
  parts: readonly LikelyPart[],
  last: ReadonlyMap<string, LastAnswer>,
  seed: number,
  size = LIKELY_EXAM_QUESTIONS,
): OpenQuestion[] {
  const rng = createRng(seed);
  const share = parts.map(() => 0);
  let left = Math.min(size, parts.reduce((sum, part) => sum + part.questions.length, 0));
  // One question from every part that still has one, round after round.
  while (left > 0) {
    const open = parts.flatMap((part, i) => (share[i] < part.questions.length ? [i] : []));
    const round = weightedSample(open, left, (i) => parts[i].questions.length, rng);
    for (const i of round) share[i]++;
    left -= round.length;
  }
  const weight = (q: OpenQuestion) => (isPriority(q) ? PRIORITY_WEIGHT : 1) * (last.get(q.id)?.outcome === 'correct' ? KNOWN_WEIGHT : 1);
  return shuffle(
    parts.flatMap((part, i) => weightedSample(part.questions, share[i], weight, rng)),
    rng,
  );
}

/** Marks a course's trial exams (ExamConfig.mock), so an unfinished one and the last grade are found again. */
export const trialMark = (courseId: string): string => `likely:${courseId}`;

/** The exam made of exactly these questions. */
function examOf(questions: readonly OpenQuestion[], overrides: Partial<ExamConfig>): ExamConfig {
  return {
    chapterIds: [...new Set(questions.map((q) => q.chapterId))],
    count: questions.length,
    sources: { bank: true, cards: false },
    questionIds: questions.map((q) => q.id),
    timeLimit: 0,
    feedback: 'end',
    seed: randomSeed(),
    ...overrides,
  };
}

/** The trial exam: against the clock, marked at the end, as the real one is. */
export function trialConfig(courseId: string, questions: readonly OpenQuestion[]): ExamConfig {
  return examOf(questions, { timeLimit: questions.length * MINUTES_PER_QUESTION, mock: trialMark(courseId) });
}

/** A sitting of practice: no clock, and each answer is marked as soon as it is written. */
export function practiceConfig(questions: readonly OpenQuestion[]): ExamConfig {
  return examOf(questions, { feedback: 'immediate' });
}
