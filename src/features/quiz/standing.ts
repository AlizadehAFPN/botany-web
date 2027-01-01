/**
 * How a course stands in its questions and its exams: what the progress pages say about them.
 * Pure, and read from the exams taken; nothing of it is stored.
 */
import type { Catalog } from '@/catalog/catalog';
import type { Question } from '@/catalog/types';

import { isGraded, type ExamKind } from './kinds';
import { examPool } from './materialize';
import type { AttemptSummary, Outcome } from './types';

/** The latest answer given to a question, in any exam. */
export interface LastAnswer {
  outcome: Outcome;
  answeredAt: number;
}

export type LastAnswers = ReadonlyMap<string, LastAnswer>;

/** The questions these chapters ask, in the way their course's exam does (lib/features.ts). */
export function askedIn(catalog: Catalog, chapterIds: readonly string[]): Question[] {
  return examPool(catalog, { chapterIds: [...chapterIds], sources: { bank: true, cards: false } }).questions;
}

/** Questions by how they went the last time they were asked. */
export interface Mastery {
  /** Answered right and in full. */
  known: number;
  /** Answered wrong, or only in part. */
  weak: number;
  /** Never answered. */
  unseen: number;
  total: number;
}

export function masteryOf(questions: readonly Pick<Question, 'id'>[], last: LastAnswers): Mastery {
  let known = 0;
  let weak = 0;
  for (const q of questions) {
    const outcome = last.get(q.id)?.outcome;
    if (outcome === 'correct') known++;
    else if (outcome && outcome !== 'skipped') weak++;
  }
  return { known, weak, unseen: questions.length - known - weak, total: questions.length };
}

/** The sum of several courses' questions. */
export function addMastery(list: readonly Mastery[]): Mastery {
  return list.reduce(
    (sum, m) => ({ known: sum.known + m.known, weak: sum.weak + m.weak, unseen: sum.unseen + m.unseen, total: sum.total + m.total }),
    { known: 0, weak: 0, unseen: 0, total: 0 },
  );
}

/** Whether an exam has questions of this course. */
export const isOfCourse = (attempt: AttemptSummary, courseId: string): boolean => attempt.courseIds.includes(courseId);

export interface Grades {
  /** How many exams have a grade. */
  count: number;
  /** Averages and grades as 0..1; null before the first exam. */
  average: number | null;
  last: number | null;
  best: number | null;
  /** The latest grades, oldest first, for the small chart. */
  recent: { id: string; score: number }[];
}

/** How many of the latest exams the average is taken over, and the chart shows. */
export const RECENT_EXAMS = 5;

/**
 * The grades of finished exams, newest first in `attempts`. Practice and repeated mistakes have
 * none: they ask what is not known yet, and would only pull the average down.
 */
export function gradesOf(attempts: readonly AttemptSummary[]): Grades {
  const graded = attempts
    .filter((a) => a.finishedAt !== null && a.score !== null && isGraded(a.use))
    .sort((a, b) => (b.finishedAt ?? 0) - (a.finishedAt ?? 0));
  const scores = graded.map((a) => a.score ?? 0);
  const recent = graded.slice(0, RECENT_EXAMS);
  return {
    count: graded.length,
    average: recent.length > 0 ? recent.reduce((sum, a) => sum + (a.score ?? 0), 0) / recent.length : null,
    last: scores[0] ?? null,
    best: scores.length > 0 ? Math.max(...scores) : null,
    recent: recent.map((a) => ({ id: a.id, score: a.score ?? 0 })).reverse(),
  };
}

/** The exams of one kind. One that mixes both kinds belongs to neither. */
export const ofKind = (attempts: readonly AttemptSummary[], kind: ExamKind): AttemptSummary[] => attempts.filter((a) => a.kind === kind);
