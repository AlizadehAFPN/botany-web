import { Link, useViewTransitionState } from 'react-router';

import type { Course } from '@/catalog/types';
import { useCardCounts, useNewCardsToday } from '@/features/flashcards/hooks';
import { useReadCount } from '@/features/reader/hooks';
import { t } from '@/i18n/fa';
import { cx, ProgressBar, Text, type GlyphName } from '@/ui';
import { useWidth } from '@/ui/media';

import { coverSize } from '../bookArt';
import { courseGlyph } from '../courseArt';
import type { Volume } from '../shelf';
import { LIFTS, StandingBook } from './BookCover';
import styles from './library.module.css';

/** The widest an ordinary book stands, and the least room a book needs on a board. */
const UNIT_MAX = 176;
const SLOT_MIN = 148;

export const bookPath = (volume: Volume) => `/course/${volume.courseId}/book/${volume.id}`;

/**
 * A course's volumes standing on wooden boards, front out. Under each, how much of it has been
 * read; a gold ribbon hangs from the ones with cards waiting today. Reached for, a book turns
 * and shows its pages; clicked, it is carried to its own page and opens there.
 */
export function Bookshelf({ course, volumes, now }: { course: Course; volumes: readonly Volume[]; now: number }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const glyph = courseGlyph(course);
  const room = Math.max(1, Math.floor((width - 28) / SLOT_MIN));
  // The books are shared out over the boards evenly: three and two rather than four and one.
  const rows = Math.ceil(volumes.length / room);
  const perBoard = Math.ceil(volumes.length / rows);
  const boards = Array.from({ length: rows }, (_, i) => volumes.slice(i * perBoard, (i + 1) * perBoard));
  const unit = Math.min(UNIT_MAX, Math.floor(((width - 28) / perBoard - 18) / 1.04));
  return (
    <div ref={ref} className={styles.shelf}>
      {width > 0
        ? boards.map((board, i) => (
            <div key={i}>
              <div className={styles.back}>
                {board.map((volume) => (
                  <div key={volume.id} className={styles.slot}>
                    <ShelfBook volume={volume} glyph={glyph} unit={unit} now={now} />
                  </div>
                ))}
              </div>
              <div className={styles.board} />
              <div className={styles.labels}>
                {board.map((volume) => (
                  <div key={volume.id} className={styles.slot}>
                    <ShelfLabel volume={volume} />
                  </div>
                ))}
              </div>
            </div>
          ))
        : null}
    </div>
  );
}

function ShelfBook({ volume, glyph, unit, now }: { volume: Volume; glyph: GlyphName; unit: number; now: number }) {
  const counts = useCardCounts(volume.chapterIds, now);
  const fresh = useNewCardsToday(volume.chapterIds, now) ?? 0;
  const waiting = (counts?.due ?? 0) + fresh;
  const to = bookPath(volume);
  const carried = useViewTransitionState(to);
  return (
    <Link to={to} viewTransition className={cx(styles.book, LIFTS)} aria-label={waiting > 0 ? `${volume.title}${t.common.sep}${t.shelf.waiting(waiting)}` : volume.title}>
      <StandingBook book={volume} glyph={glyph} width={coverSize(volume.kind, unit).width} ribbon={waiting} style={carried ? { viewTransitionName: 'book' } : undefined} />
    </Link>
  );
}

/** Under the board, below its book: how much of it has been read. */
function ShelfLabel({ volume }: { volume: Volume }) {
  const { read, total } = useReadCount(volume.chapterIds);
  // The glossary is looked things up in, not read through: it says what it is instead.
  const plain = volume.kind === 'glossary' || total === 0;
  return (
    <div className={styles.label}>
      <Text variant="caption" weight="semibold" color="muted" lines={1}>
        {plain ? t.shelf.kind[volume.kind] : t.shelf.read(read, total)}
      </Text>
      {plain ? null : <ProgressBar value={read / total} color="var(--on-scene-accent)" track="var(--scene-track)" height={5} />}
    </div>
  );
}
