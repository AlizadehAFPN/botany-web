/**
 * One sync of the progress: send this browser's unconfirmed changes, then download everything
 * newer than the pull cursor. Safe to interrupt at any point; the next sync picks up where it stopped.
 */
import { write, type Db, type WriteTx } from '@/db/database';

import { applyRemote, collectLocalChanges, getPullCursor, markExamsSynced, markLogsSynced, setPullCursor } from './storage';
import { changeCount, type SyncApi } from './types';

/** Rows per push (exams count as rows too). The server accepts at most 500. */
const PUSH_LIMIT = 400;
/** Guards against a loop that never settles (e.g. the user reviewing nonstop during a long first sync). */
const MAX_ROUNDS = 200;

export interface SyncResult {
  /** Rows sent. */
  pushed: number;
  /** Rows received (including this browser's own changes coming back once). */
  pulled: number;
}

/**
 * `stopped` is checked before every write, so a sync still running when the user
 * disconnects or resets their progress cannot write anything afterwards.
 */
export async function syncProgress(db: Db, api: SyncApi, stopped: () => boolean = () => false): Promise<SyncResult> {
  let pushed = 0;
  for (let round = 0; round < MAX_ROUNDS; round++) {
    const changes = await collectLocalChanges(db, PUSH_LIMIT);
    if (changeCount(changes) === 0) break;
    const confirmed = await api.push(changes);
    const wrote = await writeUnlessStopped(db, stopped, async (tx) => {
      await markLogsSynced(
        tx,
        changes.logs.map((l) => l.uid),
      );
      await markExamsSynced(tx, changes);
      await applyRemote(tx, confirmed);
    });
    if (!wrote) return { pushed, pulled: 0 };
    pushed += changeCount(changes);
  }

  let pulled = 0;
  let cursor = await getPullCursor(db);
  for (let round = 0; round < MAX_ROUNDS; round++) {
    const page = await api.pull(cursor);
    const wrote = await writeUnlessStopped(db, stopped, async (tx) => {
      await applyRemote(tx, page);
      await setPullCursor(tx, page.cursor);
    });
    if (!wrote) break;
    pulled += changeCount(page);
    cursor = page.cursor;
    if (!page.more) break;
  }
  return { pushed, pulled };
}

/**
 * Checks `stopped` once the write has its turn (writes queue up behind each other), so it cannot
 * change between the check and the write. Returns whether it wrote.
 */
export function writeUnlessStopped(db: Db, stopped: () => boolean, task: (tx: WriteTx) => Promise<void>): Promise<boolean> {
  return write(db, async (tx) => {
    await tx.objectStore('sync_state').count();
    if (stopped()) return false;
    await task(tx);
    return true;
  });
}
