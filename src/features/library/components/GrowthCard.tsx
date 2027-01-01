import { GrowthBar, RecallStats } from '@/features/flashcards/components/Growth';
import { useGrowth, useRecall } from '@/features/flashcards/hooks';
import { t } from '@/i18n/fa';
import { Divider, Surface, Text } from '@/ui';

import styles from './library.module.css';

export interface GrowthCardProps {
  chapterIds: readonly string[];
  now: number;
  tint?: string;
  className?: string;
  /** Off where a heading above the card already names it. */
  titled?: boolean;
}

/** How far the cards of some chapters (a course, one of its volumes) have grown, and how well they would be recalled now. */
export function GrowthCard({ chapterIds, now, tint, className, titled = true }: GrowthCardProps) {
  const growth = useGrowth(chapterIds);
  const recall = useRecall(chapterIds, now);
  if (!growth || growth.total === 0) return null;
  return (
    <div className={className}>
      <Surface className={styles.study}>
        {titled ? (
          <Text as="h2" weight="bold">
            {t.growth.title}
          </Text>
        ) : null}
        <GrowthBar counts={growth} tint={tint} />
        {recall && recall.seenAverage !== null ? (
          <>
            <Divider />
            <RecallStats estimate={recall} tint={tint} />
          </>
        ) : null}
      </Surface>
    </div>
  );
}
