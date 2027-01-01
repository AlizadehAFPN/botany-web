import { Page } from '@/app/Page';
import { useCatalog } from '@/catalog/store';
import type { Course } from '@/catalog/types';
import { useNow } from '@/db/queries';
import { useGrowth, useTodayReviewStats } from '@/features/flashcards/hooks';
import { CourseEmblem } from '@/features/library/components/CourseCover';
import { courseProgressPath } from '@/features/library/components/CourseMenu';
import { Grade } from '@/features/quiz/components/GradePill';
import { KIND_LOOK } from '@/features/quiz/components/KindPill';
import { useAttempts, useCourseExams, useLastAnswers, useStandings } from '@/features/quiz/hooks';
import { kindOfCourse } from '@/features/quiz/kinds';
import { addMastery, askedIn, gradesOf, masteryOf, ofKind } from '@/features/quiz/standing';
import { useReadCount } from '@/features/reader/hooks';
import { Line } from '@/features/stats/components/Line';
import styles from '@/features/stats/components/progress.module.css';
import { StudyFieldCard } from '@/features/stats/components/StudyFieldCard';
import { useStreak } from '@/features/stats/hooks';
import { t } from '@/i18n/fa';
import { features } from '@/lib/features';
import { faDigits, faPercent } from '@/lib/format';
import { Button, EmptyState, HeroCard, Icon, IconTile, SectionHeader, StatTile, Surface, Text } from '@/ui';

/**
 * Progress looks back: the study field of the last weeks with the streak and today's numbers
 * beside it, then every course with the same lines (read, cards, questions, grades), and the two
 * kinds of exam each with numbers of its own. A course opens its own page of progress.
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
      <SectionHeader title={t.progress.courses} />
      <div className={styles.cards}>
        {catalog.courses.map((course) => (
          <CourseCard key={course.id} course={course} />
        ))}
      </div>
      {features.exams ? <ByKind /> : null}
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

/** One course, with a line for each side of it; a side the course does not have has no line. */
function CourseCard({ course }: { course: Course }) {
  const catalog = useCatalog();
  const { read, total } = useReadCount(course.chapterIds);
  const growth = useGrowth(course.chapterIds);
  const mastery = masteryOf(askedIn(catalog, course.chapterIds), useStandings());
  const average = useCourseExams(course.id)?.grades.average ?? null;
  return (
    <Surface to={courseProgressPath(course.id)} className={styles.lines}>
      <div className={styles.courseHead}>
        <CourseEmblem course={course} size={48} />
        <Text as="h3" weight="bold" bidi lines={2} className="grow">
          {course.title}
        </Text>
        <Icon name="chevron-forward" size={18} />
      </div>
      {total > 0 ? <Line label={t.progress.reading} value={t.progress.read(read, total)} ratio={read / total} color="var(--primary)" /> : null}
      {growth && growth.total > 0 ? <Line label={t.progress.cards} value={t.progress.learned(growth.grown, growth.total)} ratio={growth.grown / growth.total} color="var(--accent-bright)" /> : null}
      {features.exams && mastery.total > 0 ? (
        <>
          <Line label={t.progress.questions[kindOfCourse(course.id)]} value={t.progress.known(mastery.known, mastery.total)} ratio={mastery.known / mastery.total} color="var(--success)" />
          <div className={styles.gradeLine}>
            <Text variant="label" weight="semibold">
              {t.progress.grades}
            </Text>
            {average !== null ? (
              <Grade score={average} variant="title" />
            ) : (
              <Text variant="caption" color="muted">
                {t.progress.noGrade}
              </Text>
            )}
          </div>
        </>
      ) : null}
    </Surface>
  );
}

/** «تستی» and «تشریحی», each with its own average and its own count of questions; only the kinds the courses here have. */
function ByKind() {
  const catalog = useCatalog();
  const attempts = useAttempts().data;
  const last = useLastAnswers().data;
  if (!attempts || !last) return null;
  const kinds = (['written', 'test'] as const).flatMap((kind) => {
    const courses = catalog.courses.filter((course) => kindOfCourse(course.id) === kind);
    const mastery = addMastery(courses.map((course) => masteryOf(askedIn(catalog, course.chapterIds), last)));
    return mastery.total > 0 ? [{ kind, mastery, grades: gradesOf(ofKind(attempts, kind)) }] : [];
  });
  if (kinds.length === 0) return null;
  return (
    <>
      <SectionHeader title={kinds.length > 1 ? t.progress.byKind : t.progress.byOneKind} />
      <div className={styles.cards}>
        {kinds.map(({ kind, mastery, grades }) => {
          const answered = mastery.known + mastery.weak;
          return (
            <Surface key={kind} className={styles.kind}>
              <IconTile {...KIND_LOOK[kind]} size={50} />
              <div className="grow">
                <Text as="h3" weight="bold">
                  {t.kinds.name[kind]}
                </Text>
                <Text as="p" variant="caption" color="muted">
                  {answered > 0 ? `${t.progress.answered(answered)}${t.common.sep}${t.progress.full(mastery.known)}` : t.progress.noKind[kind]}
                </Text>
                <Text as="p" variant="caption" color="muted">
                  {grades.count > 0 ? `${t.progress.average} ${t.grades.averageNote(grades.recent.length)}` : t.progress.noGrade}
                </Text>
              </div>
              {grades.average !== null ? <Grade score={grades.average} /> : null}
            </Surface>
          );
        })}
      </div>
    </>
  );
}
