/**
 * A numbered figure to test yourself on: point at a number on the image, or in the row under it, to
 * see its name. Used in lessons for images that have a `.labels.yml` file. Flashcards show the same
 * image as a plain picture, because there the numbers are the question.
 */
import { useState, type MouseEvent } from 'react';

import { useCatalog } from '@/catalog/store';
import type { Block, FigureLabel, FigureLabels } from '@/catalog/types';
import { t } from '@/i18n/fa';
import { labelAt } from '@/lib/figure';
import { faDigits } from '@/lib/format';
import { haptics } from '@/lib/haptics';
import { Button } from '@/ui/components/Button';
import { IconTile } from '@/ui/components/Controls';
import { cx } from '@/ui/components/cx';
import { Text } from '@/ui/components/Text';

import styles from './InteractiveFigure.module.css';
import { openImage } from './lightbox';

type ImageBlock = Extract<Block, { type: 'image' }>;

/** A figure stops growing at this height; in a wide column it then sits in the middle. */
const TALLEST = 620;

/** The number under the pointer, from where it is on the drawn image. */
export function labelUnder(e: MouseEvent<HTMLElement>, figure: FigureLabels): FigureLabel | undefined {
  const box = e.currentTarget.getBoundingClientRect();
  const scale = box.width / figure.width;
  return labelAt(figure, (e.clientX - box.left) / scale, (e.clientY - box.top) / scale, scale);
}

/** The gold ring around a number, placed in shares of the image's size so it follows any size. */
export function FigureRing({ figure, label }: { figure: FigureLabels; label: FigureLabel }) {
  return (
    <span
      className={styles.ring}
      style={{ left: `${(label.x / figure.width) * 100}%`, top: `${(label.y / figure.height) * 100}%`, width: `max(28px, ${((figure.radius * 2.6) / figure.width) * 100}%)`, aspectRatio: 1 }}
    />
  );
}

export function InteractiveFigure({ block, figure }: { block: ImageBlock; figure: FigureLabels }) {
  const catalog = useCatalog();
  const source = catalog.image(block.asset);
  const [selected, setSelected] = useState<FigureLabel | null>(null);
  const [seen, setSeen] = useState<ReadonlySet<number>>(() => new Set());
  const [showAll, setShowAll] = useState(false);
  const [over, setOver] = useState(false);
  if (!source) return null;

  const select = (label: FigureLabel) => {
    haptics.tap();
    setSelected(label);
    setSeen((prev) => (prev.has(label.n) ? prev : new Set(prev).add(label.n)));
  };
  const openViewer = () => openImage({ asset: block.asset, caption: block.alt, figure: true });

  return (
    <div className={styles.card}>
      <div className={styles.head}>
        <IconTile icon="scan-outline" tone="accent" size={34} />
        <Text variant="label" weight="bold" color="accent" className="grow">
          {t.figure.title}
        </Text>
        <Button variant="outline" size="sm" icon="expand-outline" onClick={openViewer}>
          {t.figure.fullScreen}
        </Button>
      </div>
      {block.alt ? (
        <Text as="p" variant="caption" color="muted" bidi>
          {block.alt}
        </Text>
      ) : null}

      <button
        type="button"
        className={cx(styles.picture, over && styles.overNumber)}
        style={{ maxWidth: (TALLEST * block.width) / block.height }}
        aria-label={block.alt || t.figure.title}
        onMouseMove={(e) => setOver(!!labelUnder(e, figure))}
        onClick={(e) => {
          const hit = labelUnder(e, figure);
          if (hit) select(hit);
          else openViewer();
        }}>
        <img src={source.uri} alt="" width={block.width} height={block.height} loading="lazy" decoding="async" />
        {selected ? <FigureRing key={selected.n} figure={figure} label={selected} /> : null}
      </button>

      <div aria-live="polite" className={cx(styles.answer, selected && styles.answered)}>
        {selected ? (
          <>
            <NumberBadge n={selected.n} active />
            <Text weight="bold" bidi className="grow">
              {selected.name}
            </Text>
          </>
        ) : (
          <Text variant="caption" color="muted">
            {t.figure.hint}
          </Text>
        )}
      </div>

      <div className={styles.chips}>
        {figure.labels.map((label) => (
          <NumberBadge key={label.n} n={label.n} active={selected?.n === label.n} seen={seen.has(label.n)} onClick={() => select(label)} />
        ))}
      </div>

      <div className="row between">
        <Text variant="caption" color="faint">
          {t.figure.progress(seen.size, figure.labels.length)}
        </Text>
        <Button variant="ghost" size="sm" onClick={() => setShowAll((v) => !v)}>
          {showAll ? t.figure.hideAll : t.figure.showAll}
        </Button>
      </div>

      {showAll ? (
        <div className={styles.names}>
          {figure.labels.map((label) => (
            <div key={label.n} className="row" style={{ gap: 10 }}>
              <NumberBadge n={label.n} />
              <Text variant="label" bidi className="grow">
                {label.name}
              </Text>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function NumberBadge({ n, active, seen, onClick }: { n: number; active?: boolean; seen?: boolean; onClick?: () => void }) {
  const name = cx(styles.badge, active ? styles.active : seen && styles.seen);
  if (!onClick) return <span className={name}>{faDigits(n)}</span>;
  return (
    <button type="button" className={name} aria-label={t.figure.number(n)} aria-pressed={active} onClick={onClick}>
      {faDigits(n)}
    </button>
  );
}
