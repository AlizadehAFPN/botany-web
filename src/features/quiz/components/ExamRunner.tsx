import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';

import { FocusFrame } from '@/app/FocusFrame';
import { keyboardTaken } from '@/app/keyboard';
import { useBackCloses } from '@/app/overlays';
import { useGoBack } from '@/app/Page';
import { useDb } from '@/db/database';
import { useInvalidateProgress } from '@/db/queries';
import { t } from '@/i18n/fa';
import { faClock } from '@/lib/format';
import { haptics } from '@/lib/haptics';
import { Button, confirm, cx, Dialog, Icon, ProgressBar, toast } from '@/ui';

import { grade, isAnswered, keyOf, tickResponse } from '../grading';
import { isGraded } from '../kinds';
import { courseExamsPath } from '../paths';
import { finishAttempt, saveAnswer } from '../storage';
import type { Attempt, QuizItem, QuizResponse } from '../types';
import { Navigator, type QuestionState } from './Navigator';
import styles from './quiz.module.css';
import { QuizItemView, SELF_GRADES, toggleChoice, togglePoint } from './QuizItemView';

/**
 * Whether an answer is given in steps and waits for a button before it counts (in an exam that
 * shows right and wrong at once): a choice with more than one right option, or a written answer
 * marked point by point against its key.
 */
function waitsForSubmit(item: QuizItem): boolean {
  return (item.kind === 'choice' && item.correct.length > 1) || keyOf(item) !== null;
}

/** The option that has the focus, by a click or by the keyboard: an answer, a grade, a point of a key. */
function focusedOption(): HTMLButtonElement | null {
  const focused = document.activeElement;
  return focused instanceof HTMLButtonElement && focused.role ? focused : null;
}

