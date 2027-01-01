/** What can be done with the cards of a course, a part or a volume. */
import { useState } from 'react';

import { encodeScope } from '@/catalog/scope';
import { useCatalog } from '@/catalog/store';
import type { Chapter } from '@/catalog/types';
import { chapterLabel } from '@/catalog/labels';
import { useCardCounts, useCardsAwaitingRead, useNewCardsToday, useScopeWaiting } from '@/features/flashcards/hooks';
import { examPool } from '@/features/quiz/materialize';
import type { NextReadingKind } from '@/features/reader/next';
import { readingMinutes } from '@/features/reader/readingTime';
import { t } from '@/i18n/fa';
import { features } from '@/lib/features';
import { Button, Icon, IconTile, SegmentedControl, Surface, Text } from '@/ui';

import { hasHelperCards, volumeScope, type Volume } from '../shelf';
import styles from './library.module.css';

export const reviewPath = (scope: string, mode: 'due' | 'all') => `/review?scope=${encodeURIComponent(scope)}&mode=${mode}`;
export const newExamPath = (scope: string) => `/exam/new?scope=${encodeURIComponent(scope)}`;

/** Where there are questions but no cards, all there is to do: an exam of them. With neither, nothing. */
function ExamOnly({ chapterIds, scope, label }: { chapterIds: readonly string[]; scope: string; label: string }) {
  const catalog = useCatalog();
  const { questions } = examPool(catalog, { chapterIds: [...chapterIds], sources: { bank: true, cards: false } });
  if (!features.exams || questions.length === 0) return null;
  return (
    <Surface className={styles.study}>
      <Button to={newExamPath(scope)} icon="checkbox" size="lg" full>
        {label}
      </Button>
      <Text as="p" variant="caption" color="muted" center>
        {t.book.examPool(questions.length)}
      </Text>
    </Surface>
  );
}

/** Review what waits today, practise freely, or build an exam; without cards, only the exam. */
export function StudyActions({ chapterIds, scope, now, examLabel }: { chapterIds: readonly string[]; scope: string; now: number; examLabel: string }) {
  const counts = useCardCounts(chapterIds, now);
  const fresh = useNewCardsToday(chapterIds, now) ?? 0;
  if (!counts) return null;
  if (counts.total === 0) return <ExamOnly chapterIds={chapterIds} scope={scope} label={examLabel} />;
  const waiting = counts.due + fresh;
  return (
    <Surface className={styles.study}>
      <Button to={reviewPath(scope, 'due')} icon="play" size="lg" full>
        {waiting > 0 ? t.library.reviewCount(waiting) : t.library.reviewCourse}
      </Button>
      <div className={styles.actions}>
        <Button to={reviewPath(scope, 'all')} icon="shuffle" variant="tonal">
          {t.library.practiceCourse}
        </Button>
        {features.exams ? (
          <Button to={newExamPath(scope)} icon="checkbox-outline" variant="outline">
            {examLabel}
          </Button>
        ) : null}
      </div>
    </Surface>
  );
}

type Flavour = 'full' | 'core';

/**
 * A volume's own learning and review. The professor's notes carry helper cards from the books, so
 * there the review has two flavours: everything («جامع»), or the notes alone. A volume with
 * questions but no cards has only its exam.
 */
export function BookStudy({ volume, now }: { volume: Volume; now: number }) {
  const catalog = useCatalog();
  const twoWays = hasHelperCards(catalog, volume);
  const [flavour, setFlavour] = useState<Flavour>('full');
  const scope = encodeScope(volumeScope(volume, twoWays && flavour === 'core'));
  const waiting = useScopeWaiting(scope, now);
  const awaiting = useCardsAwaitingRead(volume.chapterIds);
  if (!waiting) return null;
  // An exam is built from chapters: it covers the volume whichever flavour is picked.
  const examScope = encodeScope(volumeScope(volume));
  if (waiting.total === 0) return <ExamOnly chapterIds={volume.chapterIds} scope={examScope} label={t.book.exam} />;
  const count = waiting.due + waiting.fresh;
  const breakdown = [waiting.due > 0 ? t.today.waitingDue(waiting.due) : null, waiting.fresh > 0 ? t.today.newAvailable(waiting.fresh) : null].filter(Boolean).join(t.common.sep);
  return (
    <Surface className={styles.study}>
      {twoWays ? (
        <div className="col" style={{ gap: 8 }}>
          <SegmentedControl
            label={t.library.reviewCourse}
            options={[
              { value: 'full', label: t.book.flavours.full },
              { value: 'core', label: t.book.flavours.core },
            ]}
            value={flavour}
            onChange={setFlavour}
          />
          <Text as="p" variant="caption" color="muted">
            {t.book.flavourHint[flavour]}
          </Text>
        </div>
      ) : null}
      {/* With nothing waiting, the chapter to read (the card below) is the next step: no big button competes with it. */}
      {count > 0 ? (
        <Button to={reviewPath(scope, 'due')} icon="play" size="lg" full>
          {t.book.review(count)}
        </Button>
      ) : null}
      <div className={styles.actions}>
        <Button to={reviewPath(scope, 'all')} icon="shuffle" variant="tonal">
          {t.library.practiceCourse}
        </Button>
        {features.exams ? (
          <Button to={newExamPath(examScope)} icon="checkbox-outline" variant="outline">
            {t.book.exam}
          </Button>
        ) : null}
      </div>
      <Text as="p" variant="caption" color="muted" center>
        {count > 0 ? breakdown : awaiting ? t.book.afterReading(waiting.total) : t.book.upToDate}
      </Text>
    </Surface>
  );
}

/** The chapter to read next in an opened volume, one click away. */
export function VolumeReadingCard({ chapter, kind }: { chapter: Chapter; kind: NextReadingKind }) {
  const minutes = readingMinutes(chapter.summary);
  return (
    <Surface to={`/chapter/${chapter.id}`} className={styles.reading} aria-label={`${t.today.reading[kind]}: ${chapter.title}`}>
      <IconTile glyph="book-open-page-variant" size={52} />
      <div className="grow">
        <Text as="p" variant="caption" weight="bold" color="primary">
          {t.today.reading[kind]}
        </Text>
        <Text as="p" weight="bold" lines={2} bidi>
          {chapter.title}
        </Text>
        <Text as="p" variant="caption" color="muted" lines={1}>
          {[chapterLabel(chapter), minutes > 0 ? t.chapter.readingTime(minutes) : null].filter(Boolean).join(t.common.sep)}
        </Text>
      </div>
      <span className={styles.go}>
        <Icon name="arrow-forward" size={20} />
      </span>
    </Surface>
  );
}
