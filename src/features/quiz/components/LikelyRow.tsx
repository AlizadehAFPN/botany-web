import type { CSSProperties } from 'react';
import { Link, type To } from 'react-router';

import type { OpenQuestion } from '@/catalog/types';
import { plainText } from '@/features/search/search';
import { t } from '@/i18n/fa';
import { faDigits } from '@/lib/format';
import { cx, Icon, Pill, Text, type IconName } from '@/ui';

import { isPast, isPriority, isProblem } from '../likely';
import type { Outcome } from '../types';
import styles from './likely.module.css';

const MARKS: Record<Outcome, { icon: IconName; color: string } | null> = {
  correct: { icon: 'checkmark', color: 'var(--success)' },
  partial: { icon: 'remove', color: 'var(--warning)' },
  wrong: { icon: 'close', color: 'var(--danger)' },
  skipped: null,
};

/** What kind of question it is, and whether it is the professor's own or one to practise first. */
export function LikelyPills({ question }: { question: OpenQuestion }) {
  return (
    <span className={styles.pills}>
      <Pill size="sm">{isProblem(question) ? t.likely.kinds.problem : t.likely.kinds.explain}</Pill>
      {isPast(question) ? (
        <Pill tone="primary" icon="school" size="sm">
          {t.likely.pastMark}
        </Pill>
      ) : null}
      {isPriority(question) ? (
        <Pill tone="accent" icon="star" size="sm">
          {t.likely.priority}
        </Pill>
      ) : null}
    </span>
  );
}

/** A likely question in a list: how it went the last time it was asked (its number before that), the start of its text, and its kind. */
export function LikelyRow({ question, number, outcome, to }: { question: OpenQuestion; number: number; outcome: Outcome | undefined; to: To }) {
  const mark = outcome ? MARKS[outcome] : null;
  return (
    <Link to={to} className={styles.row}>
      <span className={cx(styles.mark, mark && styles.marked)} style={mark ? ({ '--mark': mark.color } as CSSProperties) : undefined}>
        {mark ? <Icon name={mark.icon} size={17} /> : faDigits(number)}
      </span>
      <Text lines={3} bidi className={styles.rowText}>
        {plainText(question.prompt)}
      </Text>
      <span className="sr-only">{t.likely.standing[outcome ?? 'new']}</span>
      <LikelyPills question={question} />
      <Icon name="chevron-forward" size={16} className={styles.chevron} />
    </Link>
  );
}
