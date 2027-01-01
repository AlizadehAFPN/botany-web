import { t } from '@/i18n/fa';
import { Pill, type IconName, type Tone } from '@/ui';

import type { ExamKind } from '../kinds';

/** The face of each kind of exam: the same icon and color wherever the kind is named. */
export const KIND_LOOK: Record<ExamKind, { icon: IconName; tone: Tone }> = {
  test: { icon: 'list', tone: 'info' },
  written: { icon: 'create-outline', tone: 'clay' },
  mixed: { icon: 'copy-outline', tone: 'neutral' },
};

/** «تستی» or «تشریحی», as a small label. */
export function KindPill({ kind, size }: { kind: ExamKind; size?: 'sm' | 'md' }) {
  const look = KIND_LOOK[kind];
  return (
    <Pill icon={look.icon} tone={look.tone} size={size}>
      {t.kinds.name[kind]}
    </Pill>
  );
}
