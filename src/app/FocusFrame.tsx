import type { ReactNode } from 'react';

import { t } from '@/i18n/fa';
import { cx, IconButton, Text } from '@/ui';

import styles from './FocusFrame.module.css';
import { useScrolled } from './Page';

export interface FocusFrameProps {
  title: string;
  subtitle?: string;
  leaveLabel: string;
  onLeave: () => void;
  /** Between the title and the actions: how far one has come. */
  progress?: ReactNode;
  actions?: ReactNode;
  /** The choices, at the foot of the window and always in reach. */
  footer?: ReactNode;
  /** A card beside the column, where the window is wide enough for it. */
  aside?: ReactNode;
  /** Long content starts at the top; a card stands in the middle. */
  top?: boolean;
  children: ReactNode;
}

/** The page of a review or an exam: nothing on it but the one thing to do. */
export function FocusFrame({ title, subtitle, leaveLabel, onLeave, progress, actions, footer, aside, top, children }: FocusFrameProps) {
  const stuck = useScrolled(4);
  return (
    <main data-scene className={styles.frame}>
      <title>{`${title} — ${t.appName}`}</title>
      <header className={cx(styles.bar, stuck && styles.stuck)}>
        <div className={styles.start}>
          <IconButton look="glass" icon="close" label={leaveLabel} onClick={onLeave} size={44} />
          <div className="grow">
            <Text as="h1" weight="bold" lines={1} bidi>
              {title}
            </Text>
            {subtitle ? (
              <Text as="p" variant="caption" color="muted" lines={1} bidi>
                {subtitle}
              </Text>
            ) : null}
          </div>
        </div>
        <div className={styles.middle}>{progress}</div>
        <div className={styles.end}>{actions}</div>
      </header>
      {aside ? <aside className={styles.aside}>{aside}</aside> : null}
      <div className={cx(styles.body, top && styles.top)}>{children}</div>
      {footer ? (
        <footer className={styles.foot}>
          <div>{footer}</div>
        </footer>
      ) : null}
    </main>
  );
}
