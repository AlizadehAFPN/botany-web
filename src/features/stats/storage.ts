/** Cross-feature statistics read straight from the progress stores. */
import type { Db } from '@/db/database';
import { dayKey } from '@/lib/format';

/** Local calendar days (YYYY-MM-DD) on which anything was studied, newest first. */
export async function loadActivityDays(db: Db, limit = 400): Promise<string[]> {
  const [logs, answers, chapters] = await Promise.all([db.getAll('review_log'), db.getAll('exam_answer'), db.getAll('chapter_progress')]);
  const days = new Set<string>();
  for (const l of logs) days.add(dayKey(l.reviewed_at));
  for (const a of answers) days.add(dayKey(a.answered_at));
  for (const c of chapters) if (c.completed_at !== null) days.add(dayKey(c.completed_at));
  return [...days].sort().reverse().slice(0, limit);
}

/** How many cards were reviewed on each local calendar day (YYYY-MM-DD) since `since`. */
export async function loadDailyReviewCounts(db: Db, since: number): Promise<Map<string, number>> {
  const counts = new Map<string, number>();
  for (const l of await db.getAllFromIndex('review_log', 'reviewed_at', IDBKeyRange.lowerBound(since))) {
    const day = dayKey(l.reviewed_at);
    counts.set(day, (counts.get(day) ?? 0) + 1);
  }
  return counts;
}
