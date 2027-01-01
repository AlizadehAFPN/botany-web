/**
 * Renders compiled content (RichText blocks). Each block takes the direction of its own text, so
 * Persian and English paragraphs both read naturally.
 *
 * To support a new block type: add it to `Block` in packages/content-core/src/types.ts, emit it from
 * the content build and add a case to `BlockView` below.
 */
import { memo, useEffect, useRef, type CSSProperties, type ReactNode } from 'react';

import { useCatalog } from '@/catalog/store';
import type { Block, CalloutVariant, Inline, RichText } from '@/catalog/types';
import { t } from '@/i18n/fa';
import { faDigits } from '@/lib/format';
import { detectDirection, joinPunctuation, keepTermsTogether, type Direction } from '@/ui/bidi';
import { Ornament } from '@/ui/components/Controls';
import { cx } from '@/ui/components/cx';
import { FormulaText } from '@/ui/components/FormulaText';
import { Icon, type IconName } from '@/ui/components/Icon';

import { InteractiveFigure } from './InteractiveFigure';
import { openImage } from './lightbox';
import styles from './RichContent.module.css';

/** A place in the blocks: a top-level block, a run of them up to `end`, or one item of the list at `block`. */
export interface RichFocus {
  block: number;
  end?: number;
  item?: number;
}

export interface RichContentProps {
  blocks: RichText;
  /** Text size multiplier (reading size setting). */
  scale?: number;
  /** Tighter spacing and smaller headings, for cards and questions. */
  compact?: boolean;
  /** A place to open at: it is scrolled into view and lit for a moment (an answer found in search). */
  focus?: RichFocus;
  /** Headings get ids made from this and their place, for a table of contents (`headingId`). */
  anchors?: string;
}

/** The id of the heading at a block's place. */
export const headingId = (anchors: string, block: number) => `${anchors}-${block}`;

interface Ctx {
  compact: boolean;
  /** Direction of the enclosing list, quote or callout; its paragraphs follow it. */
  dir?: Direction;
  /** The item of this list to light: set only on the list a focus points into. */
  focusItem?: number;
}

export const RichContent = memo(function RichContent({ blocks, scale = 1, compact = false, focus, anchors }: RichContentProps) {
  const ctx: Ctx = { compact };
  return (
    <div className={cx(styles.rich, compact && styles.compact)} style={scale === 1 ? undefined : ({ '--scale': scale } as CSSProperties)}>
      {focus && focus.block < blocks.length ? renderFocused(blocks, ctx, focus, anchors) : renderBlocks(blocks, ctx, anchors)}
    </div>
  );
});

function renderBlocks(blocks: Block[], ctx: Ctx, anchors?: string) {
  return blocks.map((block, i) => <BlockView key={i} block={block} ctx={ctx} id={anchors ? headingId(anchors, i) : undefined} />);
}

/** The blocks with the place in focus lit: one block, a run of them together, or one list item. */
function renderFocused(blocks: Block[], ctx: Ctx, focus: RichFocus, anchors?: string) {
  const idOf = (i: number) => (anchors ? headingId(anchors, i) : undefined);
  const views: ReactNode[] = [];
  for (let i = 0; i < blocks.length; i++) {
    const block = blocks[i];
    if (i !== focus.block) {
      views.push(<BlockView key={i} block={block} ctx={ctx} id={idOf(i)} />);
    } else if (focus.item !== undefined && block.type === 'list' && focus.item < block.items.length) {
      views.push(<BlockView key={i} block={block} ctx={{ ...ctx, focusItem: focus.item }} />);
    } else {
      const from = i;
      const end = Math.min(blocks.length - 1, Math.max(i, focus.item === undefined ? (focus.end ?? i) : i));
      views.push(
        <Focused key={i}>
          {blocks.slice(i, end + 1).map((b, k) => (
            <BlockView key={k} block={b} ctx={ctx} id={idOf(from + k)} />
          ))}
        </Focused>,
      );
      i = end;
    }
  }
  return views;
}

/** A place opened at: scrolled to the middle of the page, with a soft light behind it that fades. */
function Focused({ children, item }: { children: ReactNode; item?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const show = () => ref.current?.scrollIntoView({ block: 'center' });
    show();
    // Again once the pictures above it have found their place.
    const timers = [120, 500].map((ms) => setTimeout(show, ms));
    return () => timers.forEach(clearTimeout);
  }, []);
  return (
    <div ref={ref} className={cx(item && styles.item, styles.focused)}>
      {children}
    </div>
  );
}

export function inlineText(content: Inline[]): string {
  return content.map((i) => i.text).join('');
}

/** All the text in some blocks, so a container takes the direction most of its text is in. */
function blocksText(blocks: Block[]): string {
  return blocks
    .map((b) => {
      switch (b.type) {
        case 'heading':
        case 'paragraph':
          return inlineText(b.content);
        case 'list':
          return b.items.map(blocksText).join(' ');
        case 'quote':
          return blocksText(b.children);
        case 'callout':
          return `${b.title ?? ''} ${blocksText(b.children)}`;
        case 'table':
          return [b.header, ...b.rows].flat().map(inlineText).join(' ');
        default:
          return '';
      }
    })
    .join(' ');
}

const CALLOUTS: Record<CalloutVariant, { icon: IconName; tone: string }> = {
  note: { icon: 'information-circle', tone: 'info' },
  tip: { icon: 'bulb', tone: 'accent' },
  warning: { icon: 'warning', tone: 'warning' },
  important: { icon: 'alert-circle', tone: 'danger' },
  definition: { icon: 'book', tone: 'primary' },
  example: { icon: 'flask', tone: 'success' },
  lecture: { icon: 'school', tone: 'lecture' },
};

