import type { CSSProperties, ReactNode } from 'react';

import type { Course } from '@/catalog/types';
import { cx, FieldPattern, Glyph, Text } from '@/ui';

import { courseArt } from '../courseArt';
import styles from './library.module.css';

type CourseFace = Pick<Course, 'id' | 'title' | 'kind' | 'color'>;

export interface CourseCoverProps {
  course: CourseFace;
  children?: ReactNode;
  /** Size of the large faded glyph in the corner. */
  watermark?: number;
  className?: string;
  style?: CSSProperties;
}

/**
 * The cover of a course: its color as a field seen from above, lit from one corner, with the
 * course's glyph faded into the far corner. Text on it takes the `onHero` colors.
 */
export function CourseCover({ course, children, watermark = 150, className, style }: CourseCoverProps) {
  const art = courseArt(course);
  return (
    <div
      className={cx(styles.cover, className)}
      style={{
        backgroundColor: art.deep,
        backgroundImage: `radial-gradient(circle at 94% -10%, rgb(255 232 160 / 0.42) 0%, transparent 52%), linear-gradient(210deg, ${art.light} 0%, ${art.deep} 100%)`,
        ...style,
      }}>
      <FieldPattern kind={art.pattern} seed={art.seed} color="rgb(255 255 255 / 0.1)" spacing={14} />
      {watermark > 0 ? (
        <span className={styles.watermark}>
          <Glyph name={art.glyph} size={watermark} />
        </span>
      ) : null}
      {children}
    </div>
  );
}

/** A row of figures along the foot of a cover (chapters, cards, read), split by faint rules. */
export function CoverStats({ stats }: { stats: readonly { label: string; value: string }[] }) {
  return (
    <div className={styles.stats}>
      {stats.map((stat) => (
        <div key={stat.label} className="col">
          <Text variant="title" weight="extrabold" color="onHero">
            {stat.value}
          </Text>
          <Text variant="caption" color="onHeroMuted">
            {stat.label}
          </Text>
        </div>
      ))}
    </div>
  );
}

/** The course as a small square mark: its color, a hint of field and its glyph. */
export function CourseEmblem({ course, size = 46 }: { course: CourseFace; size?: number }) {
  const art = courseArt(course);
  return (
    <span className={styles.emblem} style={{ width: size, height: size, borderRadius: size * 0.3, background: `linear-gradient(210deg, ${art.light} 0%, ${art.deep} 100%)` }}>
      <FieldPattern kind="rings" seed={art.seed} color="rgb(255 255 255 / 0.13)" spacing={3} />
      <Glyph name={art.glyph} size={Math.round(size * 0.54)} />
    </span>
  );
}
