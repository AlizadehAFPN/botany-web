/** Small reusable controls and layout pieces: bars, pills, switches, headers, rows, empty states. */
import { motion } from 'motion/react';
import { useId, useState, type CSSProperties, type ReactNode } from 'react';
import { Link, type To } from 'react-router';

import { t } from '@/i18n/fa';
import { faDigits, latinDigits } from '@/lib/format';
import { haptics } from '@/lib/haptics';

import { Button, Spinner } from './Button';
import styles from './Controls.module.css';
import { cx } from './cx';
import { FieldPattern } from './FieldPattern';
import { Glyph, Icon, type GlyphName, type IconName } from './Icon';
import { Surface } from './Surface';
import { Text } from './Text';
import { TONES, type Tone } from './tones';

export interface ProgressBarProps {
  /** 0 to 1. */
  value: number;
  color?: string;
  track?: string;
  height?: number;
  label?: string;
}

/** A rounded bar whose fill glides to its new length when the value changes. */
export function ProgressBar({ value, color, track, height, label }: ProgressBarProps) {
  const clamped = Math.min(1, Math.max(0, value));
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(clamped * 100)}
      className={styles.track}
      style={{ '--v': clamped, ...(color ? { '--fill': color } : null), ...(track ? { '--track': track } : null), ...(height ? { '--h': `${height}px` } : null) } as CSSProperties}>
      <div className={styles.fill} />
    </div>
  );
}

export function Pill({ children, tone = 'neutral', icon, size = 'md', style }: { children: ReactNode; tone?: Tone; icon?: IconName; size?: 'sm' | 'md'; style?: CSSProperties }) {
  return (
    <span className={cx(styles.pill, size === 'sm' && styles.pillSmall)} style={{ background: TONES[tone].bg, color: TONES[tone].fg, ...style }}>
      {icon ? <Icon name={icon} size={14} /> : null}
      {children}
    </span>
  );
}

/** A tag of gold leaf: what waits today, how near an exam is. */
export function GoldTag({ children, icon, to }: { children: ReactNode; icon?: IconName; to?: To }) {
  const content = (
    <>
      {icon ? <Icon name={icon} size={14} /> : null}
      {children}
    </>
  );
  return to === undefined ? (
    <span className={styles.gold}>{content}</span>
  ) : (
    <Link to={to} className={styles.gold}>
      {content}
    </Link>
  );
}

export interface SegmentOption<T extends string | number> {
  value: T;
  label: string;
  icon?: IconName;
}

export function SegmentedControl<T extends string | number>({ options, value, onChange, label }: { options: readonly SegmentOption<T>[]; value: T; onChange: (value: T) => void; label: string }) {
  const id = useId();
  return (
    <div role="radiogroup" aria-label={label} className={styles.segments}>
      {options.map((option, i) => {
        const selected = option.value === value;
        return (
          <button
            key={String(option.value)}
            type="button"
            role="radio"
            aria-checked={selected}
            tabIndex={selected ? 0 : -1}
            className={styles.segment}
            onClick={() => {
              if (!selected) haptics.tap();
              onChange(option.value);
            }}
            onKeyDown={(e) => {
              // The page reads right to left: the left arrow goes on, the right one back.
              const step = e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowRight' || e.key === 'ArrowUp' ? -1 : 0;
              if (!step) return;
              e.preventDefault();
              const next = (i + step + options.length) % options.length;
              onChange(options[next].value);
              (e.currentTarget.parentElement?.children[next] as HTMLElement | undefined)?.focus();
            }}>
            {selected ? <motion.span layoutId={id} className={styles.thumb} transition={{ type: 'spring', bounce: 0.18, duration: 0.42 }} /> : null}
            {option.icon ? <Icon name={option.icon} size={17} /> : null}
            <span>{option.label}</span>
          </button>
        );
      })}
    </div>
  );
}

export interface StepperProps {
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
  format?: (value: number) => string;
  label: string;
  /** The number itself can be typed over; what is typed is kept between `min` and `max`. */
  typed?: boolean;
}

