import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Navigate, Outlet, ScrollRestoration, useLocation } from 'react-router';

import { useCatalog } from '@/catalog/store';
import { useDb } from '@/db/database';
import { queryKeys } from '@/db/queries';
import { onAnnounced } from '@/db/tabs';
import { AskPanel } from '@/features/ask/components/AskPanel';
import { toggleAsk, useAskOpen } from '@/features/ask/focus';
import { refreshCatalog } from '@/features/content/load';
import { SearchPalette } from '@/features/search/components/SearchPalette';
import { useAutoSync } from '@/features/sync/auto';
import { useConnected } from '@/features/sync/store';
import { t } from '@/i18n/fa';
import { Button, ConfirmHost, cx, Icon, ToastHost } from '@/ui';
import { useMedia, usePhone } from '@/ui/media';
import { ImageViewerHost } from '@/ui/rich/ImageViewer';
import { useThemeOnPage } from '@/ui/theme/mode';

import { keyboardTaken } from './keyboard';
import { useBackButton } from './overlays';
import styles from './Root.module.css';
import { Scene } from './Scene';
import { Sidebar } from './Sidebar';
import { TabBar } from './TabBar';

/** Around every page: the forest, what can open over a page, and what keeps the site current. */
export function Root() {
  useThemeOnPage();
  useAutoSync();
  useOtherTabs();
  useBackButton();
  return (
    <>
      <Scene />
      <Outlet />
      <ImageViewerHost />
      <Notices />
      <ConfirmHost />
      <ToastHost />
      {/* A page opened anew starts at its top; the way back leads to where it was left. */}
      <ScrollRestoration getKey={({ pathname, key }) => pathname + key} />
    </>
  );
}

/** The pages one studies in: they need courses here, or a connection to bring them. */
export function Study() {
  const connected = useConnected();
  const catalog = useCatalog();
  const askOpen = useAskOpen();
  const roomForDock = useMedia('(min-width: 1280px)');
  useAskKey();
  if (!connected && catalog.courses.length === 0) return <Navigate to="/connect" replace />;
  return (
    <div className={cx(askOpen && roomForDock && styles.docked)}>
      <Outlet />
      <AskPanel />
      <SearchPalette />
    </div>
  );
}

/** The four pages the tab bar leads to on a phone. */
const MAIN = new Set(['/', '/library', '/exams', '/progress']);

/** A course's questions, and the parts they are in, follow one another in place: to the shell each of the two is one page. */
const pageOf = (pathname: string) => pathname.replace(/^(\/course\/[^/]+\/(?:question|practice))\/[^/]+$/, '$1/');

/** A page with the way to all the others beside it (or under it, on a phone). */
export function Shell() {
  const phone = usePhone();
  const { pathname } = useLocation();
  const askOpen = useAskOpen();
  const wide = useMedia('(min-width: 1140px)');
  const widest = useMedia('(min-width: 1640px)');
  // A chapter or a question is read with nothing beside it but the page's own tools.
  const reading = /^\/(chapter|course\/[^/]+\/question)\/[^/]+$/.test(pathname);
  const rail = !wide || reading || (askOpen && !widest);
  return (
    <div className={cx(styles.app, !phone && (rail ? styles.railed : styles.full))}>
      <a href="#page" className={styles.skip}>
        {t.shell.skip}
      </a>
      {phone ? null : <Sidebar rail={rail} />}
      <div id="page" tabIndex={-1} key={pageOf(pathname)}>
        <Outlet />
      </div>
      {phone && MAIN.has(pathname) ? <TabBar /> : null}
    </div>
  );
}

/** One thing at a time, without the way elsewhere: a review, an exam. */
export function Focused() {
  return (
    <div className={styles.app}>
      <Outlet />
    </div>
  );
}

/** A: ask about this page. By the key's place, so it works with a Persian keyboard as well. */
function useAskKey() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'KeyA' || e.shiftKey || keyboardTaken(e)) return;
      e.preventDefault();
      toggleAsk();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}

/** Another tab studied something, or brought a course: this one shows it too. */
function useOtherTabs() {
  const db = useDb();
  const queryClient = useQueryClient();
  useEffect(
    () =>
      onAnnounced((change) => {
        if (change === 'progress') void queryClient.invalidateQueries({ queryKey: queryKeys.progress });
        else void refreshCatalog(db).then((changed) => queryClient.invalidateQueries(changed ? undefined : { queryKey: queryKeys.courses }));
      }),
    [db, queryClient],
  );
}

/** The internet has gone, or a new version of the site is here. */
function Notices() {
  const [offline, setOffline] = useState(!navigator.onLine);
  const [updated, setUpdated] = useState(false);
  useEffect(() => {
    let timer = 0;
    const read = () => {
      clearTimeout(timer);
      setOffline(!navigator.onLine);
      if (!navigator.onLine) timer = window.setTimeout(() => setOffline(false), 6000);
    };
    window.addEventListener('online', read);
    window.addEventListener('offline', read);
    // The first worker takes over a page that had none: that is not a new version.
    const worker = navigator.serviceWorker as ServiceWorkerContainer | undefined;
    const had = !!worker?.controller;
    const changed = () => had && setUpdated(true);
    worker?.addEventListener('controllerchange', changed);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('online', read);
      window.removeEventListener('offline', read);
      worker?.removeEventListener('controllerchange', changed);
    };
  }, []);
  if (updated) {
    return (
      <div role="status" data-glass className={styles.notice}>
        <Icon name="sparkles" size={18} />
        {t.shell.updated}
        <Button size="sm" variant="onHero" onClick={() => location.reload()}>
          {t.shell.reload}
        </Button>
      </div>
    );
  }
  if (!offline) return null;
  return (
    <div role="status" data-glass className={styles.notice} style={{ paddingInlineEnd: 18 }}>
      <Icon name="cloud-offline-outline" size={18} />
      {t.shell.offline}
    </div>
  );
}
