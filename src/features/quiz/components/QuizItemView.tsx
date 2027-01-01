/**
 * Draws one exam question of any kind.
 *
 * mode:
 *  - answering: the answer can still be changed
 *  - feedback:  answer locked, right/wrong shown (exams that show it at once)
 *  - review:    same as feedback, on the result page
 */
import { useEffect, useRef, useState, type CSSProperties, type ReactNode, type Ref } from 'react';

import { takeFocus } from '@/app/keyboard';
import type { RichText } from '@/catalog/types';
import { t } from '@/i18n/fa';
import { faDigits } from '@/lib/format';
import { useSettings } from '@/settings/store';
import { Button, cx, Icon, Kbd, Pill, Surface, Text, type IconName, type Tone } from '@/ui';
import { RichContent } from '@/ui/rich/RichContent';

import { grade, keyOf, pointsOf, tickResponse } from '../grading';
import type { ChoiceItem, OpenItem, Outcome, QuizItem, QuizResponse, SelfGrade, TrueFalseItem } from '../types';
import styles from './quiz.module.css';

export type QuizItemMode = 'answering' | 'feedback' | 'review';

export interface QuizItemViewProps {
  item: QuizItem;
  response: QuizResponse | null;
  onChange?: (response: QuizResponse) => void;
  mode: QuizItemMode;
  /** A written question without a key: its model answer is on the page. */
  revealed?: boolean;
  onReveal?: () => void;
  /** Already on paper (the list of results): the question gets no card of its own. */
  inCard?: boolean;
  /** Above the question, on its card. */
  head?: ReactNode;
}

export function QuizItemView(props: QuizItemViewProps) {
  const { item, response, mode, inCard, head } = props;
  const scale = useSettings((s) => s.textScale);
  const showResult = mode !== 'answering';
  // On the result page each card says at its top how its question went.
  const outcome = mode === 'feedback' && item.kind !== 'open' ? grade(item, response) : null;
  // In a short window, whether the answer just given was right, and why, comes up from behind the buttons at the foot.
  const result = useRef<HTMLDivElement>(null);
  const before = useRef(outcome);
  useEffect(() => {
    if (outcome && !before.current) result.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    before.current = outcome;
  }, [outcome]);
  const prompt = (
    <>
      {head}
      {item.origin === 'card' ? (
        <div>
          <Pill icon="albums-outline" size="sm">
            {t.exam.generated}
          </Pill>
        </div>
      ) : null}
      <div className={styles.promptText}>
        <RichContent blocks={item.prompt} scale={scale * (inCard ? 1.08 : 1.3)} compact />
      </div>
      {isMulti(item) ? (
        <Text as="p" variant="caption" color="muted">
          {t.exam.multiHint}
        </Text>
      ) : null}
    </>
  );
  return (
    <div className={inCard ? styles.inCard : styles.item}>
      {inCard ? (
        prompt
      ) : (
        <Surface ref={takeFocus} tabIndex={-1} className={styles.prompt}>
          {prompt}
        </Surface>
      )}
      {item.kind === 'choice' ? <ChoiceBody {...props} item={item} /> : null}
      {item.kind === 'truefalse' ? <TrueFalseBody {...props} item={item} /> : null}
      {item.kind === 'open' ? keyOf(item) ? <KeyedBody {...props} item={item} /> : <OpenBody {...props} item={item} /> : null}
      {outcome || (showResult && item.explanation.length > 0) ? <Feedback ref={result} outcome={outcome} explanation={item.explanation} /> : null}
    </div>
  );
}

const isMulti = (item: QuizItem) => item.kind === 'choice' && item.correct.length > 1;

const LETTERS = ['الف', 'ب', 'ج', 'د', 'هـ', 'و', 'ز', 'ح'];

type OptionState = 'idle' | 'selected' | 'correct' | 'wrong' | 'missed' | 'missedPoint';

/** What stands in an option's box instead of its letter; the right option carries a tick whether it was picked or missed. */
const MARKS: Partial<Record<OptionState, IconName>> = { selected: 'checkmark', correct: 'checkmark', wrong: 'close', missed: 'checkmark', missedPoint: 'close' };

/** One thing to pick: an option, a point of a key. */
function Option({ state, square, checked, role, hint, mark, onPick, children, title }: {
  state: OptionState;
  square?: boolean;
  checked: boolean;
  role: 'radio' | 'checkbox';
  /** Its key on the keyboard. */
  hint?: number;
  /** In the box while nothing is picked. */
  mark?: string;
  onPick?: () => void;
  title?: string;
  children: ReactNode;
}) {
  const filled = state === 'selected' || state === 'correct' || state === 'wrong';
  const icon = MARKS[state];
  return (
    <button type="button" role={role} aria-checked={checked} disabled={!onPick} onClick={onPick} title={title} data-paper className={cx(styles.option, styles[state], filled && styles.filled, square && styles.square)}>
      <span className={styles.marker}>{icon ? <Icon name={icon} size={18} /> : mark}</span>
      <span className="grow">{children}</span>
      {onPick && hint && hint <= 9 ? <Kbd>{faDigits(hint)}</Kbd> : null}
    </button>
  );
}

