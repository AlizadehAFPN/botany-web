/**
 * The mock exam («آزمون آزمایشی»): a course's own kind of exam, tried at home, against the clock
 * and graded out of 20 at the end. Every course has one, made the same way: from the professor's
 * notes where the course has them (the exam is the professor's), else from the whole course,
 * spread evenly over its parts. Pure.
 */
import type { Catalog } from '@/catalog/catalog';
import { encodeScope } from '@/catalog/scope';
import type { Question } from '@/catalog/types';
import { shelfOf, volumeScope, type Volume } from '@/features/library/shelf';
import type { ReadingMark } from '@/features/reader/next';
import { createRng, shuffle, weightedSample } from '@/lib/random';

import { examOf, isLikely, isPriority, questionGroups, type QuestionGroup } from './bank';
import { kindOfCourse } from './kinds';
import type { LastAnswers } from './standing';
import type { ExamConfig } from './types';

/**
 * How many questions a mock exam asks, when there are that many, and the minutes for each:
 * about what writing a full answer takes, or reading four options.
 */
export const MOCK_SIZE = {
  written: { questions: 10, minutes: 6 },
  test: { questions: 20, minutes: 1 },
} as const;

/** From the chapters marked as read only, or from everything. */
export type MockReach = 'read' | 'all';

export interface MockPlan {
  reach: MockReach;
  /** What it is spread over. */
  groups: QuestionGroup[];
  /** Questions it may ask. */
  available: number;
  /** Questions it will ask. */
  count: number;
  minutes: number;
}

export interface MockPlans {
  /** Marks the course's mock exams (ExamConfig.mock), as earlier versions of the app and the web site do. */
  mark: string;
  all: MockPlan;
  read: MockPlan;
  /** What to offer first: the chapters read, once they make a full exam; until then, everything. */
  first: MockReach;
  /** Whether the two differ and both have something to ask. */
  choice: boolean;
}

function planOf(reach: MockReach, groups: QuestionGroup[], size: { questions: number; minutes: number }): MockPlan {
  const available = groups.reduce((sum, g) => sum + g.questions.length, 0);
  const count = Math.min(size.questions, available);
  return { reach, groups, available, count, minutes: count * size.minutes };
}

/** The mock exams this course offers now, given what has been read; null when it has nothing to ask. */
export function mockPlans(catalog: Catalog, courseId: string, marks: ReadonlyMap<string, ReadingMark>): MockPlans | null {
  const shelf = shelfOf(catalog, courseId).map((volume) => ({ volume, groups: questionGroups(catalog, volume) }));
  const notes = shelf.find(({ volume, groups }) => volume.kind === 'jozve' && groups.length > 0);
  const groups = notes ? notes.groups : shelf.flatMap((v) => v.groups);
  if (groups.length === 0) return null;

  const readGroups = groups.flatMap((group) => {
    const chapters = group.chapters.filter(({ chapter }) => marks.get(chapter.id)?.completedAt != null);
    return chapters.length > 0 ? [{ ...group, chapters, questions: chapters.flatMap((c) => c.questions) }] : [];
  });
  const size = MOCK_SIZE[kindOfCourse(courseId)];
  const all = planOf('all', groups, size);
  const read = planOf('read', readGroups, size);
  return {
    mark: markOf(courseId, notes?.volume, groups),
    all,
    read,
    first: read.count > 0 && read.count >= all.count ? 'read' : 'all',
    choice: read.count > 0 && read.available < all.available,
  };
}

function markOf(courseId: string, notes: Volume | undefined, groups: readonly QuestionGroup[]): string {
  if (!notes) return encodeScope({ type: 'course', id: courseId });
  return groups.some((g) => g.questions.some(isLikely)) ? `likely:${courseId}` : encodeScope(volumeScope(notes));
}

/** How much likelier a question is to be asked: an important one, one missed last time, one already known. */
const PRIORITY_WEIGHT = 3;
const MISSED_WEIGHT = 2;
const KNOWN_WEIGHT = 0.25;

function weightOf(q: Question, last: LastAnswers): number {
  const outcome = last.get(q.id)?.outcome;
  return (isPriority(q) ? PRIORITY_WEIGHT : 1) * (outcome === 'correct' ? KNOWN_WEIGHT : outcome ? MISSED_WEIGHT : 1);
}

/**
 * The questions of a mock exam: spread evenly over the groups, as the real one is over the
 * course; what is left over goes to some of them, more likely to those with more questions. In
 * mixed order, and the same for the same seed.
 */
export function mockSet(groups: readonly Pick<QuestionGroup, 'questions'>[], last: LastAnswers, seed: number, size: number): Question[] {
  const rng = createRng(seed);
  const share = groups.map(() => 0);
  let left = Math.min(size, groups.reduce((sum, g) => sum + g.questions.length, 0));
  // One question from every group that still has one, round after round.
  while (left > 0) {
    const open = groups.flatMap((g, i) => (share[i] < g.questions.length ? [i] : []));
    const round = weightedSample(open, left, (i) => groups[i].questions.length, rng);
    for (const i of round) share[i]++;
    left -= round.length;
  }
  return shuffle(
    groups.flatMap((g, i) => weightedSample(g.questions, share[i], (q) => weightOf(q, last), rng)),
    rng,
  );
}

/** The mock exam to take for a plan: the clock runs, and the marks come at the end. */
export function mockConfig(plan: MockPlan, mark: string, last: LastAnswers, seed: number): ExamConfig {
  const questions = mockSet(plan.groups, last, seed, plan.count);
  return examOf(questions, { timeLimit: plan.minutes, mock: mark, seed });
}
