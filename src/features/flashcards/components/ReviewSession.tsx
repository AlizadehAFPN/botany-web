import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';

import { FocusFrame } from '@/app/FocusFrame';
import { useGoBack } from '@/app/Page';
import { keyboardTaken } from '@/app/keyboard';
import { scopeCards, type Scope } from '@/catalog/scope';
import { useCatalog } from '@/catalog/store';
import { useDb } from '@/db/database';
import { useInvalidateProgress } from '@/db/queries';
import { AskButton } from '@/features/ask/components/AskButton';
import { useAskFocus } from '@/features/ask/focus';
import { useCanEdit } from '@/features/editing/access';
import { QuestionEditor } from '@/features/editing/components/QuestionEditor';
import { t } from '@/i18n/fa';
import { haptics } from '@/lib/haptics';
import { Button, EmptyState, IconButton, Kbd, Pill, Text, toast } from '@/ui';

import { questionMarkdown } from '../../../../packages/content-core/src/question';
import { scheduleBeforeExam } from '../deadline';
import { useExamStartOfCard, useScheduler } from '../hooks';
import { nextDueText } from '../labels';
import { buildQueue, comesBackInSession, nextDueTime, peekNewer, peekOlder, requeue, type NewLimit, type SessionMode } from '../queue';
import type { CardSchedule, Rating } from '../scheduler';
import { recordReview } from '../storage';
import { Finished } from './Finished';
import { FlashcardView } from './FlashcardView';
import { LessonPeek } from './LessonPeek';
import { RatingBar, ratingOptions } from './RatingBar';
import { RATING_COLORS } from './ratings';
import styles from './review.module.css';
import { SessionProgress } from './SessionProgress';

interface Answer {
  cardId: string;
  rating: Rating;
}

interface SessionState {
  queue: string[];
  index: number;
  revealed: boolean;
  states: Map<string, CardSchedule>;
  tally: Record<Rating, number>;
  shownAt: number;
  /** When the next scheduled card becomes due; shown when nothing is due now. */
  nextDue: string | null;
  /** The answers given so far, in order: what can be looked back at. */
  answers: Answer[];
  /** Which answer is being looked back at (see peekOlder); null when on the card to answer. */
  peek: number | null;
  /** When the looking back began: that time is not spent on the waiting card. */
  peekedAt: number;
}

export interface ReviewSessionProps {
  title: string;
  scope: Scope;
  mode: SessionMode;
  /** Card states when the session starts; the session keeps its own copy afterwards. */
  initialStates: ReadonlyMap<string, CardSchedule>;
  /** New cards still allowed today, per course (see useNewCardRules). */
  newLimit: NewLimit;
  /** Whether a never-seen card may come: its chapter is marked read (see useNewCardRules). */
  allowNew: (cardId: string) => boolean;
}

