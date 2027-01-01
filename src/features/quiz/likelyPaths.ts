/**
 * The addresses of «سوالات امتحانی». What a question is read among (a chapter's questions, the past
 * ones, or the list as it was filtered) goes along in the address, so a question opened again, in a
 * new tab or with the back button, still has the same questions before and after it. Pure.
 */
import type { LikelyFilter, LikelyKind, LikelyList } from './likely';

const KINDS: readonly LikelyKind[] = ['all', 'problem', 'explain'];

/** A list as it stands in an address. What is as usual is left out. */
function queryOf({ chapterId, past, kind, priority }: LikelyList): string {
  const params = new URLSearchParams();
  if (chapterId) params.set('chapterId', chapterId);
  else if (past) params.set('past', '1');
  else {
    if (kind !== 'all') params.set('kind', kind);
    if (priority) params.set('priority', '1');
  }
  return params.size > 0 ? `?${params}` : '';
}

export function readFilter(params: URLSearchParams): LikelyFilter {
  const kind = KINDS.find((one) => one === params.get('kind')) ?? 'all';
  return { kind, priority: params.get('priority') === '1' };
}

export function readList(params: URLSearchParams): LikelyList {
  return { ...readFilter(params), chapterId: params.get('chapterId') ?? undefined, past: params.get('past') === '1' };
}

export const likelyPath = (courseId: string, filter: LikelyFilter) => `/course/${courseId}/likely${queryOf(filter)}`;

/** `index`: the part's place among all the parts that have such questions, whatever the filter. */
export const likelyPartPath = (courseId: string, index: number, filter: LikelyFilter) => `/course/${courseId}/likely/part/${index}${queryOf(filter)}`;

export const likelyQuestionPath = (courseId: string, questionId: string, list: LikelyList) => `/course/${courseId}/likely/${questionId}${queryOf(list)}`;