function BlockView({ block, ctx, id }: { block: Block; ctx: Ctx; id?: string }) {
  switch (block.type) {
    case 'heading': {
      const Tag = `h${block.level + 1}` as 'h2' | 'h3' | 'h4' | 'h5';
      return (
        <Tag id={id} dir={ctx.dir ?? detectDirection(inlineText(block.content))} className={cx(styles.heading, styles[`h${block.level}`])}>
          <span>
            <Inlines content={block.content} />
          </span>
        </Tag>
      );
    }

    case 'paragraph':
      return (
        <p dir={ctx.dir ?? detectDirection(inlineText(block.content))}>
          <Inlines content={block.content} />
        </p>
      );

    case 'list': {
      const dir = detectDirection(blocksText([block]), ctx.dir);
      const inner: Ctx = { ...ctx, dir, focusItem: undefined };
      return (
        <div role="list" dir={dir} className={styles.list}>
          {block.items.map((item, i) => {
            const content = (
              <>
                <span className={styles.marker} aria-hidden>
                  {block.ordered ? <span className={styles.number}>{dir === 'rtl' ? faDigits(block.start + i) : block.start + i}</span> : <span className={styles.bullet} />}
                </span>
                <div className={styles.itemBody}>{renderBlocks(item, inner)}</div>
              </>
            );
            return i === ctx.focusItem ? (
              <Focused key={i} item>
                {content}
              </Focused>
            ) : (
              <div role="listitem" key={i} className={styles.item}>
                {content}
              </div>
            );
          })}
        </div>
      );
    }

    case 'quote': {
      const dir = detectDirection(blocksText(block.children), ctx.dir);
      return (
        <blockquote dir={dir} className={styles.quote}>
          {renderBlocks(block.children, { compact: true, dir })}
        </blockquote>
      );
    }

    case 'callout': {
      const { icon, tone } = CALLOUTS[block.variant];
      const title = block.title ?? t.callout[block.variant];
      const dir = detectDirection(`${title} ${blocksText(block.children)}`, ctx.dir);
      return (
        <aside dir={dir} className={styles.callout} style={{ '--tone': `var(--${tone})`, '--ground': `var(--${tone}-soft)` } as CSSProperties}>
          <div className={styles.calloutTitle}>
            <span className={styles.calloutIcon}>
              <Icon name={icon} size={16} />
            </span>
            <span className="grow">{title}</span>
            {/* A lecture box keeps its "جزوه" mark even when it has its own title. */}
            {block.variant === 'lecture' && block.title !== undefined ? <span className={styles.calloutTag}>{t.common.lecture}</span> : null}
          </div>
          {renderBlocks(block.children, { compact: true, dir })}
        </aside>
      );
    }

    case 'image':
      return <ContentImage block={block} compact={ctx.compact} />;

    case 'code':
      return (
        <pre dir="ltr" className={styles.code}>
          {block.text}
        </pre>
      );

    case 'table': {
      const dir = detectDirection(blocksText([block]), ctx.dir);
      return (
        <div dir={dir} className={styles.tableWrap}>
          <table className={styles.table} data-few={block.header.length <= 2 || undefined} style={{ '--columns': block.header.length } as CSSProperties}>
            <thead>
              <tr>
                {block.header.map((cell, i) => (
                  <th key={i} scope="col">
                    <Inlines content={cell} />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((row, r) => (
                <tr key={r}>
                  {row.map((cell, i) => (
                    <td key={i}>
                      <Inlines content={cell} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    }

    case 'divider':
      return <Ornament />;
  }
}

/** Links in content open outside the site; anything that is not a web or mail address stays text. */
const SAFE_LINK = /^(https?:|mailto:)/i;

export function Inlines({ content }: { content: Inline[] }) {
  return joinPunctuation(content).map((run, i) => {
    let node: ReactNode = <FormulaText text={keepTermsTogether(run.text)} />;
    if (run.code) node = <code className={styles.inlineCode}>{node}</code>;
    if (run.bold) node = <strong>{node}</strong>;
    if (run.italic) node = <em>{node}</em>;
    if (run.strike) node = <s>{node}</s>;
    if (run.href && SAFE_LINK.test(run.href)) {
      node = (
        <a href={run.href} target="_blank" rel="noopener noreferrer" className={styles.link}>
          {node}
        </a>
      );
    }
    return <span key={i}>{node}</span>;
  });
}

function ContentImage({ block, compact }: { block: Extract<Block, { type: 'image' }>; compact: boolean }) {
  const catalog = useCatalog();
  const source = catalog.image(block.asset);
  if (!source) return null;
  // In lessons a numbered figure is interactive; on cards its numbers are the question.
  const figure = compact ? undefined : catalog.figure(block.asset);
  if (figure) return <InteractiveFigure block={block} figure={figure} />;
  // A picture stops growing at this height; in a wide column it then sits in the middle, at its own width.
  const tallest = compact ? 320 : 560;
  return (
    <figure className={styles.figure}>
      <button
        type="button"
        className={styles.picture}
        style={{ maxWidth: (tallest * block.width) / block.height }}
        aria-label={block.alt || t.figure.fullScreen}
        onClick={(e) => {
          // A picture on a card opens large; the card under it is not turned.
          e.stopPropagation();
          openImage({ asset: block.asset, caption: block.alt });
        }}>
        <img src={source.uri} alt={block.alt} width={block.width} height={block.height} loading="lazy" decoding="async" />
        <span className={styles.expand}>
          <Icon name="expand-outline" size={16} />
        </span>
      </button>
      {block.alt && !compact ? (
        <figcaption className={styles.caption} dir={detectDirection(block.alt)}>
          {block.alt}
        </figcaption>
      ) : null}
    </figure>
  );
}
