import { Link } from 'react-router';

import type { Catalog } from '@/catalog/catalog';
import { useCatalog } from '@/catalog/store';
import { CourseEmblem } from '@/features/library/components/CourseCover';
import { t } from '@/i18n/fa';
import { faDate } from '@/lib/format';
import { confirm, IconButton, IconTile, Surface, Text, type IconName } from '@/ui';

import { useDeleteAttempt } from '../hooks';
import { subjectOf, type ExamUse } from '../kinds';
import type { AttemptSummary } from '../types';
import { GradePill } from './GradePill';
import styles from './quiz.module.css';

const USE_ICON: Record<ExamUse, IconName> = { mock: 'ribbon', practice: 'create', custom: 'options', retry: 'refresh' };

/** The course an exam is about, or how many, for one that mixed them. Nothing for a course no longer here. */
export function courseNameOf(catalog: Catalog, attempt: AttemptSummary): string | null {
  if (attempt.courseIds.length > 1) return t.exams.manyCourses(attempt.courseIds.length);
  return catalog.course(attempt.courseIds[0] ?? '')?.title ?? null;
}

/** What to call an exam in a list: «آزمون آزمایشی», or what it was and about what («تمرین: گازها»). */
function nameOf(attempt: AttemptSummary, course: string | null): string {
  const subject = subjectOf(attempt.title);
  return attempt.use === 'mock' || subject === course ? t.uses[attempt.use] : t.exams.nameOf(t.uses[attempt.use], subject);
}

export interface AttemptListProps {
  attempts: readonly AttemptSummary[];
  /** On a course's own page: every row is about that course, so none of them says so. */
  inCourse?: boolean;
}

/**
 * Exams as rows, always the same: what it was, its course and kind, when, and how it went. A row
 * opens its exam (to go on with it, or its result), the bin at its end removes it.
 */
export function AttemptList({ attempts, inCourse = false }: AttemptListProps) {
  return (
    <Surface className={styles.list}>
      {attempts.map((attempt) => (
        <AttemptRow key={attempt.id} attempt={attempt} inCourse={inCourse} />
      ))}
    </Surface>
  );
}

function AttemptRow({ attempt, inCourse }: { attempt: AttemptSummary; inCourse: boolean }) {
  const catalog = useCatalog();
  const deleteAttempt = useDeleteAttempt();
  const course = attempt.courseIds.length === 1 ? catalog.course(attempt.courseIds[0]) : undefined;
  const courseName = courseNameOf(catalog, attempt);
  const finished = attempt.finishedAt !== null;
  const name = nameOf(attempt, courseName);
  const details = [
    inCourse ? null : courseName,
    attempt.kind ? t.kinds.name[attempt.kind] : null,
    finished ? faDate(attempt.finishedAt ?? attempt.startedAt) : t.exams.answered(attempt.answeredCount, attempt.total),
  ];
  const remove = async () => {
    if (await confirm({ title: t.exams.deleteTitle, message: `${name}\n${t.exams.deleteMessage}`, confirm: t.common.delete, cancel: t.common.cancel, danger: true })) deleteAttempt.mutate(attempt.id);
  };
  return (
    <div className={styles.attempt}>
      {course && !inCourse ? <CourseEmblem course={course} size={46} /> : <IconTile icon={finished ? USE_ICON[attempt.use] : 'hourglass'} tone={finished ? 'primary' : 'warning'} size={46} />}
      <div className={styles.attemptText}>
        <div className="grow">
          <Link to={finished ? `/exam/${attempt.id}/result` : `/exam/${attempt.id}`}>
            <Text weight="semibold" bidi lines={2}>
              {name}
            </Text>
          </Link>
          <Text as="p" variant="caption" color="muted">
            {details.filter(Boolean).join(t.common.sep)}
          </Text>
        </div>
        {finished ? (
          <GradePill attempt={attempt} />
        ) : (
          <Text variant="label" weight="bold" color="primary">
            {t.today.resume}
          </Text>
        )}
      </div>
      <IconButton look="plain" icon="trash-outline" label={t.exams.deleteLabel(name)} title={t.exams.deleteTitle} size={38} className={styles.bin} onClick={() => void remove()} />
    </div>
  );
}
