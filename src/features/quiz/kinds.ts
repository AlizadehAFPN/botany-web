/**
 * What an exam is, in the words the app uses for it everywhere: which course it belongs to,
 * whether it is «تستی» or «تشریحی», and what it was taken for. Pure.
 *
 * Nothing here is stored. An exam keeps only its questions and its settings (types.ts), and all
 * of this is read from them, so exams taken before these words existed have them too.
 */
import { asksChoice } from '@/lib/features';

import type { ExamConfig, QuizItemKind } from './types';

/** `test`: an option is picked and the app marks it. `written`: answered on paper, then marked with the key. */
export type ExamKind = 'test' | 'written' | 'mixed';

/**
 * `mock`: like the real exam, against the clock, with a grade at the end. `practice`: no clock,
 * the answer after each question. `custom`: built by hand. `retry`: the mistakes of an earlier one.
 */
export type ExamUse = 'mock' | 'practice' | 'custom' | 'retry';

/** The kind of a course's own exam. */
export function kindOfCourse(courseId: string | undefined): Exclude<ExamKind, 'mixed'> {
  return asksChoice(courseId) ? 'test' : 'written';
}

/** The kind of an exam that asks these kinds of questions; null for one with no questions. */
export function kindOfItems(kinds: Iterable<QuizItemKind>): ExamKind | null {
  let test = false;
  let written = false;
  for (const kind of kinds) {
    if (kind === 'open') written = true;
    else test = true;
  }
  if (test && written) return 'mixed';
  return test ? 'test' : written ? 'written' : null;
}

/** The courses these chapters are in, each once. A chapter's full id is `<course>.<chapter>`. */
export function coursesOfChapters(chapterIds: readonly string[]): string[] {
  return [...new Set(chapterIds.map((id) => id.slice(0, Math.max(0, id.indexOf('.')))))].filter(Boolean);
}

/** What an exam was taken for. An untimed exam that answers at once and was not built by hand is practice. */
export function examUse(config: Pick<ExamConfig, 'chapterIds' | 'timeLimit' | 'feedback' | 'focus' | 'questionIds' | 'retryOf' | 'mock'>): ExamUse {
  // First: a retry copies the settings of the exam it repeats, a mock's mark among them.
  if (config.retryOf) return 'retry';
  if (config.mock) return 'mock';
  const open = config.feedback === 'immediate' && !config.timeLimit;
  // Picked beforehand, or the quick quiz chapters used to have; the builder always says how it picks (focus).
  const prepared = config.questionIds !== undefined || (config.focus === undefined && config.chapterIds.length === 1);
  return open && prepared ? 'practice' : 'custom';
}

/** Whether an exam gets a grade out of 20 and counts in the averages. Practice is only counted. */
export const isGraded = (use: ExamUse): boolean => use === 'mock' || use === 'custom';

/** The words an exam's title may start with, now or in earlier versions of the app; what follows names its subject. */
const TITLE_START = /^(?:آزمون آزمایشی|امتحان آزمایشی|آزمون دلخواه|آزمون|تمرین|تکرار اشتباه‌ها)\s*[:—·]\s*/u;

/** What an exam's title says it is about: «گازها» for «تمرین: گازها». */
export function subjectOf(title: string): string {
  let rest = title.trim();
  while (TITLE_START.test(rest)) rest = rest.replace(TITLE_START, '');
  return rest || title;
}
