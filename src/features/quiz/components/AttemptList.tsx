import { Link } from 'react-router';

import { t } from '@/i18n/fa';
import { faDate, faNumber } from '@/lib/format';
import { confirm, IconButton, IconTile, SunDial, Surface, Text, TONES } from '@/ui';

import { outOf20 } from '../grading';
import { useDeleteAttempt } from '../hooks';
import type { AttemptSummary } from '../types';
import { gradeTone } from './MockExamCard';
import styles from './quiz.module.css';

/** Exams as rows: a row opens its exam (to go on with it, or its result), the bin at its end removes it. */
export function AttemptList({ attempts }: { attempts: readonly AttemptSummary[] }) {
  const deleteAttempt = useDeleteAttempt();
  const remove = async (attempt: AttemptSummary) => {
    if (await confirm({ title: t.exams.deleteTitle, message: `${attempt.title}\n${t.exams.deleteMessage}`, confirm: t.common.delete, cancel: t.common.cancel, danger: true })) deleteAttempt.mutate(attempt.id);
  };
  return (
    <Surface className={styles.list}>
      {attempts.map((attempt) => {
        const finished = attempt.finishedAt !== null;
        return (
          <div key={attempt.id} className={styles.attempt}>
            {finished && attempt.score !== null ? (
              <SunDial value={attempt.score} size={68} rays={28} weight={2.5} length={6} color={TONES[gradeTone(attempt.score)].fg} label={t.exam.outOf20(outOf20(attempt.score))}>
                <Text variant="label" weight="extrabold">
                  {faNumber(outOf20(attempt.score), 2)}
                </Text>
              </SunDial>
            ) : (
              <span style={{ display: 'grid', placeItems: 'center', width: 68, height: 68 }}>
                <IconTile icon={finished ? 'document-text' : 'hourglass'} tone={finished ? 'primary' : 'warning'} size={50} />
              </span>
            )}
            <div className="grow">
              <Link to={finished ? `/exam/${attempt.id}/result` : `/exam/${attempt.id}`}>
                <Text weight="semibold" bidi lines={2}>
                  {attempt.title}
                </Text>
              </Link>
              <Text as="p" variant="caption" color="muted">
                {finished ? [faDate(attempt.finishedAt ?? attempt.startedAt), t.common.questions(attempt.total)].join(t.common.sep) : t.exams.answered(attempt.answeredCount, attempt.total)}
              </Text>
            </div>
            {finished ? null : (
              <Text variant="label" weight="bold" color="primary">
                {t.today.resume}
              </Text>
            )}
            <IconButton look="plain" icon="trash-outline" label={t.exams.deleteLabel(attempt.title)} title={t.exams.deleteTitle} size={38} className={styles.bin} onClick={() => void remove(attempt)} />
          </div>
        );
      })}
    </Surface>
  );
}
