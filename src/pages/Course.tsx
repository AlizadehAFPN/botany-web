import { useParams } from 'react-router';

import { Page } from '@/app/Page';
import { useCatalog } from '@/catalog/store';
import type { Course } from '@/catalog/types';
import { useNow } from '@/db/queries';
import { useAskFocus } from '@/features/ask/focus';
import { Bookshelf } from '@/features/library/components/Bookshelf';
import { ExamCountdown } from '@/features/library/components/CourseHeading';
import { CourseMenu } from '@/features/library/components/CourseMenu';
import styles from '@/features/library/components/library.module.css';
import { shelfOf } from '@/features/library/shelf';
import { t } from '@/i18n/fa';
import { SectionHeader, Surface, Text } from '@/ui';
import { RichContent } from '@/ui/rich/RichContent';

import { NotFoundPage } from './NotFound';

/**
 * A course is a shelf: the volumes it is studied from stand on it (the professor's notes, the
 * books, the glossary; a course that is not split into books is one volume). Under the shelf, what
 * can be done in the course as a whole: the same few ways on every course's page (CourseMenu).
 */
export function CoursePage() {
  const catalog = useCatalog();
  const { courseId = '' } = useParams();
  const course = catalog.course(courseId);
  const now = useNow();
  useAskFocus(course ? { kind: 'course', courseId: course.id } : null);
  if (!course) return <NotFoundPage />;

  const volumes = shelfOf(catalog, course.id);
  return (
    <Page title={course.title} heading={course.title} crumbs={[{ label: t.library.title, to: '/library' }]}>
      <CourseMeta course={course} volumes={volumes.length} now={now} />
      <Bookshelf course={course} volumes={volumes} now={now} />
      <section className={styles.section}>
        <SectionHeader title={t.courseMenu.title} />
        <CourseMenu course={course} now={now} />
      </section>
      {course.description.length > 0 ? (
        <section className={styles.section}>
          <SectionHeader title={t.library.about} />
          <Surface>
            <RichContent blocks={course.description} compact />
          </Surface>
        </section>
      ) : null}
    </Page>
  );
}

/** Under the course's name: what stands on its shelf, and how far off its exam is. */
function CourseMeta({ course, volumes, now }: { course: Course; volumes: number; now: number }) {
  const catalog = useCatalog();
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
        <ExamCountdown courseId={course.id} now={now} />
      </div>
    </div>
  );
}
