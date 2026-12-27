import type { CSSProperties, MouseEventHandler, ReactNode, Ref } from 'react';
import { Link, type To } from 'react-router';

import styles from './Button.module.css';
import { cx } from './cx';
import { Icon, type IconName } from './Icon';

/** `onHero` is the light button on the green hero card, `glass` one straight on the photograph. */
export type ButtonVariant = 'primary' | 'tonal' | 'outline' | 'ghost' | 'danger' | 'solidDanger' | 'onHero' | 'glass';
export type ButtonSize = 'sm' | 'md' | 'lg';

interface CommonProps {
  /** Goes to a page (a real link, so it opens in a new tab as links do) … */
  to?: To;
  replace?: boolean;
  /** … or does something here. */
  onClick?: MouseEventHandler<HTMLElement>;
  disabled?: boolean;
  className?: string;
  style?: CSSProperties;
  title?: string;
}

export interface ButtonProps extends CommonProps {
  children: ReactNode;
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: IconName;
  /** Put the icon after the label (for "next" arrows). */
  iconAfter?: boolean;
  loading?: boolean;
  full?: boolean;
  type?: 'button' | 'submit';
  autoFocus?: boolean;
  /** A key that does the same, shown after the label. */
  hint?: ReactNode;
  ref?: Ref<HTMLButtonElement>;
}

const ICON_SIZE = { sm: 16, md: 18, lg: 21 } as const;

export function Spinner({ size = 18, className }: { size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={2.8} strokeLinecap="round" aria-hidden className={cx(styles.spinner, className)} style={{ flex: 'none' }}>
      <path d="M12 3a9 9 0 1 1-8.5 6" />
    </svg>
  );
}

export function Button({ children, to, replace, onClick, variant = 'primary', size = 'md', icon, iconAfter, disabled, loading, full, type = 'button', className, hint, ref, ...rest }: ButtonProps) {
  const name = cx(styles.button, styles[variant], styles[size], full && styles.full, loading && styles.busy, className);
  const mark = loading ? <Spinner size={ICON_SIZE[size]} /> : icon ? <Icon name={icon} size={ICON_SIZE[size]} /> : null;
  const content = (
    <>
      {iconAfter ? null : mark}
      <span>{children}</span>
      {iconAfter ? mark : null}
      {hint}
    </>
  );
  if (to !== undefined && !disabled) {
    return (
      <Link to={to} replace={replace} onClick={onClick} className={name} style={rest.style} title={rest.title}>
        {content}
      </Link>
    );
  }
  return (
    <button ref={ref} type={type} onClick={onClick} disabled={disabled || loading} aria-busy={loading || undefined} className={name} {...rest}>
      {content}
    </button>
  );
}

export interface IconButtonProps extends CommonProps {
  icon: IconName;
  /** What the button does: read out, and shown as a tooltip. */
  label: string;
  /** `paper` has a ground of its own; `plain` none; `glass` stands on the photograph. */
  look?: 'paper' | 'plain' | 'glass';
  busy?: boolean;
  /** A dot on the corner: something waits behind the button. */
  badge?: boolean;
  size?: number;
  color?: string;
  pressed?: boolean;
  expanded?: boolean;
}

export function IconButton({ icon, label, to, replace, onClick, look = 'paper', busy, badge, size = 42, color, disabled, pressed, expanded, className, style, title = label }: IconButtonProps) {
  const name = cx(styles.iconButton, look === 'plain' && styles.plain, look === 'glass' && styles.onScene, className);
  const own = { '--size': `${size}px`, ...(color ? { color } : null), ...style } as CSSProperties;
  const content = (
    <>
      {busy ? <Spinner size={Math.round(size * 0.44)} /> : <Icon name={icon} size={Math.round(size * 0.47)} />}
      {badge && !busy ? <span className={styles.badge} /> : null}
    </>
  );
  if (to !== undefined && !disabled) {
    return (
      <Link to={to} replace={replace} onClick={onClick} aria-label={label} title={title} className={name} style={own}>
        {content}
      </Link>
    );
  }
  return (
    <button type="button" onClick={onClick} disabled={disabled || busy} aria-label={label} title={title} aria-busy={busy || undefined} aria-pressed={pressed} aria-expanded={expanded} className={name} style={own}>
      {content}
    </button>
  );
}
