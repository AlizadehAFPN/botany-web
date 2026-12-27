/**
 * Keeps this browser in step with the server by itself: when the site opens, on coming back to it,
 * when the internet returns, and soon after something was studied. The phone app syncs only when
 * its button is tapped; a page can be closed at any moment, so here nothing waits for a button.
 */
import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

import { useDb } from '@/db/database';

import { isSyncing, runSync } from './runner';
import { hasLocalChanges } from './storage';
import { useSyncStore } from './store';

/** How often it looks for something to send. */
const LOOK_EVERY = 30_000;
/** Coming back after this long, the phone may have studied meanwhile. */
const STALE_AFTER = 5 * 60_000;

export function useAutoSync() {
  const db = useDb();
  const queryClient = useQueryClient();
  const account = useSyncStore((s) => s.account);
  useEffect(() => {
    if (!account) return;
    const sync = () => {
      const { status, error } = useSyncStore.getState();
      // A code the server refuses stays refused: that needs the user, on the sync page.
      if (status === 'error' && error === 'invalid_code') return;
      if (navigator.onLine) void runSync(db, queryClient);
    };
    const syncChanges = async () => {
      if (!isSyncing() && (await hasLocalChanges(db))) sync();
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') void syncChanges();
      else if (Date.now() - (useSyncStore.getState().lastSyncedAt ?? 0) > STALE_AFTER) sync();
    };
    if (!isSyncing() && Date.now() - (useSyncStore.getState().lastSyncedAt ?? 0) > 20_000) sync();
    const timer = setInterval(() => void syncChanges(), LOOK_EVERY);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('online', sync);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('online', sync);
    };
  }, [db, queryClient, account]);
}
