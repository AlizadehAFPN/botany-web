import { ProgressBar, Text } from '@/ui';

import styles from './progress.module.css';

/** One side of a course's progress: what it is, how far it has come, and the same as a bar. */
export const Line = ({ label, value, ratio, color }: { label: string; value: string; ratio: number; color: string }) => (
  <div className={styles.progressLine}>
    <div>
      <Text variant="label" weight="semibold" bidi>
        {label}
      </Text>
      <Text variant="caption" color="muted">
        {value}
      </Text>
    </div>
    <ProgressBar value={ratio} color={color} height={7} label={label} />
  </div>
);
