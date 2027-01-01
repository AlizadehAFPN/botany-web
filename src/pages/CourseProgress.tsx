import { useParams } from 'react-router';

import { Columns, Page } from '@/app/Page';
import { useCatalog } from '@/catalog/store';
import { useNow } from '@/db/queries';
import { useAskFocus } from '@/features/ask/focus';
import { CourseHeading } from '@/features/library/components/CourseHeading';
import { GrowthCard } from '@/features/library/components/GrowthCard';
import { courseArt } from '@/features/library/courseArt';
import { shelfOf } from '@/features/library/shelf';
import { GradesCard } from '@/features/quiz/components/GradesCard';
import { KindPill } from '@/features/quiz/components/KindPill';
import { MasteryBar } from '@/features/quiz/components/MasteryBar';
import styles from '@/features/quiz/components/quiz.module.css';
import { useCourseExams, useLastAnswers } from '@/features/quiz/hooks';
import { kindOfCourse } from '@/features/quiz/kinds';
import { courseExamsPath } from '@/features/quiz/paths';
import { askedIn, masteryOf } from '@/features/quiz/standing';
import { useChapterProgress } from '@/features/reader/hooks';
import { chaptersToRead } from '@/features/reader/next';
import progress from '@/features/stats/components/progress.module.css';
import { Line } from '@/features/stats/components/Line';
import { t } from '@/i18n/fa';
import { features } from '@/lib/features';
import { Button, SectionHeader, Surface, Text } from '@/ui';
import { useDark } from '@/ui/theme/mode';

import { NotFoundPage } from './NotFound';

/**
 * How one course is going, in the order it is studied: what has been read, volume by volume; how
 * far its cards have grown; how its questions stand; and the grades of its exams.
 */
export function CourseProgressPage() {
  const catalog = useCatalog();
  const { courseId = '' } = useParams();
  const course = catalog.course(courseId);
  const now = useNow();
  const dark = useDark();
  const marks = useChapterProgress().data;
  const last = useLastAnswers().data;
  const exams = useCourseExams(courseId);
  useAskFocus(course ? { kind: 'course', courseId: course.id } : null);
  if (!course) return <NotFoundPage />;

  const title = t.progress.ofCourse(course.title);
  const art = courseArt(course);
  const tint = dark ? art.onDark : art.onLight;
  const hasCards = catalog.cardsIn(course.chapterIds).length > 0;
  const volumes = shelfOf(catalog, course.id).flatMap((volume) => {
    const toRead = chaptersToRead(volume.chapterIds);
    return toRead.length > 0 ? [{ volume, total: toRead.length, read: toRead.filter((id) => marks?.get(id)?.completedAt != null).length }] : [];
  });
  const mastery = last ? masteryOf(askedIn(catalog, course.chapterIds), last) : null;
  return (
    <Page title={title} crumbs={[{ label: t.progress.title, to: '/progress' }]}>
      <CourseHeading course={course} title={title} now={now} />
      {marks && mastery && exams ? (
        <Columns
          lead={
            <>
              {volumes.length > 0 ? (
                <>
                  <SectionHeader title={t.progress.reading} />
                  <Surface className={progress.lines}>
                    {volumes.map(({ volume, read, total }) => (
                      <Line key={volume.id} label={volume.title} value={t.progress.read(read, total)} ratio={read / total} color={tint} />
                    ))}
                  </Surface>
                </>
              ) : null}
              {hasCards ? (
                <>
                  <SectionHeader title={t.progress.cards} />
                  <GrowthCard chapterIds={course.chapterIds} now={now} tint={tint} titled={false} />
                </>
              ) : null}
            </>
          }>
          {features.exams && mastery.total > 0 ? (
            <>
              <SectionHeader title={t.courseExams.standing} action={<KindPill kind={kindOfCourse(course.id)} />} />
              <Surface className={styles.stack}>
                <MasteryBar mastery={mastery} />
                <Text as="p" variant="caption" color="muted">
                  {t.mastery.explain}
                </Text>
              </Surface>
              <SectionHeader title={t.progress.grades} />
              {exams.grades.count > 0 ? (
                <GradesCard grades={exams.grades} />
              ) : (
                <Surface>
                  <Text as="p" color="muted">
                    {t.progress.noGrade}
                  </Text>
                </Surface>
              )}
              <Button to={courseExamsPath(course.id)} icon="checkbox-outline" variant="glass">
                {t.courseExams.title(course.title)}
              </Button>
            </>
          ) : null}
        </Columns>
      ) : null}
    </Page>
  );
}