export function Stepper({ value, min, max, step = 1, onChange, format = (v) => faDigits(v), label, typed }: StepperProps) {
  const [text, setText] = useState<string | null>(null);
  const round = (v: number) => Math.round(v * 100) / 100;
  const set = (next: number) => {
    haptics.tap();
    onChange(round(Math.min(max, Math.max(min, next))));
  };
  const commit = () => {
    const number = text === null ? NaN : parseInt(latinDigits(text), 10);
    setText(null);
    if (!Number.isNaN(number) && number !== value) set(number);
  };
  return (
    <div role="group" aria-label={label} className={styles.stepper}>
      <button type="button" className={styles.stepperButton} aria-label={t.common.less} disabled={value <= min} onClick={() => set(value - step)}>
        <Icon name="remove" size={18} />
      </button>
      {typed ? (
        <input
          className={cx(styles.stepperValue, styles.stepperInput)}
          inputMode="numeric"
          aria-label={label}
          value={text ?? format(value)}
          onFocus={(e) => {
            setText(faDigits(value));
            const field = e.currentTarget;
            requestAnimationFrame(() => field.select());
          }}
          onChange={(e) => setText(faDigits(latinDigits(e.target.value).replace(/\D/g, '').slice(0, 4)))}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur();
            const by = e.key === 'ArrowUp' ? step : e.key === 'ArrowDown' ? -step : 0;
            if (!by) return;
            e.preventDefault();
            setText(null);
            set(value + by);
          }}
        />
      ) : (
        <span className={styles.stepperValue} aria-live="polite">
          {format(value)}
        </span>
      )}
      <button type="button" className={styles.stepperButton} aria-label={t.common.more} disabled={value >= max} onClick={() => set(value + step)}>
        <Icon name="add" size={18} />
      </button>
    </div>
  );
}

export function ToggleRow({ label, description, value, onChange }: { label: string; description?: string; value: boolean; onChange: (value: boolean) => void }) {
  return (
    <label className={styles.toggle}>
      <span className="col grow">
        <Text weight="medium">{label}</Text>
        {description ? (
          <Text variant="caption" color="muted">
            {description}
          </Text>
        ) : null}
      </span>
      <input type="checkbox" role="switch" className={styles.switch} checked={value} onChange={(e) => onChange(e.target.checked)} />
    </label>
  );
}

export interface IconTileProps {
  /** An interface icon… */
  icon?: IconName;
  /** …or a pictorial glyph. */
  glyph?: GlyphName;
  tone?: Tone;
  size?: number;
  /** Filled with the strong color and a light icon, instead of the soft tint. */
  solid?: boolean;
}

/** An icon on a soft rounded tile: the leading mark of rows, stats and empty states. */
export function IconTile({ icon, glyph, tone = 'primary', size = 42, solid = false }: IconTileProps) {
  const { bg, fg } = TONES[tone];
  const mark = Math.round(size * 0.52);
  return (
    <span className={styles.tile} style={{ width: size, height: size, borderRadius: size * 0.32, background: solid ? fg : bg, color: solid ? bg : fg }}>
      {glyph ? <Glyph name={glyph} size={mark + 1} /> : icon ? <Icon name={icon} size={mark} /> : null}
    </span>
  );
}

/** A key on the keyboard. */
export function Kbd({ children }: { children: ReactNode }) {
  return <kbd className={styles.kbd}>{children}</kbd>;
}

export function SectionHeader({ title, subtitle, action, as = 'h2' }: { title: string; subtitle?: string; action?: ReactNode; as?: 'h2' | 'h3' }) {
  return (
    <div className={styles.sectionHeader}>
      {/* A small leaf: the mark that opens every section. */}
      <span className={styles.sectionMark} />
      <div className="grow">
        <Text as={as} variant="title" weight="bold">
          {title}
        </Text>
        {subtitle ? (
          <Text as="p" variant="caption" color="muted">
            {subtitle}
          </Text>
        ) : null}
      </div>
      {action}
    </div>
  );
}

