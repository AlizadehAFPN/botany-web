import { t } from '@/i18n/fa';
import { faDigits } from '@/lib/format';
import { cx, Text } from '@/ui';
import { useCurrentInView } from '@/ui/currentInView';

import type { Outcome } from '../types';
import styles from './quiz.module.css';

/** Where a question stands: its outcome where that may be seen already, otherwise only that it is answered. */
export type QuestionState = Exclude<Outcome, 'skipped'> | 'answered' | null;

/** Every question of the exam as a numbered leaf: what is answered and what is not, and a way to any of them. */
export function Navigator({ states, position, onGo, panel }: { states: readonly QuestionState[]; position: number; onGo: (position: number) => void; panel?: boolean }) {
  const numbers = useCurrentInView<HTMLDivElement>(position);
  const answered = states.filter((s) => s !== null).length;
  return (
    <nav data-glass={panel || undefined} aria-label={t.exam.questions} className={cx(styles.navigator, panel && styles.panel)}>
      <div className="row between">
        <Text as="h2" weight="bold">
          {t.exam.questions}
        </Text>
        <Text variant="caption" color="muted">
          {t.common.of(answered, states.length)}
        </Text>
      </div>
      <div ref={numbers} className={styles.numbers}>
        {states.map((state, i) => (
          <button key={i} type="button" className={styles.number} data-state={state ?? undefined} aria-current={i === position ? 'step' : undefined} aria-label={t.exam.questionState(i + 1, state !== null)} onClick={() => onGo(i)}>
            {faDigits(i + 1)}
          </button>
        ))}
      </div>
    </nav>
  );
}
