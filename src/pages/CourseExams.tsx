import { useState } from 'react';
import { useParams } from 'react-router';

import { Columns, Page } from '@/app/Page';
import { encodeScope } from '@/catalog/scope';
import { useCatalog } from '@/catalog/store';
import { useNow } from '@/db/queries';
import { useAskFocus } from '@/features/ask/focus';
import { CourseHeading } from '@/features/library/components/CourseHeading';
import { AttemptList } from '@/features/quiz/components/AttemptList';
import { GradesCard } from '@/features/quiz/components/GradesCard';
import { KindPill } from '@/features/quiz/components/KindPill';
import { MasteryBar } from '@/features/quiz/components/MasteryBar';
import { MockCard } from '@/features/quiz/components/MockCard';
import styles from '@/features/quiz/components/quiz.module.css';
import { useCourseExams, useLastAnswers } from '@/features/quiz/hooks';
import { kindOfCourse } from '@/features/quiz/kinds';
import { newExamPath, practicePath } from '@/features/quiz/paths';
import { askedIn, masteryOf } from '@/features/quiz/standing';
import { t } from '@/i18n/fa';
import { Button, Divider, EmptyState, IconTile, ListRow, SectionHeader, Surface, Text } from '@/ui';

import { NotFoundPage } from './NotFound';

/** How many results are shown before asking for the rest. */
const LATEST = 5;

/**
 * A course's exams, all in one place: what kind they are, the three ways to work with its
 * questions (a mock exam, practice, an exam of one's own), how its questions stand, and the
 * results of everything taken so far.
 */
export function CourseExamsPage() {
  const catalog = useCatalog();
  const { courseId = '' } = useParams();
  const course = catalog.course(courseId);
  const now = useNow();
  const last = useLastAnswers().data;
  const exams = useCourseExams(courseId);
  const [all, setAll] = useState(false);
  useAskFocus(course ? { kind: 'course', courseId: course.id } : null);
  if (!course) return <NotFoundPage />;

  const title = t.courseExams.title(course.title);
  const mastery = last ? masteryOf(askedIn(catalog, course.chapterIds), last) : null;
  const hasCards = catalog.cardsIn(course.chapterIds).length > 0;
  // The mock exam left open is picked up from its own card.
  const waiting = exams?.open.filter((a) => a.use !== 'mock') ?? [];
  const finished = exams?.finished ?? [];
  return (
    <Page title={title} crumbs={[{ label: t.exams.title, to: '/exams' }]}>
      <CourseHeading course={course} title={title} now={now}>
        <KindPill kind={kindOfCourse(course.id)} />
      </CourseHeading>
      {mastery && exams ? (
        <Columns
          lead={
            <>
              <MockCard course={course} />
              {mastery.total > 0 || hasCards ? (
                <Surface padding="6px 22px">
                  {mastery.total > 0 ? (
                    <>
                      <ListRow title={t.courseExams.practice} subtitle={t.courseExams.practiceHint} leading={<IconTile icon="create" size={46} />} to={practicePath(course.id)} />
                      <Divider />
                    </>
                  ) : null}
                  <ListRow title={t.courseExams.custom} subtitle={t.courseExams.customHint} leading={<IconTile icon="options" tone="accent" size={46} />} to={newExamPath(encodeScope({ type: 'course', id: course.id }))} />
                </Surface>
              ) : (
                <EmptyState icon="checkbox-outline" title={t.courseExams.nothing} message={t.courseExams.nothingHint} tone="neutral" fill />
              )}
              {waiting.length > 0 ? (
                <>
                  <SectionHeader title={t.exams.inProgress} />
                  <AttemptList attempts={waiting} inCourse />
                </>
              ) : null}
              {mastery.total > 0 ? (
                <>
                  <SectionHeader title={t.courseExams.standing} />
                  <Surface className={styles.stack}>
                    <MasteryBar mastery={mastery} />
                    <Text as="p" variant="caption" color="muted">
                      {t.mastery.explain}
                    </Text>
                  </Surface>
                </>
              ) : null}
            </>
          }>
          <SectionHeader title={t.courseExams.results} />
          <GradesCard grades={exams.grades} />
          {finished.length > 0 ? (
            <AttemptList attempts={all ? finished : finished.slice(0, LATEST)} inCourse />
          ) : (
            <EmptyState glyph="clipboard-text-outline" title={t.courseExams.noResults} message={t.courseExams.noResultsHint} tone="neutral" fill />
          )}
          {!all && finished.length > LATEST ? (
            <Button variant="glass" onClick={() => setAll(true)}>
              {t.courseExams.showAll(finished.length)}
            </Button>
          ) : null}
        </Columns>
      ) : null}
    </Page>
  );
}
