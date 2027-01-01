import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { Link, useNavigate, type To } from 'react-router';

import { AskButton } from '@/features/ask/components/AskButton';
import { SyncButton } from '@/features/sync/SyncButton';
import { t } from '@/i18n/fa';
import { cx, Icon, IconButton, Text } from '@/ui';

import styles from './Page.module.css';

export interface Crumb {
  label: string;
  to: To;
}

export interface PageProps {
  title: string;
  /** The window's title, when the page is named more briefly on itself. */
  windowTitle?: string;
  /** Shown large under the way back; without it only the way back names the page. */
  heading?: ReactNode;
  /** A small line above the title (today's date, a count). */
  overline?: ReactNode;
  /** The pages above this one, nearest last. One of the four main pages has none. */
  crumbs?: readonly Crumb[];
  /** Beside the title, on the end side. */
  actions?: ReactNode;
  /** `reading` for text and forms, `narrow` for one card, `wide` for pages laid out in columns. */
  width?: 'wide' | 'reading' | 'narrow';
  /** The page is about the notes themselves already: no way to ask in its header. */
  ask?: boolean;
  children: ReactNode;
  className?: string;
}

/** One of the site's pages: its title, the way back, and one centred column over the forest. */
export function Page({ title, windowTitle = title, heading, overline, crumbs, actions, width = 'wide', ask = true, children, className }: PageProps) {
  const main = !crumbs;
  const stuck = useScrolled();
  const goBack = useGoBack(crumbs?.[crumbs.length - 1]?.to ?? '/');
  return (
    <main data-scene className={cx(styles.page, width !== 'wide' && styles[width], !main && styles.noTabs, className)}>
      <title>{`${windowTitle} — ${t.appName}`}</title>
      {main ? null : (
        <div className={cx(styles.bar, stuck && styles.stuck)}>
          <IconButton look="plain" icon="chevron-back" label={t.common.back} onClick={goBack} size={44} />
          <Text as="p" variant="label" weight="bold" lines={1} className={styles.barTitle}>
            {title}
          </Text>
          {ask ? <AskButton look="plain" /> : <span style={{ width: 44 }} />}
        </div>
      )}
      <header className={cx(styles.head, !main && styles.headInner)}>
        {crumbs ? (
          <div className={styles.trail}>
            <IconButton look="glass" icon="arrow-back" label={t.common.back} onClick={goBack} size={40} />
            <nav aria-label={t.shell.trail} className={styles.crumbs}>
              {crumbs.map((crumb, i) => (
                <span key={i} className="row" style={{ minWidth: 0 }}>
                  {i > 0 ? <Icon name="chevron-forward" size={13} /> : null}
                  <Link to={crumb.to}>{crumb.label}</Link>
                </span>
              ))}
              <Icon name="chevron-forward" size={13} />
              <Text variant="label" weight="bold" lines={1} style={{ padding: '4px 6px' }} aria-current="page">
                {title}
              </Text>
            </nav>
            {ask ? <AskButton /> : null}
          </div>
        ) : null}
        {main || heading || overline || actions ? (
          <div className={styles.titleRow}>
            <div className="grow">
              {overline ? (
                <Text as="p" variant="label" weight="semibold" color="muted">
                  {overline}
                </Text>
              ) : null}
              {main || heading ? (
                <Text as="h1" variant="display" weight="extrabold" className="balance">
                  {heading ?? title}
                </Text>
              ) : null}
            </div>
            {actions ? <div className={cx(styles.actions, styles.own)}>{actions}</div> : null}
            {main ? (
              <div className={styles.actions}>
                {ask ? (
                  <span className={styles.onlyWide}>
                    <AskButton />
                  </span>
                ) : null}
                <span className={cx('row', styles.onlyPhone)} style={{ gap: 8 }}>
                  <AskButton look="paper" />
                  <SyncButton />
                  <IconButton icon="settings-outline" label={t.settings.title} to="/settings" />
                </span>
              </div>
            ) : null}
          </div>
        ) : null}
      </header>
      {children}
    </main>
  );
}

/** Two columns side by side where the page has room for them; otherwise one after the other. */
export function Columns({ lead, children, weights = [1, 1] }: { lead: ReactNode; children: ReactNode; weights?: readonly [number, number] }) {
  return (
    <div className={styles.columns} style={{ '--a': `${weights[0]}fr`, '--b': `${weights[1]}fr` } as CSSProperties}>
      <div>{lead}</div>
      <div>{children}</div>
    </div>
  );
}

/** Whether the page has moved from its top. */
export function useScrolled(after = 8): boolean {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const read = () => setScrolled(window.scrollY > after);
    read();
    window.addEventListener('scroll', read, { passive: true });
    return () => window.removeEventListener('scroll', read);
  }, [after]);
  return scrolled;
}

/** Back to the page one came from; for a page opened by its address, to the one above it. */
export function useGoBack(up: To): () => void {
  const navigate = useNavigate();
  return () => {
    // The router numbers its pages. One opened by its address is the first, and still is after going on in its place.
    const { idx } = (window.history.state ?? {}) as { idx?: number };
    if (idx) void navigate(-1);
    else void navigate(up, { replace: true });
  };
}
