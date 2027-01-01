import { useParams } from 'react-router';

import { Page } from '@/app/Page';
import { encodeScope } from '@/catalog/scope';
import { useCatalog } from '@/catalog/store';
import { useNow } from '@/db/queries';
import { useAskFocus } from '@/features/ask/focus';
import { coverSize } from '@/features/library/bookArt';
import { StandingBook } from '@/features/library/components/BookCover';
import { ChapterTimeline } from '@/features/library/components/ChapterTimeline';
import { GrowthCard } from '@/features/library/components/GrowthCard';
import { BookStudy, VolumeReadingCard } from '@/features/library/components/Study';
import styles from '@/features/library/components/library.module.css';
import { courseArt } from '@/features/library/courseArt';
import { volumeOf, volumeParts, volumeReading, volumeScope, type Volume } from '@/features/library/shelf';
import { LikelyCard } from '@/features/quiz/components/LikelyCard';
import { MockExamCard } from '@/features/quiz/components/MockExamCard';
import { useChapterProgress, useReadCount } from '@/features/reader/hooks';
import { t } from '@/i18n/fa';
import { features } from '@/lib/features';
import { IconTile, Pill, ProgressBar, SectionHeader, Surface, Text } from '@/ui';
import { usePhone } from '@/ui/media';
import { useDark } from '@/ui/theme/mode';

import { NotFoundPage } from './NotFound';

/** An opened volume: its own study, and its contents chapter by chapter. */
export function BookPage() {
  const catalog = useCatalog();
  const { courseId = '', bookId } = useParams();
  const course = catalog.course(courseId);
  const volume = course ? volumeOf(catalog, courseId, bookId) : undefined;
  const now = useNow();
  const dark = useDark();
  const progress = useChapterProgress();
  useAskFocus(course ? { kind: 'course', courseId: course.id } : null);
  if (!course || !volume) return <NotFoundPage />;

  const art = courseArt(course);
  const tint = dark ? art.onDark : art.onLight;
  const reading = progress.data ? volumeReading(volume, progress.data) : null;
  const next = reading ? catalog.chapter(reading.chapterId) : undefined;
  const parts = volumeParts(catalog, volume);
  return (
    <Page
      title={volume.title}
      crumbs={[
        { label: t.library.title, to: '/library' },
        { label: course.title, to: `/course/${course.id}` },
      ]}>
      <BookHead volume={volume} glyph={art.glyph} courseTitle={course.title} />
      <div className={styles.bookGrid}>
        <div className={styles.bookParts}>
          {parts.map((part, i) => (
            <section key={i} className={styles.section}>
              <SectionHeader title={part.title ?? t.book.contents} subtitle={part.title ? t.common.chapters(part.chapters.length) : undefined} />
              <ChapterTimeline chapters={part.chapters} now={now} tint={tint} nextId={reading?.chapterId} />
            </section>
          ))}
        </div>
        <div className={styles.bookSide}>
          <BookStudy volume={volume} now={now} />
          {reading && next ? <VolumeReadingCard chapter={next} kind={reading.kind} /> : progress.data && volume.kind !== 'glossary' ? <AllRead /> : null}
          {volume.kind === 'jozve' ? <LikelyCard course={course} /> : null}
          {features.exams && volume.kind === 'jozve' ? <MockExamCard chapterIds={volume.chapterIds} scope={encodeScope(volumeScope(volume))} title={volume.title} /> : null}
          <GrowthCard chapterIds={volume.chapterIds} now={now} tint={tint} className={styles.last} />
        </div>
      </div>
    </Page>
  );
}

function BookHead({ volume, glyph, courseTitle }: { volume: Volume; glyph: ReturnType<typeof courseArt>['glyph']; courseTitle: string }) {
  const catalog = useCatalog();
  const phone = usePhone();
  const { read, total } = useReadCount(volume.chapterIds);
  const cards = catalog.cardsIn(volume.chapterIds).length;
  const meta = [volume.author, t.common.chapters(volume.chapterIds.length), cards > 0 ? t.common.cards(cards) : null].filter(Boolean).join(t.common.sep);
  return (
    <header className={styles.bookHead}>
      <StandingBook book={volume} glyph={glyph} width={coverSize(volume.kind, phone ? 104 : 148).width} style={{ viewTransitionName: 'book' }} />
      <div className={styles.bookTitles}>
        <div className={styles.pills}>
          <Pill tone="glass">{t.shelf.kind[volume.kind]}</Pill>
          {volume.kind === 'jozve' ? (
            <Pill tone="glass" icon="star">
              {t.book.mainSource}
            </Pill>
          ) : null}
        </div>
        <Text as="h1" variant="display" weight="extrabold" bidi className="balance">
          {volume.title}
        </Text>
        <Text as="p" color="muted" bidi>
          {volume.subtitle ?? (volume.whole ? undefined : courseTitle)}
        </Text>
        <Text as="p" variant="label" weight="medium" color="muted">
          {meta}
        </Text>
        {total > 0 && volume.kind !== 'glossary' ? (
          <div className={styles.bookMeter}>
            <ProgressBar value={read / total} color="var(--on-scene-accent)" track="var(--scene-track)" height={7} />
            <Text variant="label" weight="bold" style={{ flex: 'none' }}>
              {t.shelf.read(read, total)}
            </Text>
          </div>
        ) : null}
      </div>
    </header>
  );
}

const AllRead = () => (
  <Surface className={styles.reading}>
    <IconTile icon="checkmark-circle" tone="success" size={48} />
    <Text weight="semibold">{t.book.allRead}</Text>
  </Surface>
);
