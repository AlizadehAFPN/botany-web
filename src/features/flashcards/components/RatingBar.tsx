import type { CSSProperties } from 'react';

import { t } from '@/i18n/fa';
import { faDigits } from '@/lib/format';
import { Kbd, Text } from '@/ui';

import { nextReviewLabel } from '../labels';
import { RATINGS, type CardSchedule, type Rating } from '../scheduler';
import { PRACTICE_RATINGS, RATING_COLORS } from './ratings';
import styles from './review.module.css';

export interface RatingBarProps {
  /** The schedule each rating would give, to show «همین جلسه»، «فردا»، «۳ روز»… Omitted in free practice. */
  preview?: Record<Rating, CardSchedule>;
  now?: number;
  /**
   * Free practice: nothing is scheduled, so how hard a card felt changes nothing. Two answers
   * are left (did I know it or not) and `hint` says that the schedule stays as it is.
   */
  practice?: boolean;
  hint?: string;
  onRate: (rating: Rating) => void;
}

/** What each answer is called and which rating it is, in the order of the keys 1, 2, 3. */
export const ratingOptions = (practice: boolean) => (practice ? PRACTICE_RATINGS : RATINGS.map((rating) => ({ rating, label: t.review.ratings[rating] })));

/** The self-assessment buttons shown after the answer is revealed: three in a review, two in free practice. */
export function RatingBar({ preview, now = 0, practice = false, hint, onRate }: RatingBarProps) {
  return (
    <div className={styles.rating}>
      <Text as="p" variant="label" weight="medium" center className="on-photo">
        {hint ?? t.review.howWell}
      </Text>
      <div className={styles.rates}>
        {ratingOptions(practice).map(({ rating, label }, i) => {
          const { fg, bg } = RATING_COLORS[rating];
          return (
            <button key={rating} type="button" className={styles.rate} style={{ '--fg': fg, '--bg': bg } as CSSProperties} onClick={() => onRate(rating)}>
              <Kbd>{faDigits(i + 1)}</Kbd>
              {label}
              {preview ? <small>{nextReviewLabel(preview[rating], now)}</small> : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}