/** What picking option `index` of a choice question answers. */
export function toggleChoice(item: ChoiceItem, response: QuizResponse | null, index: number): QuizResponse {
  const selected = response?.kind === 'choice' ? response.selected : [];
  if (!isMulti(item)) return { kind: 'choice', selected: [index] };
  return { kind: 'choice', selected: selected.includes(index) ? selected.filter((i) => i !== index) : [...selected, index].sort((a, b) => a - b) };
}

/** What ticking (or unticking) a point of a question's key answers. */
export function togglePoint(item: QuizItem, response: QuizResponse | null, index: number): QuizResponse {
  const ticks = (response?.kind === 'open' ? response.ticks : undefined) ?? [];
  return tickResponse(ticks.includes(index) ? ticks.filter((i) => i !== index) : [...ticks, index], keyOf(item)?.length ?? 0);
}

function ChoiceBody({ item, response, onChange, mode }: QuizItemViewProps & { item: ChoiceItem }) {
  const scale = useSettings((s) => s.textScale);
  const multi = isMulti(item);
  const selected = response?.kind === 'choice' ? response.selected : [];
  const stateOf = (index: number): OptionState => {
    const isSelected = selected.includes(index);
    if (mode === 'answering') return isSelected ? 'selected' : 'idle';
    if (item.correct.includes(index)) return isSelected ? 'correct' : 'missed';
    return isSelected ? 'wrong' : 'idle';
  };
  return (
    <div className={styles.options} role={multi ? 'group' : 'radiogroup'}>
      {item.options.map((option, index) => (
        <Option
          key={index}
          role={multi ? 'checkbox' : 'radio'}
          square={multi}
          state={stateOf(index)}
          checked={selected.includes(index)}
          mark={LETTERS[index] ?? faDigits(index + 1)}
          title={mode !== 'answering' && item.correct.includes(index) ? t.exam.rightOption : undefined}
          hint={index + 1}
          onPick={mode === 'answering' && onChange ? () => onChange(toggleChoice(item, response, index)) : undefined}>
          <RichContent blocks={option} scale={scale} compact />
        </Option>
      ))}
    </div>
  );
}

function TrueFalseBody({ item, response, onChange, mode }: QuizItemViewProps & { item: TrueFalseItem }) {
  const value = response?.kind === 'truefalse' ? response.value : null;
  return (
    <div className={styles.row} role="radiogroup">
      {[true, false].map((option, i) => {
        const isSelected = value === option;
        const state = mode === 'answering' ? (isSelected ? 'selected' : 'idle') : option === item.answer ? (isSelected ? 'correct' : 'missed') : isSelected ? 'wrong' : 'idle';
        const pick = mode === 'answering' && onChange ? () => onChange({ kind: 'truefalse', value: option }) : undefined;
        return (
          <button key={String(option)} type="button" role="radio" aria-checked={isSelected} disabled={!pick} onClick={pick} data-paper className={cx(styles.option, styles[state])}>
            <Icon name={option ? 'checkmark-circle' : 'close-circle'} size={23} style={{ color: 'var(--mark)' }} />
            {option ? t.exam.trueLabel : t.exam.falseLabel}
            {pick ? <Kbd>{faDigits(i + 1)}</Kbd> : null}
          </button>
        );
      })}
    </div>
  );
}

/** How a written answer without a key is marked by oneself, in the order of the keys 1, 2, 3. */
export const SELF_GRADES: readonly { value: SelfGrade; color: string; ground: string; icon: IconName }[] = [
  { value: 'wrong', color: 'var(--danger)', ground: 'var(--danger-soft)', icon: 'close' },
  { value: 'partial', color: 'var(--warning)', ground: 'var(--warning-soft)', icon: 'remove' },
  { value: 'correct', color: 'var(--success)', ground: 'var(--success-soft)', icon: 'checkmark' },
];

/** "Write it down first", and the button that shows what the answer should have been. */
function WriteFirst({ label, icon, onOpen }: { label: string; icon: IconName; onOpen?: () => void }) {
  return (
    <div className={styles.write}>
      <Text as="p" variant="label" className="on-photo">
        <Icon name="pencil-outline" size={18} />
        {t.exam.keyHint}
      </Text>
      <Button size="lg" variant="onHero" icon={icon} onClick={onOpen} hint={<Kbd>{t.review.keySpace}</Kbd>}>
        {label}
      </Button>
    </div>
  );
}

