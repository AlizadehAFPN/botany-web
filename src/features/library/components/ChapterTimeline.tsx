import type { CSSProperties } from 'react';
import { Link } from 'react-router';

import { chapterLabel } from '@/catalog/labels';
import { useCatalog } from '@/catalog/store';
import type { Chapter } from '@/catalog/types';
import { useCardCounts } from '@/features/flashcards/hooks';
import { askedIn } from '@/features/quiz/standing';
import { useChapterProgress } from '@/features/reader/hooks';
import { readingMinutes } from '@/features/reader/readingTime';
import { t } from '@/i18n/fa';
import { cx, Icon, Pill, Surface, Text } from '@/ui';

import styles from './library.module.css';

export interface ChapterTimelineProps {
  chapters: readonly Chapter[];
  now: number;
  /** The course's color, as ink for this theme. */
  tint: string;
  /** The chapter to read next: marked on the stem. */
  nextId?: string;
}

/** The chapters of a volume (or a part of a course) along a stem: each one's node fills in once it has been read, like a plant growing leaf by leaf. */
export function ChapterTimeline({ chapters, now, tint, nextId }: ChapterTimelineProps) {
  const progress = useChapterProgress();
  const isRead = (chapter: Chapter | undefined) => !!chapter && progress.data?.get(chapter.id)?.completedAt != null;
  const stem = (a: Chapter, b: Chapter | undefined) => (!b ? 'transparent' : isRead(a) && isRead(b) ? `color-mix(in srgb, ${tint} 55%, transparent)` : 'var(--border)');
  return (
    <Surface padding={0} className={styles.stemList} style={{ '--tint': tint } as CSSProperties}>
      {chapters.map((chapter, i) => (
        <ChapterRow
          key={chapter.id}
          chapter={chapter}
          now={now}
          read={isRead(chapter)}
          next={chapter.id === nextId}
          // The stem between two read chapters is filled in.
          stem={{ '--above': stem(chapter, chapters[i - 1]), '--below': stem(chapter, chapters[i + 1]) } as CSSProperties}
        />
      ))}
    </Surface>
  );
}

function ChapterRow({ chapter, now, read, next, stem }: { chapter: Chapter; now: number; read: boolean; next: boolean; stem: CSSProperties }) {
  const due = useCardCounts([chapter.id], now)?.due ?? 0;
  const minutes = readingMinutes(chapter.summary);
  const questions = askedIn(useCatalog(), [chapter.id]).length;
  const meta = [
    minutes > 0 ? t.common.minutes(minutes) : null,
    chapter.cardIds.length ? t.common.cards(chapter.cardIds.length) : null,
    questions > 0 ? t.common.questions(questions) : null,
  ]
    .filter(Boolean)
    .join(t.common.sep);
  return (
    <Link to={`/chapter/${chapter.id}`} className={styles.chapter}>
      <span className={styles.stem} style={stem}>
        <span className={cx(styles.node, read ? styles.read : next && styles.next)}>{read ? <Icon name="checkmark" size={16} /> : null}</span>
      </span>
      <div className={styles.chapterText}>
        <div>
          <Text variant="caption" weight="semibold" style={{ color: next || read ? 'var(--tint)' : 'var(--text-faint)' }}>
            {chapterLabel(chapter)}
          </Text>
          {read ? <span className="sr-only">{t.chapter.markedRead}</span> : null}
          {next ? (
            <Pill tone="accent" size="sm">
              {t.library.nextUp}
            </Pill>
          ) : null}
        </div>
        <Text as="p" weight="semibold" bidi>
          {chapter.title}
        </Text>
        <div>
          {meta ? (
            <Text variant="caption" color="muted">
              {meta}
            </Text>
          ) : null}
          {due > 0 ? (
            <Pill tone="warning" icon="time" size="sm">
              {t.library.due(due)}
            </Pill>
          ) : null}
        </div>
      </div>
      <Icon name="chevron-forward" size={17} className={styles.chevron} />
    </Link>
  );
}
