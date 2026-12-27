import { Page } from '@/app/Page';
import { useCatalog } from '@/catalog/store';
import { useNow } from '@/db/queries';
import { CourseCard } from '@/features/library/components/CourseCard';
import styles from '@/features/library/components/library.module.css';
import { openSearch } from '@/features/search/components/SearchPalette';
import { t } from '@/i18n/fa';
import { Button, cx, EmptyState } from '@/ui';

/** With more courses than this, their cards are smaller. */
const LARGE_CARDS = 4;

/** Every course on this device, each with its volumes on a board along the foot of its cover. */
export function LibraryPage() {
  const catalog = useCatalog();
  const now = useNow();
  const { courses, chapters, cards } = catalog.totals;
  return (
    <Page
      title={t.library.title}
      overline={courses > 0 ? t.library.overview(courses, chapters, cards) : undefined}
      actions={
        <>
          <Button variant="glass" icon="search" onClick={openSearch}>
            {t.common.search}
          </Button>
          <Button variant="glass" icon="add" to="/courses" title={t.library.manageCoursesHint}>
            {t.courses.title}
          </Button>
        </>
      }>
      {courses === 0 ? (
        <EmptyState
          glyph="bookshelf"
          title={t.today.noContent}
          message={t.today.noContentMessage}
          action={
            <Button to="/courses" icon="add">
              {t.today.chooseCourses}
            </Button>
          }
        />
      ) : (
        <div className={cx(styles.courses, courses > LARGE_CARDS && styles.tiles)}>
          {catalog.courses.map((course) => (
            <CourseCard key={course.id} course={course} now={now} />
          ))}
        </div>
      )}
    </Page>
  );
}
