import type { CSSProperties } from 'react';
import { Link, type To } from 'react-router';

import type { Question } from '@/catalog/types';
import { plainText } from '@/features/search/search';
import { t } from '@/i18n/fa';
import { faDigits } from '@/lib/format';
import { cx, Icon, Pill, Text, type IconName } from '@/ui';

import { isLikely, isPast, isPriority, isProblem } from '../bank';
import type { Outcome } from '../types';
import styles from './questions.module.css';

const MARKS: Record<Outcome, { icon: IconName; color: string } | null> = {
  correct: { icon: 'checkmark', color: 'var(--success)' },
  partial: { icon: 'remove', color: 'var(--warning)' },
  wrong: { icon: 'close', color: 'var(--danger)' },
  skipped: null,
};

/** What the content's tags say of a question: a problem or an explanation, the professor's own, one to practise first. */
export function QuestionPills({ question }: { question: Question }) {
  const tagged = isLikely(question) || isProblem(question);
  if (!tagged && !isPast(question) && !isPriority(question)) return null;
  return (
    <span className={styles.pills}>
      {tagged ? <Pill size="sm">{isProblem(question) ? t.practice.nature.problem : t.practice.nature.explain}</Pill> : null}
      {isPast(question) ? (
        <Pill tone="primary" icon="school" size="sm">
          {t.practice.pastMark}
        </Pill>
      ) : null}
      {isPriority(question) ? (
        <Pill tone="accent" icon="star" size="sm">
          {t.practice.priority}
        </Pill>
      ) : null}
    </span>
  );
}

/** A question in a list: how it went the last time it was asked (its number before that), the start of its text, and what its tags say. */
export function QuestionRow({ question, number, outcome, to }: { question: Question; number: number; outcome: Outcome | undefined; to: To }) {
  const mark = outcome ? MARKS[outcome] : null;
  return (
    <Link to={to} className={styles.row}>
      <span className={cx(styles.mark, mark && styles.marked)} style={mark ? ({ '--mark': mark.color } as CSSProperties) : undefined}>
        {mark ? <Icon name={mark.icon} size={17} /> : faDigits(number)}
      </span>
      <Text lines={3} bidi className={styles.rowText}>
        {plainText(question.prompt)}
      </Text>
      <span className="sr-only">{t.practice.standing[outcome ?? 'new']}</span>
      <QuestionPills question={question} />
      <Icon name="chevron-forward" size={16} className={styles.chevron} />
    </Link>
  );
}
