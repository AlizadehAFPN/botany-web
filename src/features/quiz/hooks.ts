import { useMutation, useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { useNavigate } from 'react-router';

import { getCatalog } from '@/catalog/store';
import { useDb } from '@/db/database';
import { queryKeys, useInvalidateProgress } from '@/db/queries';
import { loadCardStates } from '@/features/flashcards/storage';
import { randomId, randomSeed } from '@/lib/random';
import { getSettings } from '@/settings/store';

import { buildExamItems, reshuffle, type WeaknessOf } from './materialize';
import { gradesOf, isOfCourse, type LastAnswers } from './standing';
import { createAttempt, deleteAttempt, listAttempts, loadAnswerHistory, loadAttempt, loadLastAnswers } from './storage';
import type { Attempt, ExamConfig, Outcome } from './types';
import { weakness } from './weakness';

/** An exam config built from the user's default exam settings. */
export function defaultExamConfig(chapterIds: string[], overrides: Partial<ExamConfig> = {}): ExamConfig {
  const settings = getSettings();
  return {
    chapterIds,
    count: settings.examQuestionCount,
    sources: { bank: true, cards: true },
    timeLimit: settings.examTimeLimit,
    feedback: settings.examFeedback,
    seed: randomSeed(),
    ...overrides,
  };
}

export function useAttempts() {
  const db = useDb();
  return useQuery({ queryKey: queryKeys.attempts, queryFn: () => listAttempts(db) });
}

/** How each question went the last time it was asked, in any exam, by question id. */
export function useLastAnswers() {
  const db = useDb();
  return useQuery({ queryKey: queryKeys.lastAnswers, queryFn: () => loadLastAnswers(db) });
}

const NONE: LastAnswers = new Map();

/** The same, with nothing answered until it has been read: to show how questions stand. */
export const useStandings = (): LastAnswers => useLastAnswers().data ?? NONE;

/** One exam, always read fresh when a page opens it (`isFetchedAfterMount`): the runner takes its starting state from it once. */
export function useAttempt(id: string) {
  const db = useDb();
  return useQuery({ queryKey: queryKeys.attempt(id), queryFn: () => loadAttempt(db, id), refetchOnMount: 'always' });
}

/** Creates an exam from a config and returns its id (or null if no questions matched). */
export function useCreateExam() {
  const db = useDb();
  const invalidate = useInvalidateProgress();
  return useMutation({
    mutationFn: async ({ config, title }: { config: ExamConfig; title: string }) => {
      const startedAt = Date.now();
      let weaknessOf: WeaknessOf | undefined;
      if (config.focus === 'weak') {
        const [states, history] = await Promise.all([loadCardStates(db), loadAnswerHistory(db)]);
        weaknessOf = (sourceId, origin) =>
          weakness({
            schedule: origin === 'card' ? states.get(sourceId) : undefined,
            history: history.get(sourceId),
            now: startedAt,
          });
      }
      const items = buildExamItems(getCatalog(), config, weaknessOf);
      if (items.length === 0) return null;
      const id = randomId('e');
      await createAttempt(db, { id, title, config, items, startedAt });
      return id;
    },
    onSuccess: invalidate,
  });
}

/** Creates an exam and opens it. */
export function useStartExam() {
  const create = useCreateExam();
  const navigate = useNavigate();
  const start = async (config: ExamConfig, title: string) => {
    const id = await create.mutateAsync({ config, title });
    if (id) void navigate(`/exam/${id}`);
  };
  return { start, busy: create.isPending };
}

/** One course's exams, newest first: the ones left open, the finished ones, and their grades. Undefined while loading. */
export function useCourseExams(courseId: string) {
  const attempts = useAttempts().data;
  return useMemo(() => {
    if (!attempts) return undefined;
    const mine = attempts.filter((a) => isOfCourse(a, courseId));
    return { open: mine.filter((a) => a.finishedAt === null), finished: mine.filter((a) => a.finishedAt !== null), grades: gradesOf(mine) };
  }, [attempts, courseId]);
}

const RETRY_OUTCOMES = new Set<Outcome>(['wrong', 'partial', 'skipped']);

/**
 * Starts a new exam with the questions answered wrong (or not at all) in `attempt`. Whatever that
 * one was, this is practice: no clock, and the answer after each question.
 */
export function useRetryMistakes() {
  const db = useDb();
  const invalidate = useInvalidateProgress();
  return useMutation({
    mutationFn: async ({ attempt, title }: { attempt: Attempt; title: string }) => {
      const mistakes = attempt.items.filter((_, i) => RETRY_OUTCOMES.has(attempt.answers.get(i)?.outcome ?? 'skipped'));
      if (mistakes.length === 0) return null;
      const seed = randomSeed();
      const config: ExamConfig = {
        chapterIds: [...new Set(mistakes.map((item) => item.chapterId))],
        count: mistakes.length,
        sources: attempt.config.sources,
        timeLimit: 0,
        feedback: 'immediate',
        seed,
        retryOf: attempt.id,
      };
      const id = randomId('e');
      await createAttempt(db, { id, title, config, items: reshuffle(mistakes, seed), startedAt: Date.now() });
      return id;
    },
    onSuccess: invalidate,
  });
}

export function useDeleteAttempt() {
  const db = useDb();
  const invalidate = useInvalidateProgress();
  return useMutation({ mutationFn: (id: string) => deleteAttempt(db, id), onSuccess: invalidate });
}
