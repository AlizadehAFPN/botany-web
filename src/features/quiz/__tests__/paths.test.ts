import { describe, expect, it } from 'vitest';

import { NO_FILTER, type QuestionList } from '../bank';
import { groupPath, newExamPath, practicePath, questionPath, readFilter, readList } from '../paths';

const paramsOf = (path: string) => new URL(path, 'http://here').searchParams;

describe('the addresses of a course\'s questions', () => {
  it('leave out what is as usual', () => {
    expect(practicePath('c')).toBe('/course/c/practice');
    expect(groupPath('c', 2)).toBe('/course/c/practice/2');
    expect(questionPath('c', 'q1')).toBe('/course/c/question/q1');
  });

  it('keep the filter, and the volume beside it', () => {
    for (const filter of [NO_FILTER, { nature: 'problem', priority: false }, { nature: 'explain', priority: true }] as const) {
      expect(readFilter(paramsOf(practicePath('c', filter)))).toEqual(filter);
      expect(readFilter(paramsOf(groupPath('c', 0, filter)))).toEqual(filter);
      const ofVolume = paramsOf(practicePath('c', filter, 'jozve'));
      expect(readFilter(ofVolume)).toEqual(filter);
      expect(ofVolume.get('volumeId')).toBe('jozve');
    }
  });

  it('keep the list a question is read in', () => {
    const lists: QuestionList[] = [
      { ...NO_FILTER, chapterId: 'c.atom', past: false },
      { ...NO_FILTER, chapterId: undefined, past: true },
      { nature: 'problem', priority: true, chapterId: undefined, past: false },
    ];
    for (const list of lists) expect(readList(paramsOf(questionPath('c', 'q1', list)))).toEqual(list);
  });

  it('are the whole list with nothing (or nonsense) in them', () => {
    expect(readList(new URLSearchParams())).toEqual({ ...NO_FILTER, chapterId: undefined, past: false });
    expect(readFilter(new URLSearchParams('nature=other&priority=yes'))).toEqual(NO_FILTER);
  });

  it('are read as the phone app writes them, and as the site wrote them before', () => {
    expect(readList(new URLSearchParams('nature=all&priority=0'))).toEqual({ ...NO_FILTER, chapterId: undefined, past: false });
    expect(readFilter(new URLSearchParams('kind=problem&priority=1'))).toEqual({ nature: 'problem', priority: true });
  });

  it('carry a scope to the page that builds an exam', () => {
    expect(paramsOf(newExamPath('book:c:jozve')).get('scope')).toBe('book:c:jozve');
  });
});
