import type { Question } from '@/catalog/types';
import { t } from '@/i18n/fa';
import { SegmentedControl, ToggleRow } from '@/ui';

import { isPriority, isProblem, type QuestionFilter } from '../bank';
import styles from './questions.module.css';

/** Whether the questions' tags tell them apart: without, there is nothing to choose by. */
export const canFilter = (questions: readonly Question[]): boolean => questions.some((q) => isProblem(q) || isPriority(q));

/** Which of these questions to show: problems or explanations, and only the ones to practise first. What their tags do not tell apart is not offered. */
export function QuestionFilters({ questions, filter, onChange }: { questions: readonly Question[]; filter: QuestionFilter; onChange: (filter: QuestionFilter) => void }) {
  const pool = filter.priority ? questions.filter(isPriority) : questions;
  const problems = pool.filter(isProblem).length;
  const { nature, natureCount } = t.practice;
  return (
    <div className={styles.filters}>
      {questions.some(isProblem) ? (
        <SegmentedControl
          label={t.practice.natureLabel}
          options={[
            { value: 'all', label: natureCount(nature.all, pool.length) },
            { value: 'problem', label: natureCount(nature.problem, problems) },
            { value: 'explain', label: natureCount(nature.explain, pool.length - problems) },
          ]}
          value={filter.nature}
          onChange={(value) => onChange({ ...filter, nature: value })}
        />
      ) : null}
      {questions.some(isPriority) ? (
        <ToggleRow label={t.practice.priorityOnly} description={t.practice.priorityHint} value={filter.priority} onChange={(priority) => onChange({ ...filter, priority })} />
      ) : null}
    </div>
  );
}
