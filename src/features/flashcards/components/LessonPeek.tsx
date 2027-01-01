import { useCatalog } from '@/catalog/store';
import { ChapterPeek } from '@/features/reader/components/ChapterPeek';
import { cardPlace } from '@/features/search/cardPlace';

/** The card's chapter in a drawer beside the review, open at the passage the card comes from. */
export function LessonPeek({ cardId, onClose }: { cardId: string; onClose: () => void }) {
  const catalog = useCatalog();
  const card = catalog.card(cardId);
  const chapter = card ? catalog.chapter(card.chapterId) : undefined;
  if (!card || !chapter) return null;
  return <ChapterPeek chapter={chapter} target={cardPlace(catalog, card)} onClose={onClose} />;
}
