import { Link } from 'react-router';

import type { Question } from '@/catalog/types';
import { plainText } from '@/features/search/search';
import { t } from '@/i18n/fa';
import { faDigits } from '@/lib/format';
import { cx, Text } from '@/ui';
import { useCurrentInView } from '@/ui/currentInView';

import { masteryOf, type LastAnswers } from '../standing';
import styles from './questions.module.css';
import quiz from './quiz.module.css';

export interface MapGroup {
  /** The chapter the questions are of; null where there is only one group, named by the map's title. */
  title: string | null;
  questions: readonly Question[];
}

export interface QuestionMapProps {
  title: string;
  groups: readonly MapGroup[];
  currentId: string;
  answers: LastAnswers;
  pathOf: (question: Question) => string;
  /** A question has been picked. */
  onGo?: () => void;
  /** Beside the question, on a pane of glass; otherwise in a window of its own. */
  panel?: boolean;
}

/** The questions read together, as numbered leaves chapter by chapter: how each one stands, and a way to any of them. */
export function QuestionMap({ title, groups, currentId, answers, pathOf, onGo, panel }: QuestionMapProps) {
  const body = useCurrentInView<HTMLDivElement>(currentId);
  const questions = groups.flatMap((group) => group.questions);
  const numbers = new Map(questions.map((q, i) => [q.id, i + 1]));
  return (
    <nav data-glass={panel || undefined} aria-label={t.exam.questions} className={cx(quiz.navigator, panel && quiz.panel, styles.map)}>
      <div className="row between" style={{ gap: 12 }}>
        <Text as="h2" weight="bold" bidi lines={2}>
          {title}
        </Text>
        <Text variant="caption" color="muted" style={{ flex: 'none' }}>
          {t.common.of(masteryOf(questions, answers).known, questions.length)}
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
                    aria-label={t.practice.questionState(number, t.practice.standing[outcome ?? 'new'])}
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