export function ExamRunner({ attempt }: { attempt: Attempt }) {
  const db = useDb();
  const navigate = useNavigate();
  const invalidate = useInvalidateProgress();
  const total = attempt.items.length;
  const immediate = attempt.config.feedback === 'immediate';
  const words = isGraded(attempt.use)
    ? { finish: t.exam.finish, finishTitle: t.exam.finishConfirmTitle, leaveTitle: t.exam.leaveTitle }
    : { finish: t.exam.finishPractice, finishTitle: t.exam.finishPracticeConfirmTitle, leaveTitle: t.exam.leavePracticeTitle };

  const [responses, setResponses] = useState(() => new Map<number, QuizResponse | null>([...attempt.answers].map(([pos, a]) => [pos, a.response])));
  // In immediate-feedback exams, a submitted answer is locked and shows its result.
  const [submitted, setSubmitted] = useState(() => new Set(immediate ? attempt.answers.keys() : []));
  /** Written questions without a key whose model answer has been opened. */
  const [revealed, setRevealed] = useState<ReadonlySet<number>>(() => new Set());
  const [position, setPosition] = useState(() => Math.max(0, attempt.items.findIndex((_, i) => !attempt.answers.has(i))));
  const [listing, setListing] = useState(false);
  const finishing = useRef(false);

  const deadline = attempt.config.timeLimit > 0 ? attempt.startedAt + attempt.config.timeLimit * 60_000 : null;
  const [remaining, setRemaining] = useState(() => (deadline ? deadline - Date.now() : null));

  const item = attempt.items[position];
  const response = responses.get(position) ?? null;
  const locked = submitted.has(position);
  const isLast = position === total - 1;
  const needsSubmit = immediate && !locked && waitsForSubmit(item);
  /** The button that ends the exam is at the foot on the last question, unless an answer still waits there to be handed in; else it is above. */
  const endsAtFoot = isLast && !needsSubmit;

  const persist = (pos: number, value: QuizResponse | null) =>
    saveAnswer(db, attempt.id, pos, attempt.items[pos], value, Date.now()).catch((e: unknown) => {
      console.warn('Failed to save answer', e);
      toast(t.review.notSaved, 'warning');
    });

  const finish = async () => {
    if (finishing.current) return;
    finishing.current = true;
    // In immediate mode an answer given in steps is only saved on "submit"; keep it anyway.
    if (immediate) {
      const pending = [...responses].filter(([pos, value]) => !submitted.has(pos) && isAnswered(value));
      await Promise.all(pending.map(([pos, value]) => persist(pos, value)));
    }
    await finishAttempt(db, attempt.id, Date.now());
    // The cache is refreshed when this page is left (see below).
    void navigate(`/exam/${attempt.id}/result`, { replace: true });
  };
  const latestFinish = useRef(finish);
  useEffect(() => {
    latestFinish.current = finish;
  });

  // Answers are saved as you go without touching the query cache; refresh the
  // cached lists (and this attempt) however the page is left.
  useEffect(() => () => void invalidate(), [invalidate]);

  // Countdown for timed exams; finishes by itself at zero.
  useEffect(() => {
    if (!deadline) return;
    const timer = setInterval(() => {
      const left = deadline - Date.now();
      setRemaining(left);
      if (left <= 0) {
        clearInterval(timer);
        toast(t.exam.timeUp, 'stopwatch-outline');
        void latestFinish.current();
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [deadline]);

  const go = (to: number) => {
    setPosition(Math.min(total - 1, Math.max(0, to)));
    setListing(false);
    window.scrollTo({ top: 0 });
  };

  const submit = (pos: number, value: QuizResponse) => {
    // The options are closed now, and in some browsers a closed button in focus swallows every key.
    focusedOption()?.blur();
    setSubmitted((s) => new Set(s).add(pos));
    const outcome = grade(attempt.items[pos], value);
    if (outcome === 'correct') haptics.success();
    else if (outcome !== 'partial') haptics.error();
    void persist(pos, value);
  };

  const onChange = (value: QuizResponse) => {
    if (locked) return;
    setResponses((r) => new Map(r).set(position, value));
    if (!immediate) {
      haptics.tap();
      void persist(position, value);
      return;
    }
    // Single-answer questions are submitted when picked; answers given in steps wait for the button.
    if (!waitsForSubmit(item)) submit(position, value);
    else haptics.tap();
  };
  const reveal = () => setRevealed((r) => new Set(r).add(position));

  const states: QuestionState[] = attempt.items.map((one, i) => {
    if (!isAnswered(responses.get(i))) return null;
    if (!submitted.has(i)) return 'answered';
    const outcome = grade(one, responses.get(i));
    return outcome === 'skipped' ? null : outcome;
  });
  const unanswered = states.filter((s) => s === null).length;

  const confirmFinish = async () => {
    if (unanswered > 0 && !(await confirm({ title: words.finishTitle, message: t.exam.finishConfirmMessage(unanswered), confirm: words.finish, cancel: t.common.cancel }))) return;
    void finish();
  };
  // Back to where it was started or picked up; for one opened by its address, to the page that lists it.
  const goBack = useGoBack(attempt.courseIds.length === 1 ? courseExamsPath(attempt.courseIds[0]) : '/exams');
  const leave = async () => {
    if (await confirm({ title: words.leaveTitle, message: t.exam.leaveMessage, confirm: t.exam.leave, cancel: t.common.cancel })) goBack();
  };

  // By the keys' places, so they work with a Persian keyboard as well.
  const onKey = (e: KeyboardEvent) => {
    if (keyboardTaken(e) || e.repeat) return;
    const act = (() => {
      if (e.code === 'ArrowLeft') return isLast ? undefined : () => go(position + 1);
      if (e.code === 'ArrowRight') return position === 0 ? undefined : () => go(position - 1);
      const key = keyOf(item);
      const opened = item.kind !== 'open' || response !== null || (!key && revealed.has(position));
      if (e.code === 'Space' || e.code === 'Enter' || e.code === 'NumpadEnter') {
        // As in any form: Space presses the option in focus, unless it is the one picked already; Enter goes on once there is an answer.
        const option = focusedOption();
        if (option && (e.code === 'Space' ? option.role !== 'radio' || option.ariaChecked !== 'true' : !isAnswered(response))) return undefined;
        if (!opened && !locked) return key ? () => onChange(tickResponse([], key.length)) : reveal;
        if (needsSubmit && isAnswered(response)) return () => response && submit(position, response);
        if (isAnswered(response)) return isLast ? () => void confirmFinish() : () => go(position + 1);
        return undefined;
      }
      const n = Number(/^(?:Digit|Numpad)([1-9])$/.exec(e.code)?.[1] ?? 0) - 1;
      if (n < 0 || locked || !opened) return undefined;
      const pick = (value: QuizResponse) => () => {
        // Otherwise the next Space would press an option clicked before, and change the answer back.
        focusedOption()?.blur();
        onChange(value);
      };
      if (key) return n < key.length ? pick(togglePoint(item, response, n)) : undefined;
      if (item.kind === 'choice') return n < item.options.length ? pick(toggleChoice(item, response, n)) : undefined;
      if (item.kind === 'truefalse') return n < 2 ? pick({ kind: 'truefalse', value: n === 0 }) : undefined;
      return n < SELF_GRADES.length ? pick({ kind: 'open', selfGrade: SELF_GRADES[n].value }) : undefined;
    })();
    if (!act) return;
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
  useBackCloses(() => setListing(false), listing);

  return (
    <FocusFrame
      title={attempt.title}
      leaveLabel={t.exam.leave}
      onLeave={() => void leave()}
      top
      aside={<Navigator panel states={states} position={position} onGo={go} />}
      progress={
        <div className={styles.place}>
          <button type="button" className={styles.placeButton} onClick={() => setListing(true)} aria-haspopup="dialog">
            {t.exam.questionOf(position + 1, total)}
            <Icon name="chevron-down" size={15} />
          </button>
          <ProgressBar value={(total - unanswered) / total} height={8} color="var(--on-scene-accent)" track="var(--scene-track)" label={t.exams.answered(total - unanswered, total)} />
        </div>
      }
      actions={
        <>
          {remaining !== null ? (
            <span role="timer" aria-label={t.exam.timeLeft} className={cx(styles.clock, remaining < 60_000 && styles.late)}>
              <Icon name="time-outline" size={18} />
              {faClock(remaining)}
            </span>
          ) : null}
          {endsAtFoot ? null : (
            <Button variant="glass" icon="flag-outline" onClick={() => void confirmFinish()}>
              {words.finish}
            </Button>
          )}
        </>
      }
      footer={
        <div className={styles.steps}>
          <Button variant="glass" size="lg" icon="arrow-back" disabled={position === 0} onClick={() => go(position - 1)}>
            {t.common.previous}
          </Button>
          {needsSubmit ? (
            <Button size="lg" icon="checkmark" disabled={!isAnswered(response)} onClick={() => response && submit(position, response)}>
              {keyOf(item) ? t.exam.submitMarks : t.exam.submit}
            </Button>
          ) : endsAtFoot ? (
            <Button size="lg" icon="flag" onClick={() => void confirmFinish()}>
              {words.finish}
            </Button>
          ) : (
            <Button size="lg" icon="arrow-forward" iconAfter variant={isAnswered(response) ? 'primary' : 'glass'} onClick={() => go(position + 1)}>
              {t.common.next}
            </Button>
          )}
          {/* Past a question that still waits for its answer to be handed in. */}
          {needsSubmit && !isLast ? (
            <Button variant="glass" size="lg" icon="arrow-forward" iconAfter onClick={() => go(position + 1)}>
              {t.common.next}
            </Button>
          ) : null}
        </div>
      }>
      <QuizItemView
        key={position}
        item={item}
        response={response}
        onChange={onChange}
        mode={locked ? 'feedback' : 'answering'}
        revealed={revealed.has(position)}
        onReveal={reveal}
      />
      {listing ? (
        <Dialog label={t.exam.questions} onClose={() => setListing(false)}>
          <Navigator states={states} position={position} onGo={go} />
        </Dialog>
      ) : null}
    </FocusFrame>
  );
}
