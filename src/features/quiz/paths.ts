/**
 * The addresses of a course's exams and of its questions. What a question is read among (a
 * chapter's questions, the past ones, or the list as it was filtered) goes along in the address,
 * so a question opened again, in a new tab or with the back button, still has the same questions
 * before and after it. Pure.
 */
import { NO_FILTER, type QuestionFilter, type QuestionList, type QuestionNature } from './bank';

const NATURES: readonly QuestionNature[] = ['all', 'problem', 'explain'];

const withQuery = (path: string, params: URLSearchParams) => (params.size > 0 ? `${path}?${params}` : path);

/** A list as it stands in an address. What is as usual is left out. */
function queryOf({ chapterId, past, nature, priority }: QuestionList): URLSearchParams {
  const params = new URLSearchParams();
  if (chapterId) params.set('chapterId', chapterId);
  else if (past) params.set('past', '1');
  else {
    if (nature !== 'all') params.set('nature', nature);
    if (priority) params.set('priority', '1');
  }
  return params;
}

export function readFilter(params: URLSearchParams): QuestionFilter {
  // `kind`: what it was called in the addresses of «سوالات امتحانی».
  const wanted = params.get('nature') ?? params.get('kind');
  return { nature: NATURES.find((one) => one === wanted) ?? 'all', priority: params.get('priority') === '1' };
}

export function readList(params: URLSearchParams): QuestionList {
  return { ...readFilter(params), chapterId: params.get('chapterId') ?? undefined, past: params.get('past') === '1' };
}

/** A course's exams: the mock exam, practice, an exam of one's own, and the results. */
export const courseExamsPath = (courseId: string) => `/course/${courseId}/exams`;

/** A course's questions, to practise or to read. `volumeId`: only those of one volume. */
export function practicePath(courseId: string, filter: QuestionFilter = NO_FILTER, volumeId?: string): string {
  const params = queryOf(filter);
  if (volumeId) params.set('volumeId', volumeId);
  return withQuery(`/course/${courseId}/practice`, params);
}

/** `index`: the group's place among all the groups of the course, whatever the filter. */
export const groupPath = (courseId: string, index: number, filter: QuestionFilter = NO_FILTER) => withQuery(`/course/${courseId}/practice/${index}`, queryOf(filter));

export const questionPath = (courseId: string, questionId: string, list: QuestionList = NO_FILTER) => withQuery(`/course/${courseId}/question/${questionId}`, queryOf(list));

export const chapterQuestionsPath = (chapterId: string) => `/chapter/${chapterId}/questions`;

/** Builds an exam from a scope (catalog/scope.ts), encoded. */
export const newExamPath = (scope: string) => `/exam/new?scope=${encodeURIComponent(scope)}`;
