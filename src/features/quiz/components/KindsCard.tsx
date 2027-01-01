import { t } from '@/i18n/fa';
import { Divider, IconTile, Surface, Text } from '@/ui';

import { KIND_LOOK } from './KindPill';
import styles from './quiz.module.css';

/** What «تستی» and «تشریحی» mean here: how each is answered, and how it is marked. */
export const KindsCard = () => (
  <Surface className={styles.stack}>
    <Kind kind="test" />
    <Divider />
    <Kind kind="written" />
  </Surface>
);

function Kind({ kind }: { kind: 'test' | 'written' }) {
  const look = KIND_LOOK[kind];
  return (
    <div className={styles.about}>
      <IconTile icon={look.icon} tone={look.tone} size={46} />
      <div className="grow">
        <Text as="h3" weight="bold">
          {t.kinds.name[kind]}
        </Text>
        <Text as="p" variant="label">
          {t.kinds.how[kind]}
        </Text>
        <Text as="p" variant="caption" color="muted">
          {t.kinds.marks[kind]}
        </Text>
      </div>
    </div>
  );
}
