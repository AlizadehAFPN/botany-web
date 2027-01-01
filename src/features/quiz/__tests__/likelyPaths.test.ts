import { describe, expect, it } from 'vitest';

import { NO_FILTER, type LikelyList } from '../likely';
import { likelyPartPath, likelyPath, likelyQuestionPath, readFilter, readList } from '../likelyPaths';

const paramsOf = (path: string) => new URL(path, 'http://here').searchParams;

describe('the addresses of the likely questions', () => {
  it('leaves out what is as usual', () => {
    expect(likelyPath('c', NO_FILTER)).toBe('/course/c/likely');
    expect(likelyPartPath('c', 2, NO_FILTER)).toBe('/course/c/likely/part/2');
    expect(likelyQuestionPath('c', 'q1', NO_FILTER)).toBe('/course/c/likely/q1');
  });

  it('keeps the filter', () => {
    for (const filter of [NO_FILTER, { kind: 'problem', priority: false }, { kind: 'explain', priority: true }] as const) {
      expect(readFilter(paramsOf(likelyPath('c', filter)))).toEqual(filter);
      expect(readFilter(paramsOf(likelyPartPath('c', 0, filter)))).toEqual(filter);
    }
  });

  it('keeps the list a question is read in', () => {
    const lists: LikelyList[] = [
      { ...NO_FILTER, chapterId: 'c.atom', past: false },
      { ...NO_FILTER, chapterId: undefined, past: true },
      { kind: 'problem', priority: true, chapterId: undefined, past: false },
    ];
    for (const list of lists) expect(readList(paramsOf(likelyQuestionPath('c', 'q1', list)))).toEqual(list);
  });

  it('reads an address with nothing (or nonsense) in it as the whole list', () => {
    expect(readList(new URLSearchParams())).toEqual({ ...NO_FILTER, chapterId: undefined, past: false });
    expect(readFilter(new URLSearchParams('kind=other&priority=yes'))).toEqual(NO_FILTER);
  });

  it('reads the addresses of the phone app', () => {
    expect(readList(new URLSearchParams('kind=all&priority=0'))).toEqual({ ...NO_FILTER, chapterId: undefined, past: false });
  });
});
