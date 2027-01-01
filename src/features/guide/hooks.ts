import { useMemo } from 'react';

import { useCatalog } from '@/catalog/store';
import { useCardStates } from '@/features/flashcards/hooks';
import { useAttempts } from '@/features/quiz/hooks';
import { askedIn } from '@/features/quiz/standing';
import { useChapterProgress } from '@/features/reader/hooks';
import { features } from '@/lib/features';

import { guideState, type GuideState } from './steps';

/** Where the first steps stand; undefined while the progress loads. */
export function useGuide(): GuideState | undefined {
  const catalog = useCatalog();
  const states = useCardStates().data;
  const progress = useChapterProgress().data;
  const attempts = useAttempts().data;
  return useMemo(() => {
    if (!states || !progress || !attempts) return undefined;
    return guideState({
      courses: catalog.courses.length,
      hasCards: catalog.totals.cards > 0,
      hasQuestions: features.exams && askedIn(catalog, catalog.allChapterIds()).length > 0,
      chaptersRead: [...progress.values()].filter((mark) => mark.completedAt !== null).length,
      cardsReviewed: states.size,
      examsFinished: attempts.filter((a) => a.finishedAt !== null).length,
    });
  }, [catalog, states, progress, attempts]);
}
