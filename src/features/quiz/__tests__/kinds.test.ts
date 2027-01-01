import { describe, expect, it } from 'vitest';

import { coursesOfChapters, examUse, isGraded, kindOfCourse, kindOfItems, subjectOf } from '../kinds';
import type { ExamConfig } from '../types';

const config = (overrides: Partial<ExamConfig>): ExamConfig => ({
  chapterIds: ['c.1', 'c.2'],
  count: 10,
  sources: { bank: true, cards: false },
  timeLimit: 0,
  feedback: 'immediate',
  seed: 1,
  ...overrides,
});

describe('the kind of an exam', () => {
  it('follows its course', () => {
    expect(kindOfCourse('persian')).toBe('test');
    expect(kindOfCourse('chemistry')).toBe('written');
  });

  it('follows its questions', () => {
    expect(kindOfItems(['choice', 'truefalse'])).toBe('test');
    expect(kindOfItems(['open'])).toBe('written');
    expect(kindOfItems(['open', 'choice'])).toBe('mixed');
    expect(kindOfItems([])).toBeNull();
  });
});

describe('coursesOfChapters', () => {
  it('reads the course from the chapter ids, each once', () => {
    expect(coursesOfChapters(['plant.jozve-1', 'plant.jozve-2', 'chem.a.b'])).toEqual(['plant', 'chem']);
    expect(coursesOfChapters(['odd', ''])).toEqual([]);
  });
});

describe('what an exam was taken for', () => {
  it('tells a mock, a practice, one of your own and a retry apart', () => {
    expect(examUse(config({ mock: 'likely:c', timeLimit: 60, feedback: 'end' }))).toBe('mock');
    expect(examUse(config({ questionIds: ['a'] }))).toBe('practice');
    expect(examUse(config({ focus: 'random' }))).toBe('custom');
    expect(examUse(config({ mock: 'likely:c', retryOf: 'e1' }))).toBe('retry');
  });

  it('takes the old quick quiz of a chapter for practice, but not one chapter picked in the builder', () => {
    expect(examUse(config({ chapterIds: ['c.1'] }))).toBe('practice');
    expect(examUse(config({ chapterIds: ['c.1'], focus: 'random' }))).toBe('custom');
  });

  it('grades only mocks and custom exams', () => {
    expect((['mock', 'custom', 'practice', 'retry'] as const).map(isGraded)).toEqual([true, true, false, false]);
  });
});

describe('subjectOf', () => {
  it('leaves only what the exam is about', () => {
    expect(subjectOf('تمرین: گازها')).toBe('گازها');
    expect(subjectOf('تکرار اشتباه‌ها: آزمون: گازها')).toBe('گازها');
    expect(subjectOf('امتحان آزمایشی — شیمی')).toBe('شیمی');
    expect(subjectOf('گازها: قانون بویل')).toBe('گازها: قانون بویل');
  });
});
