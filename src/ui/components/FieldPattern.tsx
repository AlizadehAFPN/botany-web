/**
 * Farmland seen from above, drawn with gradients (no pictures): ploughed furrows, a seedbed, the
 * rings of a pivot-irrigated field, a patchwork of plots and hillside terraces. A quiet texture on
 * hero cards and course covers. It fills its parent, which must clip it.
 */
import type { CSSProperties } from 'react';

import { cx } from './cx';
import styles from './Surface.module.css';

export type FieldPatternKind = 'furrows' | 'seedbed' | 'rings' | 'plots' | 'terraces';

export const FIELD_PATTERNS: readonly FieldPatternKind[] = ['furrows', 'rings', 'plots', 'seedbed', 'terraces'];

export interface FieldPatternProps {
  kind: FieldPatternKind;
  /** Line color, usually a translucent white or ink. */
  color: string;
  /** Any number; picks the angle and corner so two covers do not look the same. */
  seed?: number;
  /** Distance between lines in pixels. */
  spacing?: number;
  /** Where rings and terraces grow from ("50% 50%"), instead of a corner picked by `seed`. */
  origin?: string;
}

const ANGLES = [-18, 22, -34, 12, -8, 30];
const CORNERS = ['0% 100%', '100% 100%', '100% 0%', '0% 0%'];
const SLOPES = ['20% 130%', '85% 135%', '50% 140%'];

/** Parallel lines `spacing` apart, turned by `angle`. */
const furrows = (color: string, spacing: number, angle: number, weight = 1.5): CSSProperties => ({
  transform: `rotate(${angle}deg)`,
  backgroundImage: `linear-gradient(to bottom, ${color} 0 ${weight}px, transparent ${weight}px)`,
  backgroundSize: `100% ${spacing}px`,
});

/** Circles round one corner, `step` apart. */
function rings(color: string, step: number, corner: string, count = 22, weight = 1.5): CSSProperties {
  const stops = Array.from({ length: count }, (_, i) => {
    const r = (i + 1) * step;
    return `transparent ${r}px, ${color} ${r + 0.5}px, ${color} ${r + weight}px, transparent ${r + weight + 0.5}px`;
  });
  return { backgroundImage: `radial-gradient(circle at ${corner}, ${stops.join(', ')})` };
}

/** Wide ellipses climbing from below: contour lines of a terraced slope. */
function terraces(color: string, corner: string): CSSProperties {
  const stops: string[] = [];
  for (let p = 12; p <= 96; p += 12) stops.push(`transparent ${p}%, ${color} ${p + 0.2}%, ${color} ${p + 1}%, transparent ${p + 1.2}%`);
  return { backgroundImage: `radial-gradient(ellipse at ${corner}, ${stops.join(', ')})` };
}

export function FieldPattern({ kind, color, seed = 0, spacing = 12, origin }: FieldPatternProps) {
  const n = Math.abs(Math.trunc(seed));
  const angle = ANGLES[n % ANGLES.length];
  switch (kind) {
    case 'furrows':
      return (
        <div aria-hidden className={styles.pattern}>
          <div className={styles.furrows} style={furrows(color, spacing, angle)} />
        </div>
      );
    case 'seedbed': {
      const dot = Math.max(1.2, spacing / 9);
      return (
        <div
          aria-hidden
          className={styles.pattern}
          style={{ backgroundImage: `radial-gradient(circle, ${color} ${dot}px, transparent ${dot + 0.6}px)`, backgroundSize: `${spacing + 2}px ${spacing + 2}px` }}
        />
      );
    }
    case 'rings':
      return <div aria-hidden className={styles.pattern} style={rings(color, spacing + 3, origin ?? CORNERS[n % CORNERS.length])} />;
    case 'terraces':
      return <div aria-hidden className={styles.pattern} style={terraces(color, origin ?? SLOPES[n % SLOPES.length])} />;
    case 'plots': {
      // Four plots, each ploughed its own way, with field paths between them.
      const plot = (grow: number, turn: number) => (
        <div className={styles.plot} style={{ flex: grow }}>
          <div className={styles.furrows} style={furrows(color, spacing, angle + turn)} />
        </div>
      );
      return (
        <div aria-hidden className={cx(styles.pattern, styles.plots)}>
          <div style={{ width: `${44 + (n % 3) * 8}%` }}>
            {plot(3, 0)}
            {plot(2, 62)}
          </div>
          <div style={{ flex: 1 }}>
            {plot(2, -48)}
            {plot(3, 24)}
          </div>
        </div>
      );
    }
  }
}