export interface ListRowProps {
  title: ReactNode;
  subtitle?: ReactNode;
  /** Before the title (start side): an icon, a number badge… */
  leading?: ReactNode;
  /** After the title (end side), before the chevron. */
  trailing?: ReactNode;
  to?: To;
  onClick?: () => void;
  chevron?: boolean;
  /** Detect the title's direction (for content titles that may be English). */
  bidi?: boolean;
}

export function ListRow({ title, subtitle, leading, trailing, to, onClick, chevron = !!(to ?? onClick), bidi }: ListRowProps) {
  const content = (
    <>
      {leading}
      <span className="col grow">
        <Text weight="semibold" bidi={bidi}>
          {title}
        </Text>
        {subtitle ? (
          <Text variant="caption" color="muted">
            {subtitle}
          </Text>
        ) : null}
      </span>
      {trailing}
      {chevron ? <Icon name="chevron-forward" size={17} className={styles.chevron} /> : null}
    </>
  );
  if (to !== undefined)
    return (
      <Link to={to} className={styles.listRow}>
        {content}
      </Link>
    );
  if (onClick)
    return (
      <button type="button" onClick={onClick} className={styles.listRow}>
        {content}
      </button>
    );
  return <div className={styles.listRow}>{content}</div>;
}

export const Divider = () => <hr className={styles.divider} />;

/** A pause between two parts of a page: a leaf between two fading lines. */
export const Ornament = () => (
  <div className={styles.ornament} aria-hidden>
    <span />
  </div>
);

export interface StatTileProps {
  label: string;
  value: string;
  icon?: IconName;
  glyph?: GlyphName;
  tone?: Tone;
  /** A short line under the label. */
  note?: string;
}

/** One number with its label: the building block of the progress and result pages. */
export function StatTile({ label, value, icon, glyph, tone = 'primary', note }: StatTileProps) {
  return (
    <Surface className={styles.stat}>
      <IconTile icon={icon} glyph={glyph} tone={tone} size={38} />
      <Text variant="headline" weight="extrabold" lines={1} style={{ marginTop: 6 }}>
        {value}
      </Text>
      <Text variant="caption" weight="medium" color="muted" lines={1}>
        {label}
      </Text>
      {note ? (
        <Text variant="caption" lines={1} style={{ color: TONES[tone].fg }}>
          {note}
        </Text>
      ) : null}
    </Surface>
  );
}

export interface EmptyStateProps {
  icon?: IconName;
  glyph?: GlyphName;
  title: string;
  message?: string;
  action?: ReactNode;
  tone?: Tone;
  /** On a card that is there already: without one of its own. */
  bare?: boolean;
  /** As wide as the cards around it, not only as wide as a short message needs. */
  fill?: boolean;
}

export function EmptyState({ icon, glyph, title, message, action, tone = 'primary', bare = false, fill = false }: EmptyStateProps) {
  const { bg, fg } = TONES[tone];
  const body = (
    <div className={styles.empty}>
      {/* The mark sits in the middle of a small round field. */}
      <div className={styles.emptyArt} style={{ background: bg, color: fg }}>
        <FieldPattern kind="rings" color={`color-mix(in srgb, ${fg} 16%, transparent)`} spacing={8} origin="50% 50%" />
        <span className={styles.emptyCore}>{glyph ? <Glyph name={glyph} size={36} /> : icon ? <Icon name={icon} size={33} /> : null}</span>
      </div>
      <Text as="h2" variant="headline" weight="extrabold" className="balance">
        {title}
      </Text>
      {message ? (
        <Text as="p" color="muted" className="balance">
          {message}
        </Text>
      ) : null}
      {action ? <div style={{ marginTop: 14 }}>{action}</div> : null}
    </div>
  );
  return bare ? body : <Surface className={fill ? undefined : styles.emptyCard}>{body}</Surface>;
}

/** Shown a moment late, so what loads at once does not flash a spinner. */
export const Loading = () => (
  <div className={styles.loading}>
    <Spinner size={30} />
  </div>
);

export { Button, Spinner };
