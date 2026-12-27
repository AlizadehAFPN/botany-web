import { Link } from 'react-router';

import { Columns, Page } from '@/app/Page';
import { useCatalog } from '@/catalog/store';
import type { Course } from '@/catalog/types';
import { useNow } from '@/db/queries';
import { GrowthBar, RecallStats } from '@/features/flashcards/components/Growth';
import { useGrowth, useRecall, useTodayReviewStats } from '@/features/flashcards/hooks';
import { courseArt } from '@/features/library/courseArt';
import { CourseEmblem } from '@/features/library/components/CourseCover';
import { outOf20 } from '@/features/quiz/grading';
import { useAttempts } from '@/features/quiz/hooks';
import { useReadCount } from '@/features/reader/hooks';
import styles from '@/features/stats/components/progress.module.css';
import { StudyFieldCard } from '@/features/stats/components/StudyFieldCard';
import { useExamAverage, useStreak } from '@/features/stats/hooks';
import { t } from '@/i18n/fa';
import { features } from '@/lib/features';
import { faDate, faDigits, faNumber, faPercent } from '@/lib/format';
import { Button, Divider, EmptyState, HeroCard, Icon, IconTile, ProgressBar, SectionHeader, StatTile, SunDial, Surface, Text } from '@/ui';
import { useDark } from '@/ui/theme/mode';

/** The most exams whose grades stand side by side. */
const GRADES = 8;

/**
 * Progress looks back: the study field of the last weeks with the streak and today's numbers
 * beside it, how far the cards have grown, how far each course has been read, and how the exams went.
 */
export function ProgressPage() {
  const catalog = useCatalog();
  const now = useNow();
  if (catalog.totals.chapters === 0) {
    return (
      <Page title={t.progress.title}>
        <EmptyState glyph="sprout" title={t.today.noContent} message={t.today.noContentMessage} action={<Button to="/courses">{t.today.chooseCourses}</Button>} />
      </Page>
    );
  }
  return (
    <Page title={t.progress.title}>
      <div className={styles.top}>
        <StudyFieldCard now={now} />
        <Figures now={now} />
      </div>
      <Columns weights={[1, 1.12]} lead={<Cards now={now} />}>
        <SectionHeader title={t.progress.courses} />
        <Surface padding={0} className={styles.courses}>
          {catalog.courses.map((course) => (
            <CourseRow key={course.id} course={course} />
          ))}
        </Surface>
        {features.exams ? <Exams /> : null}
      </Columns>
    </Page>
  );
}

/** The streak, and what was done today. */
function Figures({ now }: { now: number }) {
  const streak = useStreak(now) ?? 0;
  const today = useTodayReviewStats(now);
  const reviews = today.data?.reviews ?? 0;
  return (
    <div className={styles.side}>
      <HeroCard pattern="rings" seed={2} className={styles.streak}>
        <span className={styles.flame} style={{ color: streak > 0 ? 'var(--accent-bright)' : 'var(--on-hero-muted)' }}>
          <Icon name={streak > 0 ? 'flame' : 'flame-outline'} size={54} />
        </span>
        <div className={styles.streakText}>
          <Text weight="extrabold" color="onHero" className={styles.streakDays}>
            {faDigits(streak)}
          </Text>
          <Text weight="semibold" color="onHeroMuted">
            {t.progress.streak}
          </Text>
        </div>
      </HeroCard>
      <StatTile glyph="cards" label={t.progress.reviewedToday} value={faDigits(reviews)} tone="primary" />
      <StatTile glyph="bullseye-arrow" label={t.progress.accuracy} value={reviews > 0 ? faPercent((today.data?.remembered ?? 0) / reviews) : '—'} tone="info" />
    </div>
  );
}

