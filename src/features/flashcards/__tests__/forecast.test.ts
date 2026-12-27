import { describe, expect, it } from 'vitest';

import { calendarDaysBetween } from '@/lib/format';

import { finalReviewDays, MIN_NEW_PER_DAY } from '../deadline';
import { newCardsAhead, reviewForecast, type ForecastCourse } from '../forecast';
import { countCards } from '../queue';
import type { CardSchedule } from '../scheduler';

// Sunday 27 December 2026, 10:00.
const now = new Date(2026, 11, 27, 10, 0).getTime();
const at = (days: number, hour = 8, minute = 0) => new Date(2026, 11, 27 + days, hour, minute).getTime();

function review(due: number): CardSchedule {
  return { due, reps: 2, lapses: 0, lastReview: at(-3), scheduler: 'fsrs', data: { state: 2 } };
}
function learning(due: number): CardSchedule {
  return { ...review(due), data: { state: 1 } };
}
const course = (over: Partial<ForecastCourse> = {}): ForecastCourse => ({ id: 'plant', unseen: 0, leftToday: 0, examStart: null, ...over });

function forecast(states: Record<string, CardSchedule>, over: { courses?: ForecastCourse[]; perDay?: number; now?: number } = {}) {
  return reviewForecast({
    cardIds: Object.keys(states),
    states: new Map(Object.entries(states)),
    courses: over.courses ?? [],
    perDay: over.perDay ?? 100,
    now: over.now ?? now,
  });
}

describe('reviewForecast', () => {
  it('counts each scheduled card on its own day, for the seven days after today', () => {
    const days = forecast({ a: review(at(1)), b: review(at(1)), c: review(at(3)), d: review(at(7)), later: review(at(8)) });
    expect(days.map((d) => d.offset)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(days.map((d) => d.due)).toEqual([2, 0, 1, 0, 0, 0, 1]);
    expect(days[0].at).toBe(at(1));
  });

  it('leaves out the cards that wait now, and those of today', () => {
    const days = forecast({ overdue: review(at(-2)), today: review(at(0)), soon: learning(at(0, 10, 10)), tonight: learning(at(0, 23)) });
    expect(days.map((d) => d.due)).toEqual([0, 0, 0, 0, 0, 0, 0]);
  });

  it('counts only the cards of the library', () => {
    const states = new Map([['elsewhere', review(at(1))]]);
    expect(reviewForecast({ cardIds: ['a'], states, courses: [], perDay: 100, now })[0].due).toBe(0);
  });

  it('starts from today while its cards are still to come, after midnight', () => {
    const night = at(0, 1);
    const states = { a: review(at(0)), b: review(at(1)) };
    const days = forecast(states, { now: night, courses: [course({ unseen: 5, leftToday: 0 })] });
    expect(days.map((d) => d.offset)).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(days[0]).toMatchObject({ due: 1, fresh: 0 });
    expect(days[1]).toMatchObject({ due: 1, fresh: 5 });
    // With nothing to come this morning, tomorrow is first as usual.
    expect(forecast({ b: review(at(1)) }, { now: night })[0].offset).toBe(1);
  });

  it('says what Today will count that morning, if the cards before it are done', () => {
    const states = { a: review(at(1)), b: review(at(2)), c: review(at(2)), d: review(at(5)) };
    const days = forecast(states);
    const left = new Map(Object.entries(states).filter(([, s]) => calendarDaysBetween(now, s.due) >= 2));
    expect(days[1].due).toBe(countCards(Object.keys(states), left, at(2, 9)).due);
  });

  it('marks the exam and the final review days before it', () => {
    const examStart = at(6, 0);
    const days = forecast({}, { courses: [course({ examStart })] });
    expect(days.filter((d) => d.exams.includes('plant')).map((d) => d.offset)).toEqual([6]);
    const finals = finalReviewDays(examStart).map((t) => calendarDaysBetween(now, t));
    expect(days.filter((d) => d.finalReview).map((d) => d.offset)).toEqual(finals);
  });

  it('adds up the new cards of every course', () => {
    const days = forecast({}, { perDay: 10, courses: [course({ unseen: 25, leftToday: 10 }), course({ id: 'chem', unseen: 4 })] });
    expect(days.map((d) => d.fresh)).toEqual([14, 5, 0, 0, 0, 0, 0]);
  });
});

describe('newCardsAhead', () => {
  it('goes on at the daily pace after today\'s share, until none are left', () => {
    expect(newCardsAhead(course({ unseen: 45, leftToday: 20 }), 20, now, 4)).toEqual([20, 5, 0, 0]);
  });

  it('brings none while today takes them all, or without any', () => {
    expect(newCardsAhead(course({ unseen: 12, leftToday: 30 }), 30, now, 2)).toEqual([0, 0]);
    expect(newCardsAhead(course(), 30, now, 2)).toEqual([0, 0]);
  });

  it('keeps the pace of a course with an exam', () => {
    const examStart = new Date(2027, 0, 18).getTime();
    // 28 December to 11 January: 14 days to introduce 560 cards in.
    expect(newCardsAhead(course({ unseen: 560, examStart }), 100, now, 3)).toEqual([40, 40, 40]);
    expect(newCardsAhead(course({ unseen: 50, examStart }), 100, now, 3)).toEqual([MIN_NEW_PER_DAY, 20, 0]);
  });
});
