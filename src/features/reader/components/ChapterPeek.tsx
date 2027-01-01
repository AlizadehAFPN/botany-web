import { useBackCloses } from '@/app/overlays';
import { chapterLabel } from '@/catalog/labels';
import type { Chapter } from '@/catalog/types';
import { encodeTarget, type Target } from '@/features/search/passages';
import { t } from '@/i18n/fa';
import { useSettings } from '@/settings/store';
import { Button, Dialog, IconButton, Text } from '@/ui';
import { RichContent } from '@/ui/rich/RichContent';

import styles from './reader.module.css';

/**
 * A chapter in a drawer beside what one is at, open at `target`. Only a look: the chapter is not
 * noted as opened, and the page under it waits as it is.
 */
export function ChapterPeek({ chapter, target, onClose }: { chapter: Chapter; target?: Target; onClose: () => void }) {
  const scale = useSettings((s) => s.textScale);
  useBackCloses(onClose);
  const page = `/chapter/${chapter.id}${target ? `?focus=${encodeURIComponent(encodeTarget(target))}` : ''}`;
  return (
    <Dialog label={chapter.title} onClose={onClose} className={styles.drawer}>
      <header className={styles.drawerHead}>
        <IconButton look="plain" icon="close" label={t.common.close} onClick={onClose} />
        <div className="grow">
          <Text as="p" variant="caption" color="muted" lines={1}>
            {chapterLabel(chapter)}
          </Text>
          <Text as="h2" weight="bold" lines={1} bidi>
            {chapter.title}
          </Text>
        </div>
        {/* In a tab of its own: the page under the drawer stays where it is. */}
        <Button size="sm" variant="tonal" icon="open-outline" onClick={() => window.open(page, '_blank', 'noopener')}>
          {t.review.fullLesson}
        </Button>
      </header>
      <div className={styles.drawerBody}>
        <RichContent blocks={chapter.summary} scale={scale} focus={target} />
      </div>
    </Dialog>
  );
}
