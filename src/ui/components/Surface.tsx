import type { CSSProperties, HTMLAttributes, ReactNode, RefCallback } from 'react';
import { Link, type To } from 'react-router';

import { cx } from './cx';
import { FieldPattern, type FieldPatternKind } from './FieldPattern';
import { Glyph, Icon, type GlyphName, type IconName } from './Icon';
import styles from './Surface.module.css';

export interface SurfaceProps extends HTMLAttributes<HTMLElement> {
  children: ReactNode;
  /** The whole card is a link … */
  to?: To;
  /** Cut like a leaf, for the one card a page is about. */
  leaf?: boolean;
  muted?: boolean;
  padding?: number | string;
  ref?: RefCallback<HTMLElement>;
}

/** A card of paper, laid over the forest. With `to` or `onClick` the whole of it can be clicked. */
export function Surface({ children, to, leaf, muted, padding, className, style, onClick, ...rest }: SurfaceProps) {
  const own = padding === undefined ? style : ({ '--card-pad': typeof padding === 'number' ? `${padding}px` : padding, ...style } as CSSProperties);
  const name = cx(styles.surface, leaf && styles.leaf, muted && styles.muted, (to !== undefined || onClick) && styles.pressable, className);
  if (to !== undefined) {
    return (
      <Link to={to} data-paper className={name} style={own} aria-label={rest['aria-label']}>
        {children}
      </Link>
    );
  }
  if (onClick) {
    return (
      <button type="button" data-paper className={name} style={own} onClick={onClick} {...rest}>
        {children}
      </button>
    );
  }
  return (
    <div data-paper className={name} style={own} {...rest}>
      {children}
    </div>
  );
}

export interface HeroCardProps {
  children: ReactNode;
  pattern?: FieldPatternKind;
  /** Varies the pattern. */
  seed?: number;
  className?: string;
  style?: CSSProperties;
}

/** A pane of green glass in front of the forest, lit from one corner: for the one thing a page is about. */
export function HeroCard({ children, pattern = 'furrows', seed = 0, className, style }: HeroCardProps) {
  return (
    <div className={cx(styles.hero, className)} style={{ textShadow: 'none', ...style }}>
      <FieldPattern kind={pattern} seed={seed} color="var(--hero-line)" spacing={14} />
      {children}
    </div>
  );
}

export function HeroChip({ children, icon, glyph }: { children: ReactNode; icon?: IconName; glyph?: GlyphName }) {
  return (
    <span className={styles.chip}>
      {glyph ? <Glyph name={glyph} size={15} /> : icon ? <Icon name={icon} size={14} /> : null}
      {children}
    </span>
  );
}
