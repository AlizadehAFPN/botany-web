/** A named pair of soft background and strong foreground, shared by pills, icon tiles and stat tiles. */
export type Tone = 'neutral' | 'primary' | 'accent' | 'clay' | 'success' | 'warning' | 'danger' | 'info' | 'lecture' | 'glass';

export const TONES: Record<Tone, { bg: string; fg: string }> = {
  neutral: { bg: 'var(--surface-muted)', fg: 'var(--text-muted)' },
  primary: { bg: 'var(--primary-soft)', fg: 'var(--primary)' },
  accent: { bg: 'var(--accent-soft)', fg: 'var(--accent)' },
  clay: { bg: 'var(--clay-soft)', fg: 'var(--clay)' },
  success: { bg: 'var(--success-soft)', fg: 'var(--success)' },
  warning: { bg: 'var(--warning-soft)', fg: 'var(--warning)' },
  danger: { bg: 'var(--danger-soft)', fg: 'var(--danger)' },
  info: { bg: 'var(--info-soft)', fg: 'var(--info)' },
  lecture: { bg: 'var(--lecture-soft)', fg: 'var(--lecture)' },
  /** Straight on the photograph. */
  glass: { bg: 'var(--glass)', fg: 'var(--on-scene)' },
};
