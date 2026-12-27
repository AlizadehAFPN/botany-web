import { Link } from 'react-router';

import { useCatalog } from '@/catalog/store';
import type { Course } from '@/catalog/types';
import { useCardCounts, useExamStarts, useGrowth, useNewCardsToday } from '@/features/flashcards/hooks';
import { coverSize } from '@/features/library/bookArt';
import { BookCover } from '@/features/library/components/BookCover';
import { courseGlyph } from '@/features/library/courseArt';
import { shelfOf } from '@/features/library/shelf';
import { useReadCount } from '@/features/reader/hooks';
import { t } from '@/i18n/fa';
import { calendarDaysBetween, faDigits, faPercent } from '@/lib/format';
import { Icon, ProgressBar, SectionHeader, Surface, Text } from '@/ui';

import { byExam } from '../plan';
import styles from './today.module.css';

/** Covers shown on a course's little shelf, and how wide an ordinary one stands. */
const MAX_COVERS = 3;
const COVER_UNIT = 33;

/** «قفسهٔ من»: every course as a small shelf of its volumes, the one whose exam comes first on top. */
export function MyShelves({ now }: { now: number }) {
  const catalog = useCatalog();
  const examStarts = useExamStarts();
  return (
    <>
      <SectionHeader title={t.today.shelves} />
      <Surface padding={0} className={styles.shelves}>
        {byExam(catalog.courses, examStarts, now).map((course) => (
          <CourseShelf key={course.id} course={course} examStart={examStarts.get(course.id)} now={now} />
        ))}
      </Surface>
    </>
  );
}

function CourseShelf({ course, examStart, now }: { course: Course; examStart: number | undefined; now: number }) {
  const catalog = useCatalog();
  const counts = useCardCounts(course.chapterIds, now);
  const fresh = useNewCardsToday(course.chapterIds, now) ?? 0;
  const growth = useGrowth(course.chapterIds);
  const { read, total } = useReadCount(course.chapterIds);
  const waiting = (counts?.due ?? 0) + fresh;
  const daysLeft = examStart !== undefined ? calendarDaysBetween(now, examStart) : null;
  const ahead = daysLeft !== null && daysLeft >= 0;
  const glyph = courseGlyph(course);
  const facts = [total > 0 ? t.shelf.read(read, total) : null, growth && growth.total > 0 ? t.today.learned(faPercent(growth.grown / growth.total)) : null].filter(Boolean).join(t.common.sep);
  return (
    <Link to={`/course/${course.id}`} className={styles.shelf}>
      <span className={styles.miniShelf} aria-hidden>
        <span className={styles.miniCovers}>
          {shelfOf(catalog, course.id)
            .slice(0, MAX_COVERS)
            .map((volume) => (
              <span key={volume.id} style={{ width: coverSize(volume.kind, COVER_UNIT).width }}>
                <BookCover book={volume} glyph={glyph} mini />
              </span>
            ))}
        </span>
        <span className={styles.miniBoard} style={{ display: 'block' }} />
      </span>
      <span className={styles.shelfText}>
        <Text weight="bold" lines={1} bidi>
          {course.title}
        </Text>
        <Text variant="caption" weight={ahead ? 'semibold' : 'regular'} color={ahead ? 'accent' : 'muted'}>
          {ahead ? t.today.examIn(daysLeft) : t.today.noExamDate}
        </Text>
        <span style={{ margin: '6px 0 3px' }}>
          <ProgressBar value={total ? read / total : 0} height={6} />
        </span>
        <Text variant="caption" color="muted" lines={1}>
          {facts}
        </Text>
      </span>
      {waiting > 0 ? (
        <span className={styles.tag} title={t.shelf.waiting(waiting)}>
          <b>{faDigits(waiting)}</b>
          {t.library.stats.cards}
        </span>
      ) : (
        <Icon name="chevron-forward" size={18} className={styles.chevron} />
      )}
    </Link>
  );
}
