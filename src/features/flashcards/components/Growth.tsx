import { t } from '@/i18n/fa';
import { faDigits, faPercent } from '@/lib/format';
import { Glyph, Text, type GlyphName } from '@/ui';

import type { GrowthCounts } from '../growth';
import type { RecallEstimate } from '../recall';
import styles from '@/features/library/components/library.module.css';

/** How far a set of cards has grown, as one bar in three parts (learned, being learned, never seen) with the three numbers under it. */
export function GrowthBar({ counts, tint = 'var(--primary)' }: { counts: GrowthCounts; tint?: string }) {
  const stages: { key: string; glyph: GlyphName; label: string; value: number; color: string; mark?: string }[] = [
    { key: 'grown', glyph: 'tree', label: t.growth.grown, value: counts.grown, color: tint },
    { key: 'sprout', glyph: 'sprout', label: t.growth.sprout, value: counts.sprout, color: 'var(--accent-bright)' },
    { key: 'seed', glyph: 'seed', label: t.growth.seed, value: counts.seed, color: 'var(--border-strong)', mark: 'var(--text-faint)' },
  ];
  return (
    <div className="col" style={{ gap: 14 }}>
      <div role="progressbar" aria-label={t.growth.grown} aria-valuemin={0} aria-valuemax={counts.total} aria-valuenow={counts.grown} className={styles.growth}>
        {stages.map((stage) => (stage.value > 0 ? <span key={stage.key} style={{ flex: stage.value, background: stage.color }} title={`${stage.label}: ${faDigits(stage.value)}`} /> : null))}
      </div>
      <div className={styles.stages}>
        {stages.map((stage) => (
          <div key={stage.key}>
            <Value glyph={stage.glyph} color={stage.mark ?? stage.color} value={faDigits(stage.value)} />
            <Text as="p" variant="caption" color="muted" lines={1}>
              {stage.label}
            </Text>
          </div>
        ))}
      </div>
    </div>
  );
}

function Value({ glyph, color, value, label }: { glyph: GlyphName; color: string; value: string; label?: string }) {
  return (
    <div className="row" style={{ gap: 7 }}>
      <Glyph name={glyph} size={18} style={{ color }} />
      <Text variant="title" weight="extrabold">
        {value}
      </Text>
      {label ? (
        <Text variant="label" weight="bold" color="muted">
          {label}
        </Text>
      ) : null}
    </div>
  );
}

/**
 * How much of a set of cards would be remembered right now: the average over the cards already
 * seen («یادآوری») and over all of them («آمادگی»). Nothing until a card has been reviewed.
 */
export function RecallStats({ estimate, tint = 'var(--primary)' }: { estimate: RecallEstimate; tint?: string }) {
  if (estimate.seenAverage === null) return null;
  const stats: { glyph: GlyphName; label: string; hint: string; value: number }[] = [
    { glyph: 'brain', label: t.recall.recall, hint: t.recall.recallHint, value: estimate.seenAverage },
    { glyph: 'target', label: t.recall.readiness, hint: t.recall.readinessHint, value: estimate.overall },
  ];
  return (
    <div className="col" style={{ gap: 10 }}>
      <div className={styles.stages}>
        {stats.map((stat) => (
          <div key={stat.label}>
            <Value glyph={stat.glyph} color={tint} value={faPercent(stat.value)} label={stat.label} />
            <Text as="p" variant="caption" color="muted" lines={1}>
              {stat.hint}
            </Text>
          </div>
        ))}
      </div>
      <Text as="p" variant="caption" color="faint">
        {t.recall.explain}
      </Text>
    </div>
  );
}
