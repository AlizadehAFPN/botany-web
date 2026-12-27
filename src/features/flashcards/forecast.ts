/**
 * The days ahead: how many cards each of them brings, as things stand now. Pure functions.
 *
 * A day's number is the one Today will show that morning if nothing changes until then:
 *
 * - `due`: reviews already scheduled for that calendar day. Cards that wait now belong to
 *   today and are in no other day.
 * - `fresh`: never-seen cards of chapters already marked read, let in at each course's daily
 *   pace (deadline.ts), taking today's share as introduced today.
 *
 * What it cannot know is left out: a card answered today comes back on one of these days, and
 * a chapter marked read brings its own cards. So the numbers only grow as one studies.
 */
import { calendarDaysBetween, localDayAt } from '@/lib/format';

import { finalReviewDays, newCardsQuota } from './deadline';
import { isDue } from './queue';
import type { CardSchedule } from './scheduler';

export const FORECAST_DAYS = 7;

export interface ForecastCourse {
  id: string;
  /** Never-seen cards of this course in chapters marked read. */
  unseen: number;
  /** How many of them today may still introduce. */
  leftToday: number;
  /** Local midnight of its exam, or null without a date. */
  examStart: number | null;
}

export interface ForecastDay {
  /** Calendar days from today: 1 is tomorrow. 0 only before the day's cards arrive (see below). */
  offset: number;
  /** The hour that day's cards arrive (8:00). */
  at: number;
  due: number;
  fresh: number;
  /** Courses whose exam is on this day. */
  exams: string[];
  /** One of the last review days before a course's exam, when the reviews left all gather. */
  finalReview: boolean;
}

export interface ForecastInput {
  cardIds: readonly string[];
  /** Each reviewed card's schedule, already kept before its exam (statesBeforeExams). */
  states: ReadonlyMap<string, CardSchedule>;
  courses: readonly ForecastCourse[];
  /** The daily setting: new cards per course. */
  perDay: number;
  now: number;
  days?: number;
}

/** New cards a course lets in on each of the `days` days after today. */
export function newCardsAhead({ unseen, leftToday, examStart }: ForecastCourse, perDay: number, now: number, days: number): number[] {
  let left = unseen - Math.min(unseen, Math.max(0, leftToday));
  return Array.from({ length: days }, (_, i) => {
    const quota = examStart === null ? perDay : newCardsQuota(left, examStart, localDayAt(now, i + 1), perDay);
    const fresh = Math.min(left, Math.max(0, quota));
    left -= fresh;
    return fresh;
  });
}

/**
 * `days` days in a row, from tomorrow. Between midnight and 8:00 the cards of the day that
 * has just begun are still to come and no other number shows them, so if there are any the
 * days start from today.
 */
export function reviewForecast({ cardIds, states, courses, perDay, now, days = FORECAST_DAYS }: ForecastInput): ForecastDay[] {
  const due = new Array<number>(days + 1).fill(0);
  for (const id of cardIds) {
    const schedule = states.get(id);
    if (!schedule || isDue(schedule, now)) continue;
    const offset = calendarDaysBetween(now, schedule.due);
    if (offset >= 0 && offset <= days) due[offset]++;
  }
  const ahead = courses.map((course) => newCardsAhead(course, perDay, now, days));
  const first = now < localDayAt(now, 0) && due[0] > 0 ? 0 : 1;
  return Array.from({ length: days }, (_, i) => {
    const offset = first + i;
    const at = localDayAt(now, offset);
    const exams = courses.filter((c) => c.examStart !== null && calendarDaysBetween(c.examStart, at) === 0).map((c) => c.id);
    return {
      offset,
      at,
      due: due[offset],
      // Today's new cards already wait in today's own number.
      fresh: offset === 0 ? 0 : ahead.reduce((sum, course) => sum + course[offset - 1], 0),
      exams,
      finalReview: courses.some((c) => c.examStart !== null && now < c.examStart && finalReviewDays(c.examStart).includes(at)),
    };
  });
}
