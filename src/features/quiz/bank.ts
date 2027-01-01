/**
 * A course's questions as they are practised: source by source (the professor's notes, a book),
 * part by part or chapter by chapter. The same for every course, whatever the kind of its exam.
 * Pure.
 *
 * The content may mark questions with tags (content/README.md); what they say is only shown, and
 * only for a course whose questions carry them. Nothing here is stored: how each question went
 * is read from the exams taken (standing.ts).
 */
import type { Catalog } from '@/catalog/catalog';
import { chapterLabel } from '@/catalog/labels';
import type { Chapter, Question } from '@/catalog/types';
import { shelfOf, volumeParts, type Volume } from '@/features/library/shelf';
import { randomSeed } from '@/lib/random';

import { askedIn, type LastAnswers } from './standing';
import type { ExamConfig } from './types';

/** Written for the app in the style of the professor's questions, as likely to come up in the exam. */
export const LIKELY_TAG = 'محتمل';
/** The professor's own question, from the exam of an earlier term. Never on a question written for the app. */
export const PAST_TAG = 'امتحان';
/** Something has to be worked out (a number, a formula, a shape); without it the answer is an explanation. */
export const PROBLEM_TAG = 'مسئله';
/** To be practised first, when time is short. */
export const PRIORITY_TAG = 'اولویت';

type Tagged = Pick<Question, 'tags'>;

export const isLikely = (q: Tagged): boolean => q.tags.includes(LIKELY_TAG);
export const isPast = (q: Tagged): boolean => q.tags.includes(PAST_TAG);
export const isProblem = (q: Tagged): boolean => q.tags.includes(PROBLEM_TAG);
export const isPriority = (q: Tagged): boolean => q.tags.includes(PRIORITY_TAG);

export type QuestionNature = 'all' | 'problem' | 'explain';

export interface QuestionFilter {
  nature: QuestionNature;
  /** Only the ones to practise first. */
  priority: boolean;
}

export const NO_FILTER: QuestionFilter = { nature: 'all', priority: false };

function matches(q: Question, filter: QuestionFilter): boolean {
  if (filter.priority && !isPriority(q)) return false;
  return filter.nature === 'all' || (filter.nature === 'problem') === isProblem(q);
}

/** What is practised together: a part of the source («گازها»), or one chapter where the source has a single part. */
export interface QuestionGroup {
  key: string;
  title: string;
  /** The chapter's number, for a group that is one chapter. */
  caption: string | null;
  chapters: { chapter: Chapter; questions: Question[] }[];
  /** The questions of all its chapters, in order. */
  questions: Question[];
}

export interface QuestionSource {
  volume: Volume;
  groups: QuestionGroup[];
  /** The questions of all its groups, in order. */
  questions: Question[];
}

/** A volume's questions in groups; groups with none left by the filter are left out. */
export function questionGroups(catalog: Catalog, volume: Volume, filter: QuestionFilter = NO_FILTER): QuestionGroup[] {
  const parts = volumeParts(catalog, volume)
    .map((part) => ({
      title: part.title ?? volume.title,
      chapters: part.chapters.map((chapter) => ({ chapter, questions: askedIn(catalog, [chapter.id]) })).filter((c) => c.questions.length > 0),
    }))
    .filter((part) => part.chapters.length > 0);
  // One part would be one long list: there the chapters are what one chooses among. Decided
  // before the filter, so the page keeps its shape while it is filtered.
  const byChapter = parts.length === 1;
  const groups = byChapter
    ? parts[0].chapters.map((c) => ({ key: c.chapter.id, title: c.chapter.title, caption: chapterLabel(c.chapter), chapters: [c] }))
    : parts.map((part) => ({ key: `${volume.id}:${part.title}`, title: part.title, caption: null, chapters: part.chapters }));
  return groups.flatMap((group) => {
    const chapters = group.chapters
      .map((c) => ({ ...c, questions: c.questions.filter((q) => matches(q, filter)) }))
      .filter((c) => c.questions.length > 0);
    return chapters.length > 0 ? [{ ...group, chapters, questions: chapters.flatMap((c) => c.questions) }] : [];
  });
}

/** A course's questions, source by source in shelf order; sources with none are left out. */
export function questionSources(catalog: Catalog, courseId: string, filter: QuestionFilter = NO_FILTER): QuestionSource[] {
  return shelfOf(catalog, courseId).flatMap((volume) => {
    const groups = questionGroups(catalog, volume, filter);
    return groups.length > 0 ? [{ volume, groups, questions: groups.flatMap((g) => g.questions) }] : [];
  });
}

/** What a question is read among, one after the other: those of one chapter, the past ones, or a filtered list. */
export interface QuestionList extends QuestionFilter {
  chapterId?: string;
  past?: boolean;
}

export function questionList(catalog: Catalog, courseId: string, { chapterId, past, ...filter }: QuestionList): Question[] {
  if (chapterId) return askedIn(catalog, [chapterId]);
  const questions = questionSources(catalog, courseId, filter).flatMap((source) => source.questions);
  return past ? questions.filter(isPast) : questions;
}

/** How many questions one sitting of practice asks. */
export const PRACTICE_SIZE = 10;
/** How many of them may be ones not answered in full last time: the rest go on to new ones. */
const PRACTICE_AGAIN = 3;

/**
 * The next questions to practise: a few that were not answered in full last time (the longest
 * ago first), then ones never asked, the more important first. Once every question has been
 * asked, the missed ones, and after them the ones known, the longest ago first. In content order.
 */
export function practiceSet(questions: readonly Question[], last: LastAnswers, size = PRACTICE_SIZE): Question[] {
  const oldest = (a: Question, b: Question) => (last.get(a.id)?.answeredAt ?? 0) - (last.get(b.id)?.answeredAt ?? 0);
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

/** The exam made of exactly these questions. */
export function examOf(questions: readonly Question[], overrides: Partial<ExamConfig>): ExamConfig {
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

/** A sitting of practice: no clock, and the answer after each question. */
export function practiceConfig(questions: readonly Question[]): ExamConfig {
  return examOf(questions, { feedback: 'immediate' });
}
