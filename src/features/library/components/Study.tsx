/** What can be done in an opened volume: review its cards, and read on. */
import { useState } from 'react';

import { encodeScope } from '@/catalog/scope';
import { useCatalog } from '@/catalog/store';
import type { Chapter } from '@/catalog/types';
import { chapterLabel } from '@/catalog/labels';
import { useCardsAwaitingRead, useScopeWaiting } from '@/features/flashcards/hooks';
import type { NextReadingKind } from '@/features/reader/next';
import { readingMinutes } from '@/features/reader/readingTime';
import { t } from '@/i18n/fa';
import { Button, Icon, IconTile, SegmentedControl, Surface, Text } from '@/ui';

import { hasHelperCards, volumeScope, type Volume } from '../shelf';
import styles from './library.module.css';

export const reviewPath = (scope: string, mode: 'due' | 'all') => `/review?scope=${encodeURIComponent(scope)}&mode=${mode}`;

type Flavour = 'full' | 'core';

/**
 * A volume's own review: what waits in it today, and a free review of any of it. The professor's
 * notes carry helper cards from the books, so there the review has two flavours: everything
 * («جامع»), or the notes alone. A volume without cards shows nothing.
 */
export function BookStudy({ volume, now }: { volume: Volume; now: number }) {
  const catalog = useCatalog();
  const twoWays = hasHelperCards(catalog, volume);
  const [flavour, setFlavour] = useState<Flavour>('full');
  const scope = encodeScope(volumeScope(volume, twoWays && flavour === 'core'));
  const waiting = useScopeWaiting(scope, now);
  const awaiting = useCardsAwaitingRead(volume.chapterIds);
  if (!waiting || waiting.total === 0) return null;
  const count = waiting.due + waiting.fresh;
  const breakdown = [waiting.due > 0 ? t.today.waitingDue(waiting.due) : null, waiting.fresh > 0 ? t.today.newAvailable(waiting.fresh) : null].filter(Boolean).join(t.common.sep);
  return (
    <Surface className={styles.study}>
      {twoWays ? (
        <div className="col" style={{ gap: 8 }}>
          <SegmentedControl
            label={t.courseMenu.review}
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
      {/* With nothing waiting, the chapter to read (the card above) is the next step: no big button competes with it. */}
      {count > 0 ? (
        <Button to={reviewPath(scope, 'due')} icon="play" size="lg" full>
          {t.book.review(count)}
        </Button>
      ) : null}
      <Button to={reviewPath(scope, 'all')} icon="shuffle" variant="tonal" full>
        {t.library.practiceCourse}
      </Button>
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
