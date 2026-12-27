/** Persistence for flashcard progress (stores card_state and review_log). */
import { parseJson, randomUid, write, type Db } from '@/db/database';

import type { CardSchedule, Rating } from './scheduler';

export async function loadCardStates(db: Db): Promise<Map<string, CardSchedule>> {
  const rows = await db.getAll('card_state');
  return new Map(
    rows.map((r) => [
      r.card_id,
      {
        due: r.due,
        reps: r.reps,
        lapses: r.lapses,
        lastReview: r.last_review,
        scheduler: r.scheduler,
        data: parseJson<unknown>(r.data, {}),
      },
    ]),
  );
}

export interface ReviewRecord {
  cardId: string;
  schedule: CardSchedule;
  rating: Rating;
  wasNew: boolean;
  reviewedAt: number;
  durationMs: number | null;
}

export async function recordReview(db: Db, r: ReviewRecord): Promise<void> {
  await write(db, async (tx) => {
    const cards = tx.objectStore('card_state');
    const before = await cards.get(r.cardId);
    await cards.put({
      card_id: r.cardId,
      due: r.schedule.due,
      scheduler: r.schedule.scheduler,
      data: JSON.stringify(r.schedule.data),
      reps: r.schedule.reps,
      lapses: r.schedule.lapses,
      last_review: r.schedule.lastReview,
      synced_last_review: before?.synced_last_review ?? null,
    });
    await tx.objectStore('review_log').put({
      uid: randomUid(),
      card_id: r.cardId,
      rating: r.rating,
      was_new: r.wasNew ? 1 : 0,
      reviewed_at: r.reviewedAt,
      duration_ms: r.durationMs,
      synced: 0,
    });
  });
}

const logsSince = (db: Db, since: number) => db.getAllFromIndex('review_log', 'reviewed_at', IDBKeyRange.lowerBound(since));

/** Ids of the cards seen for the first time since `since` (one per first review), from any device. */
export async function newCardIdsSince(db: Db, since: number): Promise<string[]> {
  return (await logsSince(db, since)).filter((r) => r.was_new === 1).map((r) => r.card_id);
}

export interface ReviewStats {
  reviews: number;
  newCards: number;
  /** Answers rated good or easy. */
  remembered: number;
}

export async function reviewStatsSince(db: Db, since: number): Promise<ReviewStats> {
  const logs = await logsSince(db, since);
  return {
    reviews: logs.length,
    newCards: logs.reduce((n, r) => n + r.was_new, 0),
    remembered: logs.filter((r) => r.rating >= 3).length,
  };
}
