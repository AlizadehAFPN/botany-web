import type { CSSProperties } from 'react';

import { t } from '@/i18n/fa';
import { faDigits } from '@/lib/format';
import { Glyph, HeroCard, SunDial, Surface, Text } from '@/ui';

import type { Rating } from '../scheduler';
import { RATING_COLORS } from './ratings';
import { ratingOptions } from './RatingBar';
import styles from './review.module.css';

/** The end of a session: a full sun, and how the answers went. */
export function Finished({ tally, practice }: { tally: Record<Rating, number>; practice: boolean }) {
  const reviewed = Object.values(tally).reduce((a, b) => a + b, 0);
  // Free practice has two answers; known first, as the bar reads from what went well.
  const parts = practice ? [...ratingOptions(true)].reverse() : ratingOptions(false);
  return (
    <>
      <HeroCard pattern="rings" seed={3} className={styles.finished}>
        <SunDial value={1} size={148} trackColor="rgb(255 255 255 / 0.22)" rays={40}>
          <Glyph name="flower-tulip" size={50} />
        </SunDial>
        <Text as="h2" variant="display" weight="extrabold" color="onHero">
          {practice ? t.review.practiceFinishedTitle : t.review.finishedTitle}
        </Text>
        <Text as="p" color="onHeroMuted">
          {practice ? t.review.practiceFinishedMessage(reviewed) : t.review.finishedMessage(reviewed)}
        </Text>
      </HeroCard>
      <Surface className={styles.result}>
        <Text as="h3" weight="bold">
          {t.review.sessionResult}
        </Text>
        <div className={styles.bar} aria-hidden>
          {parts.map(({ rating }) => (tally[rating] > 0 ? <span key={rating} style={{ flex: tally[rating], background: RATING_COLORS[rating].fg }} /> : null))}
        </div>
        <div className={styles.tally}>
          {parts.map(({ rating, label }) => (
            <div key={rating} style={{ '--fg': RATING_COLORS[rating].fg } as CSSProperties}>
              <b>{faDigits(tally[rating])}</b>
              <span>{label}</span>
            </div>
          ))}
        </div>
      </Surface>
    </>
  );
}
