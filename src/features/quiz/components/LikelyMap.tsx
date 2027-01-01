import { useEffect, useRef } from 'react';
import { Link } from 'react-router';

import type { OpenQuestion } from '@/catalog/types';
import { plainText } from '@/features/search/search';
import { t } from '@/i18n/fa';
import { faDigits } from '@/lib/format';
import { cx, Text } from '@/ui';

import { countKnown, type LastAnswer } from '../likely';
import styles from './likely.module.css';
import quiz from './quiz.module.css';

export interface LikelyGroup {
  /** The chapter the questions are of; null where there is only one group, named by the map's title. */
  title: string | null;
  questions: readonly OpenQuestion[];
}

export interface LikelyMapProps {
  title: string;
  groups: readonly LikelyGroup[];
  currentId: string;
  answers: ReadonlyMap<string, LastAnswer>;
  pathOf: (question: OpenQuestion) => string;
  /** A question has been picked. */
  onGo?: () => void;
  /** Beside the question, on a pane of glass; otherwise in a window of its own. */
  panel?: boolean;
}

/** The questions read together, as numbered leaves chapter by chapter: how each one stands, and a way to any of them. */
export function LikelyMap({ title, groups, currentId, answers, pathOf, onGo, panel }: LikelyMapProps) {
  const body = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Keeps the question being read in sight in a long list, without moving the page.
    const box = body.current;
    const leaf = box?.querySelector<HTMLElement>('[aria-current]');
    if (!box || !leaf) return;
    const { top, bottom } = leaf.getBoundingClientRect();
    const frame = box.getBoundingClientRect();
    if (top < frame.top || bottom > frame.bottom) box.scrollTo({ top: box.scrollTop + (top + bottom) / 2 - (frame.top + frame.bottom) / 2 });
  }, [currentId]);

  const questions = groups.flatMap((group) => group.questions);
  const numbers = new Map(questions.map((q, i) => [q.id, i + 1]));
  return (
    <nav data-glass={panel || undefined} aria-label={t.exam.questions} className={cx(quiz.navigator, panel && quiz.panel, styles.map)}>
      <div className="row between" style={{ gap: 12 }}>
        <Text as="h2" weight="bold" bidi lines={2}>
          {title}
        </Text>
        <Text variant="caption" color="muted" style={{ flex: 'none' }}>
          {t.common.of(countKnown(questions, answers), questions.length)}
        </Text>
      </div>
      <div ref={body} className={styles.mapBody}>
        {groups.map((group, i) => (
          <div key={group.title ?? i} className="col" style={{ gap: 8 }}>
            {group.title ? (
              <Text as="h3" variant="caption" weight="semibold" color="muted" bidi lines={1} title={group.title}>
                {group.title}
              </Text>
            ) : null}
            <div className={styles.leaves}>
              {group.questions.map((question) => {
                const outcome = answers.get(question.id)?.outcome;
                const number = numbers.get(question.id) ?? 0;
                return (
                  <Link
                    key={question.id}
                    to={pathOf(question)}
                    replace
                    onClick={onGo}
                    className={quiz.number}
                    data-state={outcome && outcome !== 'skipped' ? outcome : undefined}
                    aria-current={question.id === currentId ? 'page' : undefined}
                    aria-label={t.likely.questionState(number, t.likely.standing[outcome ?? 'new'])}
                    title={startOf(plainText(question.prompt))}>
                    {faDigits(number)}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </nav>
  );
}

/** As much of a question as tells it from the others, for a leaf's tooltip. */
const startOf = (text: string) => (text.length > 140 ? `${text.slice(0, 140).replace(/\s+\S*$/, '')}…` : text);
