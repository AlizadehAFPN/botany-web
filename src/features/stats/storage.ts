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

/** Average score (0..1) of the most recent finished exams, or null if there are none. */
export async function recentExamAverage(db: Db, count = 5): Promise<number | null> {
  const scores = (await db.getAll('exam_attempt'))
    .filter((a) => a.finished_at !== null)
    .sort((a, b) => b.finished_at! - a.finished_at!)
    .slice(0, count)
    .flatMap((a) => (a.score === null ? [] : [a.score]));
  return scores.length > 0 ? scores.reduce((sum, s) => sum + s, 0) / scores.length : null;
}
