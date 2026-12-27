import type { CSSProperties, ReactNode } from 'react';

import type { BookKind } from '@/catalog/types';
import { faDigits } from '@/lib/format';
import { cx, Glyph, type GlyphName } from '@/ui';

import { bookArt, coverSize, PAPER_INK } from '../bookArt';
import styles from './BookCover.module.css';

export interface BookFace {
  id: string;
  kind: BookKind;
  title: string;
  subtitle?: string;
  author?: string;
  color?: string;
  courseId: string;
}

export interface BookCoverProps {
  book: BookFace;
  /** The picture on a hardcover: its course's glyph. */
  glyph: GlyphName;
  /** Only the shapes, no lettering: a cover too small to read. */
  mini?: boolean;
  /** Cards waiting in this book today, on a ribbon bookmark hanging from its top. */
  ribbon?: number;
}

/**
 * The front of a volume as it stands on the shelf: a clothbound hardcover with a foil frame, a
 * spiral notebook with a label for the professor's notes, a stapled booklet with thumb tabs for
 * the glossary. A Persian book is bound on the right. It fills the width it is given.
 */
export function BookCover({ book, glyph, mini = false, ribbon = 0 }: BookCoverProps) {
  const art = bookArt(book, book.courseId);
  const { width, height } = coverSize(book.kind, 100);
  const colors = {
    aspectRatio: `${width} / ${height}`,
    '--base': art.base,
    '--deep': art.deep,
    '--light': art.light,
    '--trim': art.trim,
    '--foil': art.foil,
    color: art.ink,
  } as CSSProperties;
  const Face = book.kind === 'jozve' ? Notebook : book.kind === 'glossary' ? Booklet : Hardcover;
  return (
    <span className={styles.cover} style={colors}>
      <Face book={book} glyph={glyph} mini={mini} muted={art.inkMuted} />
      {ribbon > 0 ? (
        <span className={styles.ribbonShadow}>
          <span className={styles.ribbon}>{mini ? null : faDigits(ribbon > 99 ? '99+' : ribbon)}</span>
        </span>
      ) : null}
      <span className={styles.dusk} />
    </span>
  );
}

interface FaceProps {
  book: BookFace;
  glyph: GlyphName;
  mini: boolean;
  muted: string;
}

/** The size at which a text fills at most `lines` lines of `width` (all in hundredths of the cover), never above `size`. */
function fitted(text: string, size: number, lines: number, width: number): number {
  const longest = Math.max(...text.split(/\s+/).map((word) => word.length));
  return Math.max(size * 0.58, Math.min(size, (lines * width * 0.84) / (0.5 * text.length), width / (0.56 * longest)));
}

/** Lettering on a cover: part of the picture, sized with it. */
function Lettering({ children, size, lines, width, weight = 800, color }: { children: string; size: number; lines: number; width: number; weight?: number; color?: string }) {
  return (
    <span className={styles.lettering} style={{ fontSize: `${fitted(children, size, lines, width)}cqw`, fontWeight: weight, color, WebkitLineClamp: lines }}>
      {children}
    </span>
  );
}

function Hardcover({ book, glyph, mini, muted }: FaceProps) {
  return (
    <span className={cx(styles.board, styles.hard)}>
      <span className={styles.spine} />
      <span className={styles.groove} />
      <span className={styles.frame}>
        {mini ? (
          <span className={styles.miniGlyph}>
            <Glyph name={glyph} />
          </span>
        ) : (
          <>
            <span className={styles.titles}>
              <Lettering size={11.5} lines={3} width={64}>
                {book.title}
              </Lettering>
              <span className={styles.rule} />
              {book.subtitle ? (
                <Lettering size={6.6} lines={3} width={64} weight={500} color={muted}>
                  {book.subtitle}
                </Lettering>
              ) : null}
            </span>
            <span className={styles.foot}>
              <span className={styles.seal}>
                <Glyph name={glyph} />
              </span>
              {book.author ? (
                <Lettering size={5.8} lines={1} width={64} weight={500} color={muted}>
                  {book.author}
                </Lettering>
              ) : null}
            </span>
          </>
        )}
      </span>
    </span>
  );
}

/** Loops of the wire down the bound edge. */
const LOOPS = Array.from({ length: 15 }, (_, i) => i);

function Notebook({ book, mini }: FaceProps) {
  const about = [book.subtitle, book.author].filter(Boolean).join('، ');
  let label: ReactNode;
  if (mini) {
    label = (
      <span className={cx(styles.label, styles.miniLabel)}>
        <i />
        <i />
      </span>
    );
  } else {
    label = (
      <span className={styles.label}>
        <Lettering size={11} lines={2} width={52} color={PAPER_INK}>
          {book.title}
        </Lettering>
        <span className={styles.labelRule} />
        {about ? (
          <Lettering size={6.4} lines={3} width={52} weight={500} color="rgb(51 41 26 / 0.72)">
            {about}
          </Lettering>
        ) : null}
      </span>
    );
  }
  return (
    <>
      <span className={cx(styles.board, styles.note)}>
        <span className={styles.elastic} />
        {label}
        {mini ? null : (
          <span className={styles.pencil}>
            <Glyph name="pencil-outline" />
          </span>
        )}
      </span>
      <span className={styles.wire}>
        {LOOPS.map((i) => (
          <i key={i} />
        ))}
      </span>
    </>
  );
}

/** The first letters of the alphabet, on the thumb tabs of the glossary, each a little further back. */
const TABS = ['ا', 'ب', 'پ', 'ت', 'ث'] as const;

function Booklet({ book, mini, muted }: FaceProps) {
  return (
    <span className={cx(styles.board, styles.booklet)}>
      <span className={styles.staple} style={{ top: '24%' }} />
      <span className={styles.staple} style={{ top: '72%' }} />
      <span className={styles.thumbs}>
        {TABS.map((letter, i) => (
          <span key={letter} style={{ opacity: 0.72 + i * 0.06 }}>
            {mini ? null : letter}
          </span>
        ))}
      </span>
      {mini ? null : (
        <span className={styles.bookletText}>
          <Lettering size={13.5} lines={2} width={66}>
            {book.title}
          </Lettering>
          <span className={styles.rule} />
          {book.subtitle ? (
            <Lettering size={7.4} lines={3} width={66} weight={500} color={muted}>
              {book.subtitle}
            </Lettering>
          ) : null}
          <Glyph name="text-search" />
        </span>
      )}
    </span>
  );
}

/** A volume standing somewhere, `width` pixels wide. In something that `lifts`, it turns as it is reached for, and shows its pages. */
export function StandingBook({ width, style, ...cover }: BookCoverProps & { width: number; style?: CSSProperties }) {
  return (
    <span className={styles.standing} style={{ display: 'block', width }}>
      <span className={styles.turning} style={{ display: 'block' }}>
        <span className={styles.face} style={{ display: 'block', ...style }}>
          <BookCover {...cover} />
        </span>
        <span className={styles.pages} style={{ '--thick': `${Math.round(width * (cover.book.kind === 'book' ? 0.17 : 0.09))}px` } as CSSProperties} />
      </span>
    </span>
  );
}

/** For the link round a `StandingBook`. */
export const LIFTS = styles.lifts;
