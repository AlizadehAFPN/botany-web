/** A conversation about a page of the notes: what it is about, the questions and answers, and the field to ask in. */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';

import type { Catalog } from '@/catalog/catalog';
import { chapterLabel } from '@/catalog/labels';
import { useCatalog } from '@/catalog/store';
import { useConnected } from '@/features/sync/store';
import { t } from '@/i18n/fa';
import { haptics } from '@/lib/haptics';
import { useSettings } from '@/settings/store';
import { Button, EmptyState, FieldPattern, Icon, Pill, Text, type IconName } from '@/ui';
import { detectDirection } from '@/ui/bidi';
import { RichContent } from '@/ui/rich/RichContent';

import { answerBlocks } from '../answer';
import { chapterOfFocus, questionLine } from '../context';
import type { AskFocus } from '../focus';
import { useAskChat } from '../store';
import { allowanceReturnsAt, clockTime, closeOpenMarks, MAX_QUESTION, type Exchange } from '../text';
import styles from './Conversation.module.css';

/** What the questions are about, as the top of the panel says it, and the questions suggested for it. */
interface Subject {
  about: { pill: string; title: string; detail?: string } | null;
  introTitle: string;
  introMessage: string;
  starters: readonly { text: string; icon: IconName }[];
}

const icons = (texts: readonly string[], names: IconName[]) => texts.map((text, i) => ({ text, icon: names[i] ?? 'help-circle-outline' }));

function subjectOf(catalog: Catalog, focus: AskFocus | null): Subject {
  const chapter = chapterOfFocus(catalog, focus);
  const card = focus?.kind === 'card' ? catalog.card(focus.cardId) : undefined;
  const course = focus?.kind === 'course' ? catalog.course(focus.courseId) : undefined;
  const introMessage = t.ask.introMessage;
  if (chapter && card) {
    return {
      about: { pill: t.ask.pageCard, title: questionLine(card), detail: `${chapter.title}${t.common.sep}${chapterLabel(chapter)}` },
      introMessage,
      introTitle: t.ask.introCardTitle,
      starters: icons(t.ask.cardStarters, ['bulb-outline', 'flask-outline', 'locate-outline', 'checkbox-outline']),
    };
  }
  if (chapter) {
    return {
      about: { pill: chapterLabel(chapter), title: chapter.title },
      introMessage,
      introTitle: t.ask.introTitle,
      starters: icons(t.ask.starters, ['list-outline', 'star-outline', 'checkbox-outline', 'bulb-outline']),
    };
  }
  if (course) {
    return {
      about: { pill: t.ask.pageCourse, title: course.title },
      introMessage,
      introTitle: t.ask.introCourseTitle,
      starters: icons(t.ask.courseStarters, ['book-outline', 'list-outline']),
    };
  }
  return { about: null, introTitle: t.ask.introAllTitle, introMessage: t.ask.introAllMessage, starters: [] };
}

/** Within this much of its end, the conversation counts as read to the end. */
const NEAR_END = 72;

export function Conversation({ focus }: { focus: AskFocus | null }) {
  const catalog = useCatalog();
  const subject = subjectOf(catalog, focus);
  const chat = useAskChat(focus);
  const connected = useConnected();
  const scale = useSettings((s) => s.textScale);
  const { exchanges } = chat;
  const scroller = useRef<HTMLDivElement>(null);
  // Whether the conversation keeps its newest line in view as it grows. Moving up to read stops that;
  // coming back to the end, or asking, starts it again.
  const following = useRef(true);

  const onScroll = () => {
    const box = scroller.current;
    if (box) following.current = box.scrollHeight - box.scrollTop - box.clientHeight < NEAR_END;
  };
  useLayoutEffect(() => {
    const box = scroller.current;
    if (box && exchanges.length > 0 && following.current) box.scrollTop = box.scrollHeight;
  });

  const ask = (question: string) => {
    following.current = true;
    chat.ask(question);
  };

  return (
    <div className={styles.conversation}>
      <div ref={scroller} className={styles.scroll} onScroll={onScroll}>
        {subject.about ? (
          <div className={styles.about}>
            <Pill tone="primary" size="sm">
              {subject.about.pill}
            </Pill>
            <Text as="p" variant="title" weight="extrabold" bidi lines={3}>
              {subject.about.title}
            </Text>
            {subject.about.detail ? (
              <Text variant="caption" weight="semibold" color="muted" bidi>
                {subject.about.detail}
              </Text>
            ) : null}
            <Text variant="caption" color="muted" className={styles.first}>
              <Icon name="locate-outline" size={14} />
              {t.ask.pageFirst}
            </Text>
          </div>
        ) : null}

        {!connected ? (
          <EmptyState
            bare
            icon="cloud-offline-outline"
            tone="neutral"
            title={t.ask.connectTitle}
            message={t.ask.connectMessage}
            action={
              <Button to="/sync" icon="sync">
                {t.ask.connect}
              </Button>
            }
          />
        ) : exchanges.length === 0 ? (
          <div className={styles.intro}>
            <div className={styles.introMark}>
              <FieldPattern kind="rings" color="color-mix(in srgb, var(--primary) 16%, transparent)" spacing={7} origin="50% 50%" />
              <span>
                <Icon name="chatbubbles" size={24} />
              </span>
            </div>
            <Text as="h2" variant="title" weight="extrabold">
              {subject.introTitle}
            </Text>
            <Text as="p" variant="label" color="muted">
              {subject.introMessage}
            </Text>
            {subject.starters.length > 0 ? (
              <div className={styles.starters}>
                {subject.starters.map((starter) => (
                  <button key={starter.text} type="button" className={styles.starter} onClick={() => ask(starter.text)}>
                    <Icon name={starter.icon} size={19} />
                    {starter.text}
                  </button>
                ))}
              </div>
            ) : null}
            <Text as="p" variant="caption" color="faint">
              {t.ask.caution}
            </Text>
          </div>
        ) : (
          exchanges.map((exchange, i) => (
            <div key={exchange.id} className={styles.exchange}>
              <p className={styles.question} dir={detectDirection(exchange.question)}>
                {exchange.question}
              </p>
              <Answer exchange={exchange} last={i === exchanges.length - 1} scale={scale} onRetry={chat.retry} onMore={() => ask(t.ask.morePrompt)} />
            </div>
          ))
        )}
      </div>
      {connected ? <Composer busy={chat.busy} onSend={ask} onStop={chat.stop} /> : null}
    </div>
  );
}

