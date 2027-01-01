import { useCatalog } from '@/catalog/store';
import type { Course } from '@/catalog/types';
import { useCardCounts, useExamStarts } from '@/features/flashcards/hooks';
import { askedIn } from '@/features/quiz/standing';
import { useReadCount } from '@/features/reader/hooks';
import { t } from '@/i18n/fa';
import { calendarDaysBetween } from '@/lib/format';
import { GoldTag, HeroChip, Icon, ProgressBar, Surface, Text } from '@/ui';
import { useDark } from '@/ui/theme/mode';

import { coverSize } from '../bookArt';
import { courseArt } from '../courseArt';
import { shelfOf } from '../shelf';
import { BookCover } from './BookCover';
import { CourseCover } from './CourseCover';
import styles from './library.module.css';

/** Volumes shown on a course's cover, and how wide an ordinary one stands there. */
const MAX_COVERS = 4;
const COVER_UNIT = 54;

/** A course in the library: its cover with its volumes on a shelf along the foot of it, how much of it is read, and what waits for review. */
export function CourseCard({ course, now }: { course: Course; now: number }) {
  const catalog = useCatalog();
  const counts = useCardCounts(course.chapterIds, now);
  const { read, total } = useReadCount(course.chapterIds);
  const dark = useDark();
  const due = counts?.due ?? 0;
  const art = courseArt(course);
  const volumes = shelfOf(catalog, course.id);
  const questions = askedIn(catalog, course.chapterIds).length;
  const examStart = useExamStarts().get(course.id);
  const examIn = examStart !== undefined ? calendarDaysBetween(now, examStart) : -1;
  const meta = [
    volumes.length > 1 ? t.shelf.sources(volumes.length) : null,
    counts && counts.total > 0 ? t.common.cards(counts.total) : null,
    questions > 0 ? t.common.questions(questions) : null,
  ].filter(Boolean);

  return (
    <Surface to={`/course/${course.id}`} padding={0} className={styles.course} aria-label={course.title}>
      <CourseCover course={course} watermark={0} className={styles.courseCover}>
        <div className={styles.courseTop}>
          <HeroChip glyph={course.kind === 'book' ? 'book-open-page-variant' : 'school'}>{t.courseKind[course.kind]}</HeroChip>
          {due > 0 ? <GoldTag icon="time">{t.library.due(due)}</GoldTag> : null}
        </div>
        <div className={styles.courseMain}>
          <div className={styles.courseTitles}>
            <Text as="h2" variant="headline" weight="extrabold" color="onHero" lines={3} bidi>
              {course.title}
            </Text>
            {course.subtitle ? (
              <Text as="p" variant="label" color="onHeroMuted" lines={2} bidi>
                {course.subtitle}
              </Text>
            ) : null}
          </div>
          <div className={styles.covers} aria-hidden>
            {volumes.slice(0, MAX_COVERS).map((volume) => (
              <div key={volume.id} style={{ width: coverSize(volume.kind, COVER_UNIT).width }}>
                <BookCover book={volume} glyph={art.glyph} mini />
              </div>
            ))}
          </div>
        </div>
        <div className={styles.courseBoard} />
      </CourseCover>
      <div className={styles.courseBody}>
        <div className={styles.line}>
          <ProgressBar value={total ? read / total : 0} color={dark ? art.onDark : art.onLight} height={7} />
          <Text variant="caption" weight="bold" color="muted" style={{ flex: 'none' }}>
            {t.progress.read(read, total)}
          </Text>
        </div>
        {examIn >= 0 ? (
          <Text variant="caption" weight="semibold" color="accent" className={styles.examIn}>
            <Icon name="hourglass-outline" size={14} />
            {t.today.examIn(examIn)}
          </Text>
        ) : null}
        <div className={styles.line}>
          <Text variant="caption" color="muted" lines={1} className="grow">
            {meta.join(t.common.sep)}
          </Text>
          <Icon name="chevron-forward" size={16} className={styles.chevron} />
        </div>
      </div>
    </Surface>
  );
}
