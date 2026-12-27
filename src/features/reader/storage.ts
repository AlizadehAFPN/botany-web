/** Persistence for reading progress (store chapter_progress). */
import { write, type ChapterProgressRow, type Db } from '@/db/database';

export interface ChapterProgress {
  chapterId: string;
  openedAt: number | null;
  completedAt: number | null;
}

export async function loadChapterProgress(db: Db): Promise<Map<string, ChapterProgress>> {
  const rows = await db.getAll('chapter_progress');
  return new Map(
    rows.map((r) => [r.chapter_id, { chapterId: r.chapter_id, openedAt: r.opened_at, completedAt: r.completed_at }]),
  );
}

/** Changes some fields of a chapter's row, made first if it has none; what the server confirmed is left as it was. */
async function change(db: Db, chapterId: string, patch: Partial<ChapterProgressRow>): Promise<void> {
  await write(db, async (tx) => {
    const store = tx.objectStore('chapter_progress');
    const row: ChapterProgressRow = (await store.get(chapterId)) ?? {
      chapter_id: chapterId,
      opened_at: null,
      completed_at: null,
      completed_updated_at: null,
      synced_opened_at: null,
      synced_completed_updated_at: null,
    };
    await store.put({ ...row, ...patch });
  });
}

export function markChapterOpened(db: Db, chapterId: string, at: number): Promise<void> {
  return change(db, chapterId, { opened_at: at });
}

/** Marks (completed) or unmarks (null) a chapter as read. `changedAt` lets the latest change win across devices. */
export function setChapterCompleted(db: Db, chapterId: string, completedAt: number | null, changedAt: number): Promise<void> {
  return change(db, chapterId, { completed_at: completedAt, completed_updated_at: changedAt });
}