/** The answer: written out while it arrives, then what became of it. */
function Answer({ exchange, last, scale, onRetry, onMore }: { exchange: Exchange; last: boolean; scale: number; onRetry: () => void; onMore: () => void }) {
  const { status } = exchange;
  const writing = status === 'waiting' || status === 'writing';
  const blocks = useMemo(() => answerBlocks(writing ? closeOpenMarks(exchange.answer) : exchange.answer), [exchange.answer, writing]);
  return (
    <div className={styles.answer} aria-busy={writing}>
      {exchange.answer.trim() ? <RichContent blocks={blocks} scale={scale} compact /> : null}
      {writing ? (
        <div className={styles.dots} role="progressbar" aria-label={t.ask.writing}>
          <i />
          <i />
          <i />
        </div>
      ) : null}
      {status === 'stopped' ? <Note icon="stop-circle-outline" color="var(--text-muted)" text={t.ask.stopped} /> : null}
      {status === 'done' && exchange.cut ? (
        <>
          <Note icon="cut-outline" color="var(--warning)" text={t.ask.cut} />
          {last ? (
            <Button icon="arrow-down" variant="tonal" size="sm" onClick={onMore} style={{ alignSelf: 'flex-start' }}>
              {t.ask.more}
            </Button>
          ) : null}
        </>
      ) : null}
      {status === 'failed' ? (
        <>
          <Note
            icon="alert-circle"
            color="var(--danger)"
            text={exchange.error === 'limit' ? t.ask.errors.limit(clockTime(allowanceReturnsAt(new Date()))) : t.ask.errors[exchange.error ?? 'server']}
          />
          {last && exchange.error !== 'limit' && exchange.error !== 'invalid_code' ? (
            <Button icon="refresh" variant="tonal" size="sm" onClick={onRetry} style={{ alignSelf: 'flex-start' }}>
              {t.ask.retry}
            </Button>
          ) : null}
        </>
      ) : null}
    </div>
  );
}

function Note({ icon, color, text }: { icon: IconName; color: string; text: string }) {
  return (
    <p className={styles.note} style={{ color }}>
      <Icon name={icon} size={17} />
      {text}
    </p>
  );
}

/** Where a question is written: Enter sends, Shift+Enter breaks the line. While an answer is being written, its button stops it. */
function Composer({ busy, onSend, onStop }: { busy: boolean; onSend: (question: string) => void; onStop: () => void }) {
  const [text, setText] = useState('');
  const field = useRef<HTMLTextAreaElement>(null);
  const ready = text.trim().length > 0;
  useEffect(() => {
    // Not on a touch screen, where the keyboard would cover the suggestions.
    if (matchMedia('(hover: hover)').matches) field.current?.focus({ preventScroll: true });
  }, []);
  const send = () => {
    if (!ready || busy) return;
    haptics.tap();
    onSend(text);
    setText('');
  };
  return (
    <form
      className={styles.composer}
      data-paper
      onSubmit={(e) => {
        e.preventDefault();
        send();
      }}>
      <textarea
        ref={field}
        rows={1}
        dir="auto"
        value={text}
        maxLength={MAX_QUESTION}
        placeholder={t.ask.placeholder}
        aria-label={t.ask.placeholder}
        style={{ direction: text ? undefined : 'rtl' }}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing) return;
          e.preventDefault();
          send();
        }}
      />
      <button type={busy ? 'button' : 'submit'} className={styles.send} disabled={!busy && !ready} aria-label={busy ? t.ask.stop : t.ask.send} title={busy ? t.ask.stop : t.ask.send} onClick={busy ? onStop : undefined}>
        <Icon name={busy ? 'stop' : 'arrow-up'} size={busy ? 17 : 21} />
      </button>
    </form>
  );
}
