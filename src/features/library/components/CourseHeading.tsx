import type { ReactNode } from 'react';

import type { Course } from '@/catalog/types';
import { useExamStarts } from '@/features/flashcards/hooks';
import { t } from '@/i18n/fa';
import { calendarDaysBetween } from '@/lib/format';
import { GoldTag, Text } from '@/ui';

import { CourseEmblem } from './CourseCover';
import styles from './library.module.css';

/** The top of a page about one side of a course (its exams, its progress): whose page it is, and how far off its exam is. */
export const CourseHeading = ({ course, title, now, children }: { course: Course; title: string; now: number; children?: ReactNode }) => (
  <div className={styles.heading}>
    <CourseEmblem course={course} size={68} />
    <div className="grow">
      <Text as="h1" variant="display" weight="extrabold" bidi className="balance">
        {title}
      </Text>
      <div className={styles.tags}>
        {children}
        <ExamCountdown courseId={course.id} now={now} />
      </div>
    </div>
  </div>
);

/** «۱۷ روز تا امتحان» on a gold tag; it opens the exam dates. Nothing for a course with no date ahead. */
export function ExamCountdown({ courseId, now }: { courseId: string; now: number }) {
  const start = useExamStarts().get(courseId);
  const days = start !== undefined ? calendarDaysBetween(now, start) : -1;
  if (days < 0) return null;
  return (
    <GoldTag icon="hourglass-outline" to="/exam-dates">
      {t.today.examIn(days)}
    </GoldTag>
  );
}
