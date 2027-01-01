import { useCatalog } from '@/catalog/store';
import type { Volume } from '@/features/library/shelf';
import { t } from '@/i18n/fa';
import { Icon, IconTile, Surface, Text } from '@/ui';

import { useStandings } from '../hooks';
import { NO_FILTER } from '../bank';
import { practicePath } from '../paths';
import { askedIn, masteryOf } from '../standing';
import styles from './quiz.module.css';

/** On a volume's page: the way to its own questions, and how many of them are known. Nothing for a volume without any. */
export function QuestionsLink({ volume }: { volume: Volume }) {
  const catalog = useCatalog();
  const { known, total } = masteryOf(askedIn(catalog, volume.chapterIds), useStandings());
  if (total === 0) return null;
  return (
    <Surface to={practicePath(volume.courseId, NO_FILTER, volume.id)} className={styles.door}>
      <IconTile icon="checkbox-outline" tone="info" size={52} />
      <span className="col grow">
        <Text weight="bold">{t.book.questions}</Text>
        <Text variant="caption" color="muted">
          {t.mastery.line(known, total)}
        </Text>
      </span>
      <Icon name="chevron-forward" size={17} className={styles.chevron} />
    </Surface>
  );
}
