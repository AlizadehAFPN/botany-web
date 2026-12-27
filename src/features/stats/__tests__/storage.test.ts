import { beforeEach, describe, expect, it } from 'vitest';

import { scheduler } from '@/features/flashcards/scheduler';
import { recordReview } from '@/features/flashcards/storage';
import { dayKey } from '@/lib/format';
import type { Db } from '@/db/database';
import { openTestDatabase } from '@/test/database';

import { loadDailyReviewCounts } from '../storage';

let db: Db;
beforeEach(async () => {
  db = await openTestDatabase();
});

const DAY = 86_400_000;
const noon = new Date(2026, 11, 17, 12, 0).getTime();

function review(cardId: string, at: number) {
  return recordReview(db, {
    cardId,
    schedule: scheduler.review(null, 3, at),
    rating: 3,
    wasNew: false,
    reviewedAt: at,
    durationMs: null,
  });
}

describe('loadDailyReviewCounts', () => {
  it('counts the reviews of each local day since the given time', async () => {
    await review('a', noon);
    await review('b', noon + 1000);
    await review('a', noon + 2000);
    await review('c', noon - DAY);
    await review('old', noon - 30 * DAY);

    const counts = await loadDailyReviewCounts(db, noon - 2 * DAY);
    expect(Object.fromEntries(counts)).toEqual({ [dayKey(noon)]: 3, [dayKey(noon - DAY)]: 1 });
  });

  it('is empty before anything was reviewed', async () => {
    expect((await loadDailyReviewCounts(db, 0)).size).toBe(0);
  });
});
