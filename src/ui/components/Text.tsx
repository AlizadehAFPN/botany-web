import type { CSSProperties, ElementType, HTMLAttributes, ReactNode } from 'react';

import { detectDirection } from '@/ui/bidi';

import { cx } from './cx';
import { FormulaText } from './FormulaText';

export type TextVariant = 'caption' | 'label' | 'body' | 'reading' | 'title' | 'headline' | 'display' | 'hero';
export type TextWeight = 'regular' | 'medium' | 'semibold' | 'bold' | 'extrabold';
export type InkName =
  | 'text' | 'muted' | 'faint' | 'primary' | 'accent' | 'success' | 'danger' | 'warning' | 'info' | 'clay' | 'lecture'
  | 'onHero' | 'onHeroMuted' | 'onPrimary' | 'inherit';

export interface TextProps extends Omit<HTMLAttributes<HTMLElement>, 'color'> {
  as?: ElementType;
  variant?: TextVariant;
  weight?: TextWeight;
  color?: InkName;
  /** Cut after this many lines. */
  lines?: number;
  center?: boolean;
  /** Digits of equal width, for numbers that change in place (timers, counters). */
  tabular?: boolean;
  /**
   * Take the direction from the text itself. For content (titles that may be English);
   * labels of the site are always right-to-left.
   */
  bidi?: boolean;
  children?: ReactNode;
}

/** Text in the site's type scale. Its color follows where it stands: on paper, or on the photograph. */
export function Text({ as: Tag = 'span', variant = 'body', weight = 'regular', color = 'text', lines, center, tabular, bidi, className, style, children, ...rest }: TextProps) {
  const dir = bidi && typeof children === 'string' ? detectDirection(children) : undefined;
  return (
    <Tag
      {...rest}
      dir={dir}
      className={cx(`t-${variant} w-${weight} c-${color}`, lines === 1 ? 'one-line' : lines ? 'clamp' : null, center && 'center', tabular && 'tabular', className)}
      style={lines && lines > 1 ? ({ '--lines': lines, ...style } as CSSProperties) : style}>
      {typeof children === 'string' ? <FormulaText text={children} /> : children}
    </Tag>
  );
}
