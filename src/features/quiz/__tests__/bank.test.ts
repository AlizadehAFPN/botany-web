/** A course's questions in groups and what is asked of them, on a small made-up course. With the real ones: bank.course.test.ts. */
import { describe, expect, it } from 'vitest';

import { Catalog } from '@/catalog/catalog';
import type { CourseSnapshot } from '@/catalog/snapshot';
import type { ChoiceQuestion, OpenQuestion, Question } from '@/catalog/types';

import { LIKELY_TAG, NO_FILTER, PAST_TAG, practiceConfig, PRIORITY_TAG, PROBLEM_TAG, questionList, questionSources, type QuestionList } from '../bank';
import { examUse } from '../kinds';
import { buildExamItems } from '../materialize';
import { mockConfig, mockPlans } from '../mock';
import { askedIn, type LastAnswers } from '../standing';

const NONE: LastAnswers = new Map();

const ids = (questions: readonly Question[]) => questions.map((q) => q.id);

function question(id: string, tags: string[] = [], chapterId = 'c.1'): OpenQuestion {
  return { id, courseId: 'c', chapterId, type: 'open', prompt: [], answer: [], explanation: [], tags: [LIKELY_TAG, ...tags] };
}

/** A course, from its chapters with their questions and its parts. */
function course(id: string, chapters: Record<string, Question[]>, parts: [title: string, chapterIds: string[]][]): CourseSnapshot {
  const chapterIds = Object.keys(chapters);
  return {
    format: 1,
    schemaVersion: 3,
    courseId: id,
    version: 1,
    publishedAt: 0,
    contentHash: id,
    course: { id, kind: 'course', title: id, description: [], chapterIds, parts: parts.map(([title, of]) => ({ title, chapterIds: of })) },
    chapters: chapterIds.map((chapterId, i) => ({
      id: chapterId,
      courseId: id,
      title: chapterId,
      number: i + 1,
      summary: [],
      cardIds: [],
      questionIds: ids(chapters[chapterId]),
    })),
    cards: [],
    questions: Object.values(chapters).flat(),
    figures: {},
    images: {},
  };
}

const plain: OpenQuestion = { ...question('plain'), tags: [] };
const choice: ChoiceQuestion = { ...question('choice'), type: 'choice', options: [[], []], correct: [0], shuffle: true };
const inSmall = (id: string, chapterId: string): OpenQuestion => ({ ...plain, id, courseId: 'small', chapterId });
const catalog = new Catalog([
  course(
    'c',
    {
      'c.1': [plain, question('a', [PROBLEM_TAG]), choice, question('b', [PRIORITY_TAG])],
      'c.2': [question('c', [PROBLEM_TAG, PRIORITY_TAG, PAST_TAG], 'c.2')],
      'c.3': [{ ...plain, id: 'plain-2', chapterId: 'c.3' }],
      'c.4': [question('d', [], 'c.4')],
    },
    [
      ['یک', ['c.1', 'c.2']],
      ['دو', ['c.3']],
      ['سه', ['c.4']],
    ],
  ),
  course('small', { 'small.1': [inSmall('s1', 'small.1'), inSmall('s2', 'small.1')], 'small.2': [], 'small.3': [inSmall('s3', 'small.3')] }, []),
  course('empty', { 'empty.1': [] }, []),
]);

const groupsOf = (courseId: string) => questionSources(catalog, courseId).flatMap((source) => source.groups);

describe('the questions of a course, in groups', () => {
  it('are the written ones of a written course, whether tagged or not, in content order', () => {
    expect(ids(askedIn(catalog, ['c.1', 'c.2', 'c.3', 'c.4']))).toEqual(['plain', 'a', 'b', 'c', 'plain-2', 'd']);
  });

  it('come part by part where there are parts', () => {
    expect(groupsOf('c').map((group) => [group.title, group.caption, ids(group.questions)])).toEqual([
      ['یک', null, ['plain', 'a', 'b', 'c']],
      ['دو', null, ['plain-2']],
      ['سه', null, ['d']],
    ]);
    expect(groupsOf('c')[0].chapters.map(({ chapter, questions }) => [chapter.id, ids(questions)])).toEqual([
      ['c.1', ['plain', 'a', 'b']],
      ['c.2', ['c']],
    ]);
  });

  it('come chapter by chapter where there is one part, without the chapters that have none', () => {
    const groups = groupsOf('small');
    expect(groups.map((group) => [group.key, ids(group.questions)])).toEqual([
      ['small.1', ['s1', 's2']],
      ['small.3', ['s3']],
    ]);
    expect(groups.every((group) => group.caption !== null)).toBe(true);
  });

  it('are none for a course without questions, or one that is not here', () => {
    expect(questionSources(catalog, 'empty')).toEqual([]);
    expect(questionSources(catalog, 'no-such-course')).toEqual([]);
  });

  it('are listed by nature, by importance, by chapter and as the past ones', () => {
    const list = (of: Partial<QuestionList>) => ids(questionList(catalog, 'c', { ...NO_FILTER, ...of }));
    expect(list({})).toEqual(['plain', 'a', 'b', 'c', 'plain-2', 'd']);
    expect(list({ nature: 'problem' })).toEqual(['a', 'c']);
    expect(list({ nature: 'explain' })).toEqual(['plain', 'b', 'plain-2', 'd']);
    expect(list({ priority: true })).toEqual(['b', 'c']);
    expect(list({ nature: 'problem', priority: true })).toEqual(['c']);
    expect(list({ past: true })).toEqual(['c']);
    expect(list({ chapterId: 'c.1' })).toEqual(['plain', 'a', 'b']);
  });
});

describe('the exams made of them', () => {
  const all = askedIn(catalog, ['c.1', 'c.2', 'c.4']);

  it('practise exactly the picked questions, in their order, without a clock', () => {
    const config = practiceConfig([all[4], all[0], all[2]]);
    expect(config).toMatchObject({ count: 3, timeLimit: 0, feedback: 'immediate', chapterIds: ['c.4', 'c.1'] });
    expect(config.mock).toBeUndefined();
    expect(examUse(config)).toBe('practice');
    expect(buildExamItems(catalog, config).map((item) => item.sourceId)).toEqual(['d', 'plain', 'b']);
  });

  it('are the same on the phone and here: the questions come from the config, not from the seed', () => {
    // As it arrives from the phone, where it was made.
    const config = { ...JSON.parse(JSON.stringify(practiceConfig([all[1], all[3]]))), seed: 12345 };
    expect(buildExamItems(catalog, config).map((item) => item.sourceId)).toEqual(['a', 'c']);
  });

  it('leave out a question that is no longer in the content', () => {
    expect(buildExamItems(catalog, practiceConfig([question('gone'), all[1]])).map((item) => item.sourceId)).toEqual(['a']);
  });

  it('make a mock exam of everything there is when that is less than an exam', () => {
    const plans = mockPlans(catalog, 'c', new Map())!;
    expect(plans.all).toMatchObject({ count: 6, minutes: 36 });
    const config = mockConfig(plans.all, plans.mark, NONE, 7);
    expect(config).toMatchObject({ timeLimit: 36, feedback: 'end', mock: 'course:c' });
    expect([...config.questionIds!].sort()).toEqual(['a', 'b', 'c', 'd', 'plain', 'plain-2']);
  });
});
