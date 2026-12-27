/**
 * A round progress dial made of rays, like a sun: the rays light up clockwise from the top as
 * `value` goes from 0 to 1. Whatever is passed as children sits in the middle.
 */
import type { ReactNode } from 'react';

import styles from './SunDial.module.css';

export interface SunDialProps {
  /** 0 to 1. */
  value: number;
  size: number;
  color?: string;
  trackColor?: string;
  rays?: number;
  /** Ray thickness in pixels. */
  weight?: number;
  /** Length of a lit ray; unlit rays are shorter. */
  length?: number;
  label?: string;
  children?: ReactNode;
}

export function SunDial({ value, size, color = 'var(--accent-bright)', trackColor = 'var(--border)', rays = 40, weight = 3, length, label, children }: SunDialProps) {
  const clamped = Math.min(1, Math.max(0, value));
  // At least one ray once anything is done, and the last ray only at 100%.
  const lit = clamped >= 1 ? rays : Math.min(rays - 1, Math.ceil(clamped * rays));
  const long = length ?? Math.max(8, Math.round(size * 0.13));
  const inset = Math.round(long * 0.225);
  const half = size / 2;
  return (
    <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(clamped * 100)} className={styles.dial} style={{ width: size, height: size }}>
      <svg viewBox={`0 0 ${size} ${size}`} className={styles.rays} aria-hidden>
        {Array.from({ length: rays }, (_, i) => {
          const on = i < lit;
          return (
            <line
              key={i}
              className={styles.ray}
              x1={half}
              x2={half}
              y1={(on ? 0 : inset) + weight / 2}
              y2={long - (on ? 0 : inset) - weight / 2}
              stroke={on ? color : trackColor}
              strokeWidth={weight}
              strokeLinecap="round"
              transform={`rotate(${(i * 360) / rays} ${half} ${half})`}
              style={{ transitionDelay: `${i * 12}ms` }}
            />
          );
        })}
      </svg>
      <div className={styles.middle}>{children}</div>
    </div>
  );
}
