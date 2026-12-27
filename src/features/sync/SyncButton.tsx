import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';

import { useDb } from '@/db/database';
import { t } from '@/i18n/fa';
import { haptics } from '@/lib/haptics';
import { IconButton } from '@/ui';

import { runSync } from './runner';
import { useConnected, useSyncStore } from './store';

/** Starts a sync from a button: whether one is running, and for a moment afterwards that it went through. */
export function useSyncNow() {
  const db = useDb();
  const queryClient = useQueryClient();
  const status = useSyncStore((s) => s.status);
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (!done) return;
    const timer = setTimeout(() => setDone(false), 2500);
    return () => clearTimeout(timer);
  }, [done]);
  const sync = () => {
    haptics.tap();
    void runSync(db, queryClient).then(() => {
      if (useSyncStore.getState().status !== 'idle') return;
      haptics.success();
      setDone(true);
    });
  };
  return { sync, syncing: status === 'syncing', failed: status === 'error', done };
}

/** Sync, one tap from every main page. Not connected, or after a failed sync, it opens the sync page. */
export function SyncButton() {
  const connected = useConnected();
  const { sync, syncing, failed, done } = useSyncNow();
  if (!connected) return <IconButton icon="cloud-offline-outline" label={t.sync.buttonConnect} to="/sync" color="var(--text-muted)" />;
  if (failed) return <IconButton icon="sync" label={t.sync.buttonError} badge to="/sync" />;
  if (done) return <IconButton icon="checkmark" label={t.sync.buttonSync} color="var(--success)" to="/sync" />;
  return <IconButton icon="sync" label={t.sync.buttonSync} busy={syncing} onClick={sync} />;
}
