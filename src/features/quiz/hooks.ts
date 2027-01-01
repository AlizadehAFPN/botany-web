import { useMutation, useQuery } from '@tanstack/react-query';

import { getCatalog } from '@/catalog/store';
import { useDb } from '@/db/database';
import { queryKeys, useInvalidateProgress } from '@/db/queries';
import { loadCardStates } from '@/features/flashcards/storage';
import { randomId, randomSeed } from '@/lib/random';
import { getSettings } from '@/settings/store';

import type { LastAnswer } from './likely';
import { buildExamItems, reshuffle, type WeaknessOf } from './materialize';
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

const NONE: ReadonlyMap<string, LastAnswer> = new Map();

/** The same, with nothing answered until it has been read: to show how questions stand. */
export const useStandings = (): ReadonlyMap<string, LastAnswer> => useLastAnswers().data ?? NONE;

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

const RETRY_OUTCOMES = new Set<Outcome>(['wrong', 'partial', 'skipped']);

/** Starts a new exam with the questions answered wrong (or not at all) in `attempt`. */
export function useRetryMistakes() {
  const db = useDb();
  const invalidate = useInvalidateProgress();
  return useMutation({
    mutationFn: async ({ attempt, title }: { attempt: Attempt; title: string }) => {
      const mistakes = attempt.items.filter((_, i) => RETRY_OUTCOMES.has(attempt.answers.get(i)?.outcome ?? 'skipped'));
      if (mistakes.length === 0) return null;
      const seed = randomSeed();
      const config: ExamConfig = { ...attempt.config, count: mistakes.length, seed, retryOf: attempt.id };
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
