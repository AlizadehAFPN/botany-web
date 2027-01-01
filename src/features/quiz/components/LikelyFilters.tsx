import type { OpenQuestion } from '@/catalog/types';
import { t } from '@/i18n/fa';
import { SegmentedControl, ToggleRow } from '@/ui';

import { isPriority, isProblem, type LikelyFilter } from '../likely';
import styles from './likely.module.css';

/** Which of these questions to show: problems or explanations, and only the ones to practise first. */
export function LikelyFilters({ questions, filter, onChange }: { questions: readonly OpenQuestion[]; filter: LikelyFilter; onChange: (filter: LikelyFilter) => void }) {
  const pool = filter.priority ? questions.filter(isPriority) : questions;
  const problems = pool.filter(isProblem).length;
  const { kinds, kindCount } = t.likely;
  return (
    <div className={styles.filters}>
      <SegmentedControl
        label={t.likely.kind}
        options={[
          { value: 'all', label: kindCount(kinds.all, pool.length) },
          { value: 'problem', label: kindCount(kinds.problem, problems) },
          { value: 'explain', label: kindCount(kinds.explain, pool.length - problems) },
        ]}
        value={filter.kind}
        onChange={(kind) => onChange({ ...filter, kind })}
      />
      <ToggleRow label={t.likely.priorityOnly} description={t.likely.priorityHint} value={filter.priority} onChange={(priority) => onChange({ ...filter, priority })} />
    </div>
  );
}