/** Every card in the library: how far they have grown and how much would be remembered now. */
function Cards({ now }: { now: number }) {
  const catalog = useCatalog();
  const chapterIds = catalog.allChapterIds();
  const growth = useGrowth(chapterIds);
  const recall = useRecall(chapterIds, now);
  if (!growth || growth.total === 0) return null;
  return (
    <>
      <SectionHeader
        title={t.progress.cards}
        action={
          <Text variant="label" weight="semibold" color="muted" style={{ paddingTop: 3 }}>
            {t.common.cards(growth.total)}
          </Text>
        }
      />
      <Surface className="col" style={{ display: 'flex', gap: 20 }}>
        <GrowthBar counts={growth} />
        {recall && recall.seenAverage !== null ? (
          <>
            <Divider />
            <RecallStats estimate={recall} />
          </>
        ) : null}
      </Surface>
    </>
  );
}

/** One course: how much of it has been read, and how many of its cards are learned. */
function CourseRow({ course }: { course: Course }) {
  const growth = useGrowth(course.chapterIds);
  const { read, total } = useReadCount(course.chapterIds);
  const art = courseArt(course);
  const dark = useDark();
  return (
    <Link to={`/course/${course.id}`} className={styles.course}>
      <CourseEmblem course={course} size={54} />
      <span className={styles.courseText}>
        <Text weight="bold" lines={1} bidi>
          {course.title}
        </Text>
        <ProgressBar value={total ? read / total : 0} color={dark ? art.onDark : art.onLight} height={7} />
        <span className={styles.courseLines}>
          <Text variant="caption" color="muted">
            {t.progress.chaptersRead(read, total)}
          </Text>
          {growth && growth.total > 0 ? (
            <Text variant="caption" color="muted">
              {t.progress.cardsLearned(growth.grown, growth.total)}
            </Text>
          ) : null}
        </span>
      </span>
      <Icon name="chevron-forward" size={18} />
    </Link>
  );
}

/** How the last exams went: their average out of 20, and each one's grade, the newest at the end. */
function Exams() {
  const attempts = useAttempts();
  const average = useExamAverage();
  const finished = attempts.data?.filter((a) => a.finishedAt !== null && a.score !== null) ?? [];
  const last = [...finished].sort((a, b) => (b.finishedAt ?? 0) - (a.finishedAt ?? 0)).slice(0, GRADES);
  return (
    <>
      <SectionHeader
        title={t.progress.exams}
        action={
          <Button to="/exams" variant="glass" size="sm" icon="chevron-forward" iconAfter>
            {t.progress.allExams}
          </Button>
        }
      />
      <Surface className={styles.exams}>
        <div className={styles.average}>
          {average.data != null ? (
            <SunDial value={average.data} size={96} rays={36} weight={3} label={t.exam.outOf20(outOf20(average.data))}>
              <Text variant="title" weight="extrabold">
                {faNumber(outOf20(average.data), 1)}
              </Text>
            </SunDial>
          ) : (
            <IconTile icon="ribbon" tone="accent" size={50} />
          )}
          <div className="col">
            <Text weight="semibold">{t.progress.examAverage}</Text>
            <Text variant="caption" color="muted">
              {finished.length > 0 ? t.progress.examCount(finished.length) : t.progress.noExams}
            </Text>
          </div>
        </div>
        {last.length > 1 ? (
          <div className={styles.grades}>
            {last.map((attempt, i) => {
              const mark = outOf20(attempt.score ?? 0);
              const about = `${attempt.title}${t.common.sep}${faDate(attempt.finishedAt ?? 0)}`;
              return (
                <Link key={attempt.id} to={`/exam/${attempt.id}/result`} className={styles.grade} title={about} aria-label={`${about}${t.common.sep}${t.exam.outOf20(mark)}`}>
                  {faNumber(mark, 2)}
                  <span className={styles.track}>
                    <i style={{ height: `${Math.max(4, (attempt.score ?? 0) * 100)}%`, animationDelay: `${i * 50}ms` }} />
                  </span>
                </Link>
              );
            })}
          </div>
        ) : null}
      </Surface>
    </>
  );
}
