import type { CSSProperties } from 'react';

import { isFromLecture } from '@/catalog/labels';
import { useCatalog } from '@/catalog/store';
import type { Flashcard } from '@/catalog/types';
import { t } from '@/i18n/fa';
import { useSettings } from '@/settings/store';
import { Button, cx, Icon, IconButton, Kbd, Pill, Text } from '@/ui';
import { RichContent } from '@/ui/rich/RichContent';

import styles from './review.module.css';

export interface FlashcardViewProps {
  card: Flashcard;
  revealed: boolean;
  isNew: boolean;
  isLearning: boolean;
  /** Nothing waits under it. */
  last?: boolean;
  onReveal?: () => void;
  /** Opens the question in the editor; the pencil shows only when given (codes that may edit). */
  onEdit?: () => void;
  /** Opens the card's chapter at the place it comes from; offered once the answer shows. */
  onOpenLesson?: () => void;
}

/** One flashcard, on top of the deck: the question, and — once revealed — the answer underneath it. */
export function FlashcardView({ card, revealed, isNew, isLearning, last, onReveal, onEdit, onOpenLesson }: FlashcardViewProps) {
  const catalog = useCatalog();
  const scale = useSettings((s) => s.textScale);
  const chapter = catalog.chapter(card.chapterId);
  return (
    <div className={cx(styles.deck, last && styles.last)}>
      {/* The whole card turns with a click; the button under it does the same for the keyboard. */}
      <article data-paper className={cx(styles.card, !revealed && styles.closed)} onClick={revealed ? undefined : onReveal}>
        <div className={styles.meta}>
          <Text variant="caption" color="muted" lines={1} bidi className="grow">
            {chapter?.title}
          </Text>
          {isFromLecture(card) ? (
            <Pill tone="lecture" icon="school" size="sm">
              {t.common.lecture}
            </Pill>
          ) : null}
          {isNew ? (
            <Pill tone="info" size="sm">
              {t.review.newBadge}
            </Pill>
          ) : null}
          {isLearning ? (
            <Pill tone="warning" size="sm">
              {t.review.learningBadge}
            </Pill>
          ) : null}
          {onEdit ? (
            <IconButton
              look="plain"
              icon="create-outline"
              label={t.editQuestion.edit}
              title={`${t.editQuestion.edit} (E)`}
              size={34}
              onClick={(e) => {
                e.stopPropagation();
                onEdit();
              }}
            />
          ) : null}
        </div>

        <section className={cx(styles.side, styles.question)}>
          <h2 className={styles.label}>{t.review.question}</h2>
          <RichContent blocks={card.front} scale={scale * 1.36} compact />
        </section>

        {revealed ? (
          <section className={cx(styles.side, styles.answer)} style={{ '--mark': 'var(--accent-bright)' } as CSSProperties} aria-live="polite">
            <h2 className={styles.label}>{t.review.answer}</h2>
            <RichContent blocks={card.back} scale={scale * 1.08} compact />
            {onOpenLesson ? (
              <Button size="sm" variant="tonal" icon="book-outline" onClick={onOpenLesson} className={styles.lesson} hint={<Kbd>O</Kbd>}>
                {t.review.openLesson}
              </Button>
            ) : null}
          </section>
        ) : (
          <p className={styles.hint}>
            <Icon name="finger-print-outline" size={18} />
            {t.review.tapToReveal}
          </p>
        )}
      </article>
    </div>
  );
}
