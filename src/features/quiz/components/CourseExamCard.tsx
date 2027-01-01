import { useCatalog } from '@/catalog/store';
import type { Course } from '@/catalog/types';
import { CourseEmblem } from '@/features/library/components/CourseCover';
import { t } from '@/i18n/fa';
import { Icon, ProgressBar, Surface, Text } from '@/ui';

import { useCourseExams, useStandings } from '../hooks';
import { kindOfCourse } from '../kinds';
import { courseExamsPath } from '../paths';
import { askedIn, masteryOf } from '../standing';
import { Grade } from './GradePill';
import { KindPill } from './KindPill';
import styles from './quiz.module.css';

/** A course on the exams page: the kind of its exam, how many of its questions are known, and the average so far. Opens its own page of exams. */
export function CourseExamCard({ course }: { course: Course }) {
  const catalog = useCatalog();
  const mastery = masteryOf(askedIn(catalog, course.chapterIds), useStandings());
  const average = useCourseExams(course.id)?.grades.average ?? null;
  return (
    <Surface to={courseExamsPath(course.id)} className={styles.courseCard}>
      <div className={styles.courseHead}>
        <CourseEmblem course={course} size={54} />
        <div className={styles.courseName}>
          <Text as="h3" weight="bold" bidi lines={2}>
            {course.title}
          </Text>
          <span>
            <KindPill kind={kindOfCourse(course.id)} size="sm" />
          </span>
        </div>
        {average !== null ? (
          <div className={styles.courseGrade}>
            <Grade score={average} variant="title" />
            <Text variant="caption" color="muted">
              {t.grades.average}
            </Text>
          </div>
        ) : null}
        <Icon name="chevron-forward" size={17} className={styles.chevron} />
      </div>
      {mastery.total > 0 ? <ProgressBar value={mastery.known / mastery.total} color="var(--success)" height={7} /> : null}
      <Text as="p" variant="caption" color="muted">
        {mastery.total > 0 ? t.mastery.line(mastery.known, mastery.total) : t.courseExams.nothing}
      </Text>
    </Surface>
  );
}
