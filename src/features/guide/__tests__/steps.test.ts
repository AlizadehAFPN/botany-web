import { describe, expect, it } from 'vitest';

import { guideState, type GuideInput } from '../steps';

const input = (overrides: Partial<GuideInput> = {}): GuideInput => ({
  courses: 1,
  hasCards: true,
  hasQuestions: true,
  chaptersRead: 0,
  cardsReviewed: 0,
  examsFinished: 0,
  ...overrides,
});
const names = (i: GuideInput) => guideState(i).steps.map((s) => s.step);

describe('guideState', () => {
  it('shows all four steps before there is a course, and starts with adding one', () => {
    const empty = input({ courses: 0, hasCards: false, hasQuestions: false });
    expect(names(empty)).toEqual(['course', 'read', 'review', 'exam']);
    expect(guideState(empty)).toMatchObject({ next: 'course', done: 0 });
  });

  it('asks for a course first even when an earlier one left progress behind', () => {
    expect(guideState(input({ courses: 0, chaptersRead: 3, cardsReviewed: 9 })).next).toBe('course');
  });

  it('goes on step by step, whatever order they were done in', () => {
    expect(guideState(input()).next).toBe('read');
    expect(guideState(input({ chaptersRead: 1 })).next).toBe('review');
    expect(guideState(input({ examsFinished: 1 }))).toMatchObject({ next: 'read', done: 2 });
    expect(guideState(input({ chaptersRead: 1, cardsReviewed: 5, examsFinished: 1 })).next).toBeNull();
  });

  it('leaves out what the courses do not have', () => {
    expect(names(input({ hasCards: false }))).toEqual(['course', 'read', 'exam']);
    expect(names(input({ hasQuestions: false }))).toEqual(['course', 'read', 'review']);
  });
});
