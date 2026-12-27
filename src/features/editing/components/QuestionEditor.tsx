/**
 * Editing a flashcard's question: its text as light Markdown beside a preview drawn as on the
 * card, and one button that saves it into the course and publishes it.
 */
import { useState } from 'react';

import { useBackCloses } from '@/app/overlays';
import { useCatalog } from '@/catalog/store';
import type { Flashcard } from '@/catalog/types';
import { t } from '@/i18n/fa';
import { haptics } from '@/lib/haptics';
import { useSettings } from '@/settings/store';
import { Button, confirm, cx, Dialog, EmptyState, Icon, Text, toast } from '@/ui';
import { RichContent } from '@/ui/rich/RichContent';

import { compileQuestion, MAX_QUESTION_TEXT, questionMarkdown, withQuestionText, type QuestionTextError } from '../../../../packages/content-core/src/question';
import { EditError } from '../api';
import { useSaveQuestion } from '../hooks';
import styles from './editor.module.css';

export function QuestionEditor({ card, onClose }: { card: Flashcard; onClose: () => void }) {
  // The text to start from; the card changes under the window once the edit is saved.
  const [original] = useState(() => questionMarkdown(card.front));
  if (original === null) {
    return (
      <Dialog label={t.editQuestion.title} onClose={onClose}>
        <EmptyState bare icon="create-outline" tone="neutral" title={t.editQuestion.notEditable} message={t.editQuestion.notEditableMessage} />
      </Dialog>
    );
  }
  return <Editor card={card} original={original} onClose={onClose} />;
}

const textErrorText = (error: QuestionTextError) => (error === 'too_long' ? t.editQuestion.textErrors.too_long(MAX_QUESTION_TEXT) : t.editQuestion.textErrors[error]);

function Editor({ card, original, onClose }: { card: Flashcard; original: string; onClose: () => void }) {
  const catalog = useCatalog();
  const scale = useSettings((s) => s.textScale);
  const save = useSaveQuestion();
  const [text, setText] = useState(original);

  const compiled = compileQuestion(text);
  const changed = text.trim() !== original;
  const ready = changed && compiled.ok && !save.isPending;
  const pictures = card.front.some((b) => b.type === 'image');
  const chapter = catalog.chapter(card.chapterId);

  // Closing with unsaved text asks first; while saving, the window stays until the server answers.
  const close = async () => {
    if (save.isPending) return;
    if (
      changed &&
      !(await confirm({
        title: t.editQuestion.discardTitle,
        message: t.editQuestion.discardMessage,
        confirm: t.editQuestion.discardConfirm,
        cancel: t.editQuestion.keepEditing,
        danger: true,
      }))
    )
      return;
    onClose();
  };
  useBackCloses(() => void close());

  const submit = async () => {
    if (!ready) return;
    try {
      await save.mutateAsync({ card, text });
      haptics.success();
      toast(t.editQuestion.saved);
      onClose();
    } catch {
      haptics.error();
    }
  };

  const textError = changed && !compiled.ok ? compiled.error : null;
  const saveError = save.error instanceof EditError ? save.error : save.error ? new EditError('server') : null;
  const errorText = textError
    ? textErrorText(textError)
    : saveError
      ? saveError.kind === 'bad_text' && saveError.reason
        ? textErrorText(saveError.reason)
        : t.editQuestion.errors[saveError.kind]
      : null;

  return (
    <Dialog label={t.editQuestion.title} onClose={() => void close()} className={styles.window}>
      <form
        className={styles.grid}
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}>
        <div className={styles.form}>
          <div>
            <Text as="h2" variant="title" weight="extrabold">
              {t.editQuestion.title}
            </Text>
            {chapter ? (
              <Text as="p" variant="caption" color="muted" lines={1} bidi>
                {chapter.title}
              </Text>
            ) : null}
          </div>
          <textarea
            className={styles.input}
            dir="auto"
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              if (save.error) save.reset();
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) void submit();
            }}
            autoFocus
            maxLength={MAX_QUESTION_TEXT}
            disabled={save.isPending}
            aria-label={t.editQuestion.field}
            aria-invalid={errorText ? true : undefined}
          />
          {errorText ? (
            <p role="alert" className={cx(styles.line, styles.error)}>
              <Icon name="alert-circle" size={16} />
              {errorText}
            </p>
          ) : null}
          <p className={styles.line}>
            <Icon name="text-outline" size={16} />
            {t.editQuestion.hint}
          </p>
          {pictures ? (
            <p className={styles.line}>
              <Icon name="image-outline" size={16} />
              {t.editQuestion.pictures}
            </p>
          ) : null}
          <p className={styles.line}>
            <Icon name="cloud-done-outline" size={16} />
            {t.editQuestion.publishNote}
          </p>
          <div className={styles.actions}>
            <Button type="submit" disabled={!ready} loading={save.isPending} icon="checkmark">
              {t.editQuestion.save}
            </Button>
            <Button variant="outline" onClick={() => void close()} disabled={save.isPending}>
              {t.common.cancel}
            </Button>
          </div>
        </div>
        <div className={styles.preview}>
          <Text as="h3" variant="caption" weight="bold" color="muted">
            {t.editQuestion.preview}
          </Text>
          <div className={styles.sheet}>{compiled.ok ? <RichContent blocks={withQuestionText(card.front, compiled.blocks)} scale={scale * 1.16} compact /> : null}</div>
        </div>
      </form>
    </Dialog>
  );
}
