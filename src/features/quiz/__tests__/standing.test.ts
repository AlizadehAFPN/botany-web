import { describe, expect, it } from 'vitest';

import type { ExamUse } from '../kinds';
import { addMastery, gradesOf, isOfCourse, masteryOf, ofKind, type LastAnswer } from '../standing';
import type { AttemptSummary } from '../types';

function exam(id: string, finishedAt: number | null, score: number | null, use: ExamUse = 'mock', kind: AttemptSummary['kind'] = 'written'): AttemptSummary {
  return { id, title: id, mock: null, courseIds: ['c'], kind, use, startedAt: 0, finishedAt, score, correctCount: 0, total: 10, answeredCount: 0 };
}

describe('masteryOf', () => {
  it('counts known, weak and unseen questions; a skipped one was never answered', () => {
    const last = new Map<string, LastAnswer>([
      ['a', { outcome: 'correct', answeredAt: 1 }],
      ['b', { outcome: 'partial', answeredAt: 1 }],
      ['c', { outcome: 'wrong', answeredAt: 1 }],
      ['d', { outcome: 'skipped', answeredAt: 1 }],
      ['elsewhere', { outcome: 'correct', answeredAt: 1 }],
    ]);
    const mastery = masteryOf(['a', 'b', 'c', 'd', 'e'].map((id) => ({ id })), last);
    expect(mastery).toEqual({ known: 1, weak: 2, unseen: 2, total: 5 });
    expect(addMastery([mastery, mastery])).toEqual({ known: 2, weak: 4, unseen: 4, total: 10 });
  });
});

describe('gradesOf', () => {
  it('has nothing to say before the first exam', () => {
    expect(gradesOf([exam('open', null, null), exam('p', 1, 1, 'practice')])).toEqual({ count: 0, average: null, last: null, best: null, recent: [] });
  });

  it('leaves practice and repeated mistakes out', () => {
    const grades = gradesOf([exam('a', 1, 0.5), exam('b', 2, 0.9, 'custom'), exam('p', 3, 0, 'practice'), exam('r', 4, 0, 'retry')]);
    expect(grades).toMatchObject({ count: 2, last: 0.9, best: 0.9 });
    expect(grades.average).toBeCloseTo(0.7);
  });

  it('averages the latest five, and lists them oldest first', () => {
    const grades = gradesOf([1, 2, 3, 4, 5, 6].map((n) => exam(`e${n}`, n, n === 1 ? 1 : 0.5)));
    expect(grades.average).toBe(0.5);
    expect(grades.best).toBe(1);
    expect(grades.recent.map((r) => r.id)).toEqual(['e2', 'e3', 'e4', 'e5', 'e6']);
  });
});

describe('exams by course and kind', () => {
  it('keeps the two kinds apart; a mixed exam is neither', () => {
    const list = [exam('w', 1, 1), exam('t', 1, 1, 'mock', 'test'), exam('m', 1, 1, 'custom', 'mixed')];
    expect(ofKind(list, 'test').map((a) => a.id)).toEqual(['t']);
    expect(ofKind(list, 'written').map((a) => a.id)).toEqual(['w']);
    expect(isOfCourse(list[0], 'c')).toBe(true);
    expect(isOfCourse(list[0], 'd')).toBe(false);
  });
});
