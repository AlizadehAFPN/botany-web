import { t } from '@/i18n/fa';
import { ProgressBar } from '@/ui';

import type { Rating } from '../scheduler';
import styles from './review.module.css';

/** More plots than this would be too thin to see. */
const MOST_PLOTS = 90;

/** How far the session has come: a plot for every card, in the colour of its answer once it is given. */
export function SessionProgress({ answers, total }: { answers: readonly { rating: Rating }[]; total: number }) {
  const place = Math.min(answers.length + 1, total);
  return (
    <div className={styles.progress}>
      {total > MOST_PLOTS ? (
        <ProgressBar value={answers.length / total} height={8} color="var(--on-scene-accent)" track="var(--scene-track)" />
      ) : (
        <div className={styles.plots} role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={answers.length} aria-label={t.review.progress(place, total)}>
          {Array.from({ length: total }, (_, i) => (
            <span key={i} data-now={i === answers.length || undefined} style={i < answers.length ? { background: PLOT[answers[i].rating] } : undefined} />
          ))}
        </div>
      )}
      <span style={{ flex: 'none' }}>{t.review.progress(place, total)}</span>
    </div>
  );
}

/** Light enough to read on the photograph in either theme. */
const PLOT: Record<Rating, string> = { 1: '#f08b78', 2: '#edb84f', 3: 'var(--on-scene-accent)', 4: '#8fc7e8' };
