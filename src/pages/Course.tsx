import { useParams } from 'react-router';

import { Columns, Page } from '@/app/Page';
import { encodeScope } from '@/catalog/scope';
import { useCatalog } from '@/catalog/store';
import type { Course } from '@/catalog/types';
import { useNow } from '@/db/queries';
import { useAskFocus } from '@/features/ask/focus';
import { useExamStarts } from '@/features/flashcards/hooks';
import { Bookshelf } from '@/features/library/components/Bookshelf';
import { GrowthCard } from '@/features/library/components/GrowthCard';
import { StudyActions } from '@/features/library/components/Study';
import styles from '@/features/library/components/library.module.css';
import { courseArt } from '@/features/library/courseArt';
import { shelfOf } from '@/features/library/shelf';
import { t } from '@/i18n/fa';
import { calendarDaysBetween } from '@/lib/format';
import { GoldTag, SectionHeader, Surface, Text } from '@/ui';
import { RichContent } from '@/ui/rich/RichContent';
import { useDark } from '@/ui/theme/mode';

import { NotFoundPage } from './NotFound';

/**
 * A course is a shelf: the volumes it is studied from stand on it (the professor's notes, the
 * books, the glossary; a course that is not split into books is one volume). Under the shelf, what
 * covers the whole course: every volume's cards together.
 */
export function CoursePage() {
  const catalog = useCatalog();
  const { courseId = '' } = useParams();
  const course = catalog.course(courseId);
  const now = useNow();
  const dark = useDark();
  useAskFocus(course ? { kind: 'course', courseId: course.id } : null);
  if (!course) return <NotFoundPage />;

  const volumes = shelfOf(catalog, course.id);
  const art = courseArt(course);
  // With one volume, the volume is the course: its own page has these same actions.
  const together =
    volumes.length > 1 ? (
      <section className={styles.section}>
        <SectionHeader title={t.shelf.together} />
        <StudyActions chapterIds={course.chapterIds} scope={encodeScope({ type: 'course', id: course.id })} now={now} examLabel={t.library.examCourse} />
      </section>
    ) : null;
  const about =
    course.description.length > 0 ? (
      <section className={styles.section}>
        <SectionHeader title={t.library.about} />
        <Surface>
          <RichContent blocks={course.description} compact />
        </Surface>
      </section>
    ) : null;
  return (
    <Page title={course.title} heading={course.title} crumbs={[{ label: t.library.title, to: '/library' }]}>
      <CourseMeta course={course} volumes={volumes.length} now={now} />
      <Bookshelf course={course} volumes={volumes} now={now} />
      <Columns
        lead={
          <>
            {together}
            {about}
          </>
        }>
        <GrowthCard chapterIds={course.chapterIds} now={now} tint={dark ? art.onDark : art.onLight} className={styles.level} />
      </Columns>
    </Page>
  );
}

/** Under the course's name: what stands on its shelf, and how far off its exam is. */
function CourseMeta({ course, volumes, now }: { course: Course; volumes: number; now: number }) {
  const catalog = useCatalog();
  const examStart = useExamStarts().get(course.id);
  const daysLeft = examStart !== undefined ? calendarDaysBetween(now, examStart) : null;
  const cards = catalog.cardsIn(course.chapterIds).length;
  const meta = [volumes > 1 ? t.shelf.sources(volumes) : null, t.common.chapters(course.chapterIds.length), cards > 0 ? t.common.cards(cards) : null].filter(Boolean).join(t.common.sep);
  return (
    <div className="col" style={{ gap: 4, marginTop: -18 }}>
      {course.subtitle ? (
        <Text as="p" color="muted" bidi>
          {course.subtitle}
        </Text>
      ) : null}
      <div className="row wrap" style={{ gap: 12 }}>
        <Text variant="label" weight="medium" color="muted">
          {meta}
        </Text>
        {daysLeft !== null && daysLeft >= 0 ? (
          <GoldTag icon="hourglass-outline" to="/exam-dates">
            {t.today.examIn(daysLeft)}
          </GoldTag>
        ) : null}
      </div>
    </div>
  );
}
