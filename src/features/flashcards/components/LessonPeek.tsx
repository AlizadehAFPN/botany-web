import { useBackCloses } from '@/app/overlays';
import { chapterLabel } from '@/catalog/labels';
import { useCatalog } from '@/catalog/store';
import { cardPlace } from '@/features/search/cardPlace';
import { encodeTarget } from '@/features/search/passages';
import { t } from '@/i18n/fa';
import { useSettings } from '@/settings/store';
import { Button, Dialog, IconButton, Text } from '@/ui';
import { RichContent } from '@/ui/rich/RichContent';

import styles from './review.module.css';

/**
 * The card's chapter in a drawer beside the review, open at the passage the card comes from. Only
 * a look: the chapter is not noted as opened, and the review waits as it is.
 */
export function LessonPeek({ cardId, onClose }: { cardId: string; onClose: () => void }) {
  const catalog = useCatalog();
  const scale = useSettings((s) => s.textScale);
  useBackCloses(onClose);
  const card = catalog.card(cardId);
  const chapter = card ? catalog.chapter(card.chapterId) : undefined;
  if (!card || !chapter) return null;
  const target = cardPlace(catalog, card);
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
        {/* In a tab of its own: the review stays where it is. */}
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
