/**
 * Runs a sync, one at a time: asking for one while a sync is running makes it run once more
 * afterwards instead of starting a second one. Open tabs take turns.
 *
 * A sync sends and receives study progress (reviews, reading, exams), then brings the
 * courses up to date: joined or left courses, and new versions of the studied ones.
 */
import type { QueryClient } from '@tanstack/react-query';

import type { Db } from '@/db/database';
import { queryKeys } from '@/db/queries';
import { announce } from '@/db/tabs';
import { keepImages } from '@/features/content/images';
import { refreshCatalog } from '@/features/content/load';
import { syncCourses } from '@/features/content/sync';

import { SyncError, syncApi } from './api';
import { syncProgress } from './engine';
import { useSyncStore } from './store';

let running: Promise<void> | null = null;
let again = false;

export const isSyncing = () => running !== null;

export function runSync(db: Db, queryClient: QueryClient): Promise<void> {
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    do {
      again = false;
      await inTurn(() => syncOnce(db, queryClient));
    } while (again);
  })().finally(() => {
    running = null;
  });
  return running;
}

/** One tab at a time, where the browser can say so; syncing twice at once is safe, only wasteful. */
function inTurn(task: () => Promise<void>): Promise<void> {
  return navigator.locks ? navigator.locks.request('botany-sync', task) : task();
}

async function syncOnce(db: Db, queryClient: QueryClient): Promise<void> {
  const store = useSyncStore.getState();
  const account = store.account;
  if (!account) return;
  store.started();
  try {
    const disconnected = () => useSyncStore.getState().account !== account;
    const api = syncApi();
    const progress = await syncProgress(db, api, disconnected);
    if (disconnected()) return;
    if (progress.pulled > 0) {
      await queryClient.invalidateQueries({ queryKey: queryKeys.progress });
      announce('progress');
    }
    useSyncStore.getState().setPhase('courses');
    await syncCourses(db, api, disconnected);
    // Disconnected (or connected with another code) meanwhile: leave the new state alone.
    if (disconnected()) return;
    // Screens read the catalog themselves; queries built from it start over. The course list changes either way.
    const changed = await refreshCatalog(db);
    await queryClient.invalidateQueries(changed ? undefined : { queryKey: queryKeys.courses });
    announce('courses');
    useSyncStore.getState().succeeded(Date.now());
    void keepImages(db);
  } catch (e) {
    if (useSyncStore.getState().account !== account) return;
    const kind = e instanceof SyncError ? e.kind : 'server';
    if (kind !== 'offline') console.warn('Sync failed:', e instanceof Error ? e.message : String(e));
    useSyncStore.getState().failed(kind);
  }
}