function OpenBody({ item, response, onChange, mode, revealed, onReveal }: QuizItemViewProps & { item: OpenItem }) {
  const scale = useSettings((s) => s.textScale);
  const graded = response?.kind === 'open' ? response.selfGrade : null;
  const answering = mode === 'answering';
  if (answering && !revealed && graded === null) return <WriteFirst label={t.exam.showModelAnswer} icon="eye-outline" onOpen={onReveal} />;
  return (
    <div className={styles.opened}>
      <div data-paper className={cx(styles.model, styles.tint)} style={{ '--edge': 'var(--accent-bright)', '--ground': 'var(--accent-soft)' } as CSSProperties}>
        <Text as="h3" variant="caption" weight="bold" color="muted">
          {t.exam.modelAnswer}
        </Text>
        <RichContent blocks={item.answer} scale={scale} compact />
      </div>
      <Text as="p" variant="label" weight="medium" center className="on-photo">
        {t.exam.selfGradePrompt}
      </Text>
      <div className={styles.row} role="radiogroup" aria-label={t.exam.selfGradePrompt}>
        {SELF_GRADES.map((g, i) => {
          const active = graded === g.value;
          return (
            <button
              key={g.value}
              type="button"
              role="radio"
              aria-checked={active}
              disabled={!answering}
              onClick={() => onChange?.({ kind: 'open', selfGrade: g.value })}
              data-paper className={cx(styles.option, !answering && !active && styles.faded)}
              style={active ? ({ '--line': g.color, '--ground': g.ground, color: g.color } as CSSProperties) : undefined}>
              <Icon name={g.icon} size={19} style={{ color: g.color }} />
              {t.exam.selfGrade[g.value]}
              {answering ? <Kbd>{faDigits(i + 1)}</Kbd> : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/**
 * A written question with a mark key. The answer is written on paper first; opening the key
 * counts as having answered (with nothing ticked yet), then each key point the answer made is
 * ticked, and the grade follows from them. The full answer stays a click away under the key.
 */
function KeyedBody({ item, response, onChange, mode }: QuizItemViewProps & { item: OpenItem }) {
  const scale = useSettings((s) => s.textScale);
  const key = keyOf(item) ?? [];
  const marked = response?.kind === 'open' ? response : null;
  const ticks = new Set(marked?.ticks ?? []);
  const answering = mode === 'answering';
  const [full, setFull] = useState(false);
  const points = pointsOf(item, response);

  if (answering && marked === null) return <WriteFirst label={t.exam.showKey} icon="key-outline" onOpen={() => onChange?.(tickResponse([], key.length))} />;

  // While marking, the count only counts; once marked, it is coloured like the outcome.
  const tally = answering || !points ? 'var(--primary)' : points.got === points.of ? 'var(--success)' : points.got > 0 ? 'var(--warning)' : 'var(--danger)';
  return (
    <div className={styles.opened}>
      <div data-paper className={styles.keyHead}>
        <Icon name="key-outline" size={21} />
        <div className="grow">
          <Text as="h3" weight="bold">
            {t.exam.markKey}
          </Text>
          {answering ? (
            <Text as="p" variant="caption" color="muted">
              {t.exam.tickPrompt}
            </Text>
          ) : null}
        </div>
        {points ? (
          <span className={styles.tally} style={{ color: tally }} aria-live="polite">
            {t.exam.pointsOf(points.got, points.of)}
          </span>
        ) : null}
      </div>
      <div className={styles.options}>
        {key.map((point, index) => (
          <Option
            key={index}
            role="checkbox"
            square
            checked={ticks.has(index)}
            state={ticks.has(index) ? (answering ? 'selected' : 'correct') : answering ? 'idle' : 'missedPoint'}
            title={!answering && !ticks.has(index) ? t.exam.missedPoint : undefined}
            hint={index + 1}
            onPick={answering && onChange ? () => onChange(togglePoint(item, response, index)) : undefined}>
            <RichContent blocks={point} scale={scale} compact />
          </Option>
        ))}
      </div>
      <div className="center">
        <Button variant={mode === 'review' ? 'ghost' : 'glass'} size="sm" icon={full ? 'chevron-up' : 'document-text-outline'} onClick={() => setFull((f) => !f)}>
          {full ? t.exam.hideFullAnswer : t.exam.fullAnswer}
        </Button>
      </div>
      {full ? (
        <div data-paper className={styles.model} style={{ animation: 'rise-in 0.28s var(--ease-out)' }}>
          <RichContent blocks={item.answer} scale={scale} compact />
        </div>
      ) : null}
    </div>
  );
}

const OUTCOME_UI: Record<Outcome, { tone: Tone; icon: IconName }> = {
  correct: { tone: 'success', icon: 'checkmark-circle' },
  partial: { tone: 'warning', icon: 'remove-circle' },
  wrong: { tone: 'danger', icon: 'close-circle' },
  skipped: { tone: 'neutral', icon: 'ellipse-outline' },
};

export function OutcomePill({ outcome }: { outcome: Outcome }) {
  const ui = OUTCOME_UI[outcome];
  return (
    <Pill tone={ui.tone} icon={ui.icon}>
      {t.exam.outcome[outcome]}
    </Pill>
  );
}

function Feedback({ outcome, explanation, ref }: { outcome: Outcome | null; explanation: RichText; ref?: Ref<HTMLDivElement> }) {
  const scale = useSettings((s) => s.textScale);
  return (
    <div ref={ref} data-paper className={styles.feedback} aria-live="polite">
      {outcome ? <OutcomePill outcome={outcome} /> : null}
      {explanation.length > 0 ? (
        <div>
          <Text as="h3" variant="caption" weight="bold" color="muted">
            {t.exam.explanation}
          </Text>
          <RichContent blocks={explanation} scale={scale} compact />
        </div>
      ) : null}
    </div>
  );
}
