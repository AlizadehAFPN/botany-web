import type { CSSProperties } from 'react';

import { t } from '@/i18n/fa';
import { faDigits } from '@/lib/format';

import type { Mastery } from '../standing';
import styles from './quiz.module.css';

/** How a set of questions stands, as one bar in three parts (known, to practise, never asked) with the numbers under it. */
export function MasteryBar({ mastery }: { mastery: Mastery }) {
  const parts = [
    { label: t.mastery.known, value: mastery.known, color: 'var(--success)' },
    { label: t.mastery.weak, value: mastery.weak, color: 'var(--accent-bright)' },
    { label: t.mastery.unseen, value: mastery.unseen, color: 'var(--border-strong)' },
  ];
  return (
    <div className={styles.standing}>
      <div className={styles.bar} aria-hidden>
        {parts.map((part) => (part.value > 0 ? <span key={part.label} style={{ flex: part.value, background: part.color }} /> : null))}
      </div>
      <div className={styles.counts} style={{ '--n': parts.length } as CSSProperties}>
        {parts.map((part) => (
          <div key={part.label} style={{ '--fg': part.color } as CSSProperties}>
            <b>{faDigits(part.value)}</b>
            <span>{part.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
