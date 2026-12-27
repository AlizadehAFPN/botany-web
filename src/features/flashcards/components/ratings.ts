import { t } from '@/i18n/fa';

import type { Rating } from '../scheduler';

export const RATING_COLORS: Record<Rating, { fg: string; bg: string }> = {
  1: { fg: 'var(--danger)', bg: 'var(--danger-soft)' },
  2: { fg: 'var(--warning)', bg: 'var(--warning-soft)' },
  3: { fg: 'var(--success)', bg: 'var(--success-soft)' },
  4: { fg: 'var(--info)', bg: 'var(--info-soft)' },
};

/** The answers of free practice, as the ratings they are counted as: forgotten, or known. */
export const PRACTICE_RATINGS: readonly { rating: Rating; label: string }[] = [
  { rating: 1, label: t.review.practiceRatings.forgot },
  { rating: 3, label: t.review.practiceRatings.knew },
];