export function ReviewSession({ title, scope, mode, initialStates, newLimit, allowNew }: ReviewSessionProps) {
  const catalog = useCatalog();
  const db = useDb();
  const invalidate = useInvalidateProgress();
  const scheduler = useScheduler();
  const canEdit = useCanEdit();
  const examStartOfCard = useExamStartOfCard();
  const leave = useGoBack('/');
  const [params, setParams] = useSearchParams();
  const [lessonOf, setLessonOf] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);

  const [session, setSession] = useState<SessionState>(() => {
    const now = Date.now();
    const cardIds = scopeCards(catalog, scope).map((c) => c.id);
    const nextDue = nextDueTime(cardIds, initialStates);
    return {
      queue: buildQueue({ cardIds, states: initialStates, now, mode, newLimit, allowNew, courseOf: (id) => catalog.card(id)?.courseId }),
      index: 0,
      revealed: false,
      states: new Map(initialStates),
      tally: { 1: 0, 2: 0, 3: 0, 4: 0 },
      shownAt: now,
      nextDue: nextDue === null ? null : nextDueText(nextDue, now),
      answers: [],
      peek: null,
      peekedAt: now,
    };
  });
  /** When the answer was shown: what each rating would give is counted from then. */
  const [now, setNow] = useState(() => Date.now());

  const cardId = session.queue[session.index];
  const card = cardId ? catalog.card(cardId) : undefined;
  const current = cardId ? (session.states.get(cardId) ?? null) : null;
  const peeked = session.peek !== null ? session.answers[session.peek] : undefined;
  const peekedCard = peeked ? catalog.card(peeked.cardId) : undefined;
  const shown = peekedCard ?? card;
  // A question asked now is most likely about the card on screen.
  useAskFocus(shown ? { kind: 'card', cardId: shown.id } : null);

  const reveal = () => {
    haptics.tap();
    setNow(Date.now());
    setSession((s) => ({ ...s, revealed: true }));
  };

  const rate = (rating: Rating) => {
    if (!cardId) return;
    const at = Date.now();
    // FSRS's schedule, with the next review kept before the course's exam (deadline.ts).
    const next = scheduleBeforeExam(cardId, scheduler.review(current, rating, at), examStartOfCard(cardId), at);
    // Free practice only brings a forgotten card back once; it never touches the schedule.
    const comesBack = mode === 'all' ? rating === 1 : comesBackInSession(next, at);
    if (rating === 1) haptics.impact();
    else haptics.tap();

    const states = new Map(session.states);
    if (mode === 'due') states.set(cardId, next);
    setSession({
      ...session,
      states,
      queue: comesBack ? requeue(session.queue, session.index, cardId, rating === 1 ? 2 : 5) : session.queue,
      index: session.index + 1,
      revealed: false,
      tally: { ...session.tally, [rating]: session.tally[rating] + 1 },
      shownAt: at,
      answers: [...session.answers, { cardId, rating }],
    });
    window.scrollTo({ top: 0 });

    // Free practice is extra repetition: it must not push scheduled reviews earlier or later.
    if (mode === 'all') return;
    recordReview(db, { cardId, schedule: next, rating, wasNew: current === null, reviewedAt: at, durationMs: at - session.shownAt })
      .then(invalidate)
      .catch((e: unknown) => {
        console.warn('Failed to save review', e);
        toast(t.review.notSaved, 'warning');
      });
  };

  /** Looks back one answer further; read-only, the session waits where it is. */
  const older = () => {
    const at = Date.now();
    setSession({ ...session, peek: peekOlder(session.peek, session.answers.length), peekedAt: session.peek === null ? at : session.peekedAt });
    window.scrollTo({ top: 0 });
  };
  /** Steps forward again; past the last answer is the present, and the waiting card's clock runs on from there. */
  const newer = (toPresent = false) => {
    const peek = toPresent ? null : peekNewer(session.peek, session.answers.length);
    const at = Date.now();
    setSession({ ...session, peek, shownAt: peek === null ? session.shownAt + (at - session.peekedAt) : session.shownAt });
    window.scrollTo({ top: 0 });
  };

  // Codes the panel lets edit get a pencil on questions the editor can write back exactly.
  const editable = session.peek === null && card !== undefined && canEdit && questionMarkdown(card.front) !== null;

  // By the keys' places, so they work with a Persian keyboard as well.
  const onKey = (e: KeyboardEvent) => {
    if (keyboardTaken(e) || e.repeat) return;
    const act = (() => {
      if (session.peek !== null) {
        if (e.code === 'ArrowRight') return older;
        if (e.code === 'ArrowLeft') return () => newer();
        if (e.code === 'Escape' || e.code === 'Space') return () => newer(true);
        if (e.code === 'KeyO' && peekedCard) return () => setLessonOf(peekedCard.id);
        return undefined;
      }
      if (e.code === 'ArrowRight' && session.answers.length > 0) return older;
      if (!card) return undefined;
      if (e.code === 'KeyE' && editable) return () => setEditing(true);
      if (!session.revealed) return e.code === 'Space' || e.code === 'Enter' || e.code === 'NumpadEnter' ? reveal : undefined;
      if (e.code === 'KeyO') return () => setLessonOf(card.id);
      const n = /^(?:Digit|Numpad)([1-9])$/.exec(e.code)?.[1];
      const option = n ? ratingOptions(mode === 'all')[Number(n) - 1] : undefined;
      return option ? () => rate(option.rating) : undefined;
    })();
    if (!act) return;
    // A focused button would be pressed by the same key as well.
    e.preventDefault();
    act();
  };
  const latestKey = useRef(onKey);
  useEffect(() => {
    latestKey.current = onKey;
  });
  useEffect(() => {
    const listen = (e: KeyboardEvent) => latestKey.current(e);
    window.addEventListener('keydown', listen);
    return () => window.removeEventListener('keydown', listen);
  }, []);

  const over = (
    <>
      {lessonOf ? <LessonPeek cardId={lessonOf} onClose={() => setLessonOf(null)} /> : null}
      {editing && card ? <QuestionEditor card={card} onClose={() => setEditing(false)} /> : null}
    </>
  );
  const frame = {
    title,
    leaveLabel: t.review.leave,
    onLeave: leave,
    subtitle: mode === 'all' && title !== t.review.cram ? t.review.cram : undefined,
  };

  if (session.peek !== null && peeked && peekedCard) {
    const count = session.answers.length;
    const label = ratingOptions(mode === 'all').find((r) => r.rating === peeked.rating)?.label ?? t.review.ratings[peeked.rating];
    const { fg, bg } = RATING_COLORS[peeked.rating];
    return (
      <FocusFrame
        {...frame}
        actions={<AskButton />}
        progress={<SessionProgress answers={session.answers} total={session.queue.length} />}
        footer={
          <div className={styles.steps}>
            <Button variant="glass" size="lg" icon="arrow-back" disabled={session.peek === 0} onClick={older}>
              {t.review.older}
            </Button>
            <Button size="lg" variant="onHero" icon="return-down-back" onClick={() => newer(true)}>
              {card ? t.review.backToCurrent : t.review.backToResult}
            </Button>
            <Button variant="glass" size="lg" icon="arrow-forward" iconAfter disabled={session.peek === count - 1} onClick={() => newer()}>
              {t.review.newer}
            </Button>
          </div>
        }>
        <div className={styles.peek}>
          <div className={styles.peekHead}>
            <Pill tone="accent" icon="time-outline">
              {t.review.previous}
            </Pill>
            <Text variant="label" weight="semibold" color="muted" className="grow">
              {t.review.peekPlace(session.peek + 1, count)}
            </Text>
            <Pill style={{ background: bg, color: fg, fontWeight: 700 }}>{t.review.yourAnswer(label)}</Pill>
          </div>
          <Text as="p" variant="caption" color="muted">
            {t.review.peekHint}
          </Text>
        </div>
        <FlashcardView key={`peek-${session.peek}`} card={peekedCard} revealed last isNew={false} isLearning={false} onOpenLesson={() => setLessonOf(peekedCard.id)} />
        {over}
      </FocusFrame>
    );
  }

  if (session.queue.length === 0) {
    const hasCards = scopeCards(catalog, scope).length > 0;
    return (
      <FocusFrame {...frame} actions={<AskButton />}>
        <EmptyState
          glyph={hasCards ? 'sprout' : 'seed-outline'}
          tone={hasCards ? 'primary' : 'neutral'}
          title={hasCards ? t.review.nothingDue : t.review.noCards}
          message={hasCards ? t.review.nothingDueMessage(session.nextDue) : undefined}
          action={
            hasCards && mode === 'due' ? (
              <Button
                icon="shuffle"
                size="lg"
                onClick={() => {
                  const next = new URLSearchParams(params);
                  next.set('mode', 'all');
                  setParams(next, { replace: true });
                }}>
                {t.review.reviewAll}
              </Button>
            ) : undefined
          }
        />
      </FocusFrame>
    );
  }

  if (!card) {
    return (
      <FocusFrame {...frame} actions={<AskButton />}>
        <Finished tally={session.tally} practice={mode === 'all'} />
        <div className={styles.after}>
          {session.answers.length > 0 ? (
            <Button variant="glass" size="lg" icon="albums-outline" onClick={older}>
              {t.review.seeSession}
            </Button>
          ) : null}
          <Button variant="onHero" size="lg" icon="checkmark" onClick={leave}>
            {t.common.done}
          </Button>
        </div>
      </FocusFrame>
    );
  }

  return (
    <FocusFrame
      {...frame}
      progress={<SessionProgress answers={session.answers} total={session.queue.length} />}
      actions={
        <>
          {session.answers.length > 0 ? <IconButton look="glass" icon="arrow-undo" label={t.review.previous} onClick={older} size={44} /> : null}
          <AskButton />
        </>
      }
      footer={
        session.revealed ? (
          mode === 'all' ? (
            <RatingBar practice onRate={rate} hint={t.review.practiceHint} />
          ) : (
            <RatingBar preview={previewBeforeExam(card.id, scheduler.preview(current, now), examStartOfCard(card.id), now)} now={now} onRate={rate} />
          )
        ) : (
          <Button size="lg" icon="eye-outline" onClick={reveal} full hint={<Kbd>{t.review.keySpace}</Kbd>}>
            {t.review.showAnswer}
          </Button>
        )
      }>
      <FlashcardView
        key={`${cardId}-${session.index}`}
        card={card}
        revealed={session.revealed}
        last={session.index >= session.queue.length - 1}
        isNew={current === null}
        isLearning={current !== null && scheduler.isLearning(current)}
        onReveal={reveal}
        onOpenLesson={() => setLessonOf(card.id)}
        onEdit={editable ? () => setEditing(true) : undefined}
      />
      {over}
    </FocusFrame>
  );
}

/** What each rating would give, as `rate` will store it: before the exam. */
function previewBeforeExam(cardId: string, preview: Record<Rating, CardSchedule>, examStart: number | null, now: number): Record<Rating, CardSchedule> {
  return {
    1: scheduleBeforeExam(cardId, preview[1], examStart, now),
    2: scheduleBeforeExam(cardId, preview[2], examStart, now),
    3: scheduleBeforeExam(cardId, preview[3], examStart, now),
    4: scheduleBeforeExam(cardId, preview[4], examStart, now),
  };
}
