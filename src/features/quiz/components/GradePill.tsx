import { t } from '@/i18n/fa';
import { faNumber } from '@/lib/format';
import { Pill, Text, type TextVariant } from '@/ui';

import { outOf20 } from '../grading';
import { isGraded } from '../kinds';
import type { AttemptSummary } from '../types';
import styles from './quiz.module.css';

/** The color a score (0..1) is shown in: good, passed, or not yet. */
export const gradeTone = (score: number) => (score >= 0.8 ? 'success' : score >= 0.5 ? 'warning' : 'danger');

/** How a finished exam went: a grade out of 20, or for practice, which has no grade, how many were right. */
export function GradePill({ attempt }: { attempt: AttemptSummary }) {
  if (attempt.score === null) return null;
  return isGraded(attempt.use) ? (
    <Pill tone={gradeTone(attempt.score)}>{t.exam.outOf20(outOf20(attempt.score))}</Pill>
  ) : (
    <Pill>{t.exams.right(attempt.correctCount ?? 0, attempt.total)}</Pill>
  );
}

/** A grade (0..1) as a number to be read from afar: «۱۷٫۵ از ۲۰». */
export const Grade = ({ score, variant = 'headline' }: { score: number; variant?: TextVariant }) => (
  <span className={styles.gradeMark}>
    <Text variant={variant} weight="extrabold" color={gradeTone(score)}>
      {faNumber(outOf20(score), 2)}
    </Text>
    <Text variant="caption" color="faint">
      {t.exam.ofTwenty}
    </Text>
  </span>
);
