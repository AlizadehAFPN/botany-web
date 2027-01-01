/**
 * Query keys and shared hooks for reading progress data with TanStack Query.
 * All progress keys start with 'progress', so one invalidation refreshes every
 * screen after the user studies something.
 */
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useState } from 'react';

import { announce } from './tabs';

export const queryKeys = {
  progress: ['progress'] as const,
  cardStates: ['progress', 'card-states'] as const,
  reviewStats: (since: number) => ['progress', 'review-stats', since] as const,
  newCardsSince: (since: number) => ['progress', 'new-cards', since] as const,
  chapterProgress: ['progress', 'chapter-progress'] as const,
  attempts: ['progress', 'attempts'] as const,
  attempt: (id: string) => ['progress', 'attempt', id] as const,
  activity: ['progress', 'activity'] as const,
  dailyReviews: (since: number) => ['progress', 'daily-reviews', since] as const,
  examAverage: ['progress', 'exam-average'] as const,
  lastAnswers: ['progress', 'last-answers'] as const,
  /** The courses one can study, and which ones are studied here (not progress: sync and joining change it). */
  courses: ['courses'] as const,
};

/** Call after the user changes their progress: refreshes every screen, in the other open tabs as well. */
export function useInvalidateProgress() {
  const queryClient = useQueryClient();
  return useCallback(() => {
    announce('progress');
    return queryClient.invalidateQueries({ queryKey: queryKeys.progress });
  }, [queryClient]);
}

const MINUTE = 60_000;

/**
 * The current time, to the minute: a page can stay open for hours, so what is due follows the
 * clock while it is in view, and catches up at once when the tab comes back to the front.
 */
export function useNow(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === 'visible') setNow(Date.now());
    };
    const timer = setInterval(refresh, MINUTE);
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('focus', refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('focus', refresh);
    };
  }, []);
  return now;
}
