import { Link } from 'react-router';

import { t } from '@/i18n/fa';
import { faNumber } from '@/lib/format';
import { Divider, Surface, Text, TONES } from '@/ui';

import { outOf20 } from '../grading';
import type { Grades } from '../standing';
import { Grade, gradeTone } from './GradePill';
import styles from './quiz.module.css';

/** The grades of a course's exams: the average, the last and the best, and the latest ones as bars, each a way to its result. Nothing before the first. */
export function GradesCard({ grades }: { grades: Grades }) {
  if (grades.average === null || grades.last === null || grades.best === null) return null;
  const numbers = [
    { label: t.grades.average, value: grades.average },
    { label: t.grades.last, value: grades.last },
    { label: t.grades.best, value: grades.best },
  ];
  return (
    <Surface className={styles.stack}>
      <div className={styles.thirds}>
        {numbers.map(({ label, value }) => (
          <div key={label}>
            <Grade score={value} />
            <Text as="p" variant="caption" color="muted">
              {label}
            </Text>
          </div>
        ))}
      </div>
      {/* One grade is no trend yet. */}
      {grades.recent.length > 1 ? (
        <>
          <Divider />
          <div className={styles.trend}>
            <Text as="h3" variant="caption" weight="semibold" color="muted">
              {t.grades.chart}
            </Text>
            <div className={styles.bars}>
              {grades.recent.map(({ id, score }, i) => (
                <Link key={id} to={`/exam/${id}/result`} className={styles.gradeBar} style={{ color: TONES[gradeTone(score)].fg }} aria-label={t.exam.outOf20(outOf20(score))}>
                  {faNumber(outOf20(score), 2)}
                  <span>
                    <i style={{ height: `${Math.max(4, score * 100)}%`, animationDelay: `${i * 50}ms` }} />
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </>
      ) : null}
      <Text as="p" variant="caption" color="muted">
        {t.grades.rule}
      </Text>
    </Surface>
  );
}
