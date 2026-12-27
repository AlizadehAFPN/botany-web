/**
 * Connects this browser with a sync code and brings everything that belongs to it: the gateway
 * checks the code, then a first sync fetches the progress and the courses.
 */
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { useDb } from '@/db/database';
import { claimLocalCourses } from '@/features/content/storage';
import { openSession, SyncError } from '@/features/sync/api';
import { normalizeSyncCode } from '@/features/sync/code';
import { runSync } from '@/features/sync/runner';
import { resetSyncMarkers } from '@/features/sync/storage';
import { useSyncStore } from '@/features/sync/store';
import { t } from '@/i18n/fa';

export type ConnectStage = 'code' | 'checking' | 'preparing' | 'failed' | 'ready';

export function useConnect() {
  const db = useDb();
  const queryClient = useQueryClient();
  const [stage, setStage] = useState<ConnectStage>('code');
  const [error, setError] = useState<string | null>(null);

  /** The first sync: everything that belongs to the code. */
  const prepare = async () => {
    setStage('preparing');
    await runSync(db, queryClient);
    const { status } = useSyncStore.getState();
    setStage(status === 'error' ? 'failed' : 'ready');
  };

  const connect = async (input: string) => {
    const code = normalizeSyncCode(input);
    if (!code) {
      setError(t.sync.errors.badFormat);
      return;
    }
    setStage('checking');
    setError(null);
    try {
      const account = await openSession(code);
      // Another account's marks do not hold for this one; what was studied here before goes along.
      await resetSyncMarkers(db);
      await claimLocalCourses(db);
      useSyncStore.getState().connect(account);
    } catch (e) {
      setError(t.sync.errors[e instanceof SyncError ? e.kind : 'server']);
      setStage('code');
      return;
    }
    await prepare();
  };

  return { stage, error, clearError: () => setError(null), connect, prepare };
}
