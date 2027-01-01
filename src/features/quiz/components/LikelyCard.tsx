import { useCatalog } from '@/catalog/store';
import type { Course } from '@/catalog/types';
import { t } from '@/i18n/fa';
import { features } from '@/lib/features';
import { Icon, IconTile, ProgressBar, Surface, Text } from '@/ui';

import { useStandings } from '../hooks';
import { countKnown, likelyIn, NO_FILTER } from '../likely';
import { likelyPath } from '../likelyPaths';
import styles from './likely.module.css';

/** The way into a course's likely exam questions, with how many are known so far. Nothing for a course that has none. */
export function LikelyCard({ course }: { course: Course }) {
  const catalog = useCatalog();
  const answers = useStandings();
  const questions = likelyIn(catalog, course.chapterIds);
  if (!features.exams || questions.length === 0) return null;
  const known = countKnown(questions, answers);
  return (
    <Surface to={likelyPath(course.id, NO_FILTER)} className={styles.entry}>
      <div className="row" style={{ gap: 14 }}>
        <IconTile glyph="file-question-outline" tone="accent" size={48} />
        <div className="grow">
          <Text as="h2" weight="bold">
            {t.likely.title}
          </Text>
          <Text as="p" variant="caption" color="muted" bidi>
            {t.likely.entry(course.title, questions.length)}
          </Text>
        </div>
        <Icon name="chevron-forward" size={17} style={{ color: 'var(--text-faint)' }} />
      </div>
      <ProgressBar value={known / questions.length} />
      <Text as="p" variant="caption" color="muted">
        {t.likely.progress(known, questions.length)}
      </Text>
    </Surface>
  );
}
