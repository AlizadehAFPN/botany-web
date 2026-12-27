/**
 * Whether this browser is connected, and how sync stands. The sync code itself is not here: it
 * stays in a cookie only the gateway reads. The account's fingerprint and the last sync time are
 * kept in the browser, like the other settings; the status lives in memory.
 */
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import type { SyncErrorKind } from './api';

export type SyncStatus = 'idle' | 'syncing' | 'error';
/** What a running sync is doing: study progress first, then courses. */
export type SyncPhase = 'progress' | 'courses';

interface SyncStore {
  /** A fingerprint of the sync code this browser is connected with, or null when it is not. */
  account: string | null;
  lastSyncedAt: number | null;
  status: SyncStatus;
  phase: SyncPhase;
  error: SyncErrorKind | null;
  connect: (account: string) => void;
  disconnect: () => void;
  started: () => void;
  setPhase: (phase: SyncPhase) => void;
  succeeded: (at: number) => void;
  failed: (error: SyncErrorKind) => void;
}

export const useSyncStore = create<SyncStore>()(
  persist(
    (set) => ({
      account: null,
      lastSyncedAt: null,
      status: 'idle',
      phase: 'progress',
      error: null,
      connect: (account) => set({ account, lastSyncedAt: null, status: 'idle', error: null }),
      disconnect: () => set({ account: null, lastSyncedAt: null, status: 'idle', error: null }),
      started: () => set({ status: 'syncing', phase: 'progress' }),
      setPhase: (phase) => set({ phase }),
      succeeded: (at) => set({ status: 'idle', error: null, lastSyncedAt: at }),
      failed: (error) => set({ status: 'error', error }),
    }),
    {
      name: 'botany.sync',
      version: 1,
      partialize: ({ account, lastSyncedAt }) => ({ account, lastSyncedAt }),
    },
  ),
);

export function useConnected(): boolean {
  return useSyncStore((s) => s.account !== null);
}
