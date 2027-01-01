import type { Question } from '@/catalog/types';
import { t } from '@/i18n/fa';
import { Button, Text } from '@/ui';

import { practiceConfig, PRACTICE_SIZE, practiceSet } from '../bank';
import { useLastAnswers, useStartExam } from '../hooks';
import { kindOfCourse } from '../kinds';
import styles from './quiz.module.css';

export interface PracticeButtonsProps {
  courseId: string;
  /** What the practice is about, for its name in the results. */
  subject: string;
  questions: readonly Question[];
  /** `lg`: the main thing on its page, with a line under it. `sm`: one button, on a card among others. */
  size?: 'sm' | 'lg';
}

/**
 * Practice of a set of questions: the next ten, chosen from how they went so far. A
 * multiple-choice set is quick to go through, so it can also be asked whole.
 */
export function PracticeButtons({ courseId, subject, questions, size = 'lg' }: PracticeButtonsProps) {
  const answers = useLastAnswers().data;
  const { start, busy } = useStartExam();
  const sitting = answers ? practiceSet(questions, answers) : [];
  const go = (asked: readonly Question[]) => void start(practiceConfig(asked), t.practice.examTitle(subject));
  const next = (
    <Button icon="create-outline" size={size} variant={size === 'lg' ? 'primary' : 'tonal'} loading={busy} disabled={!answers} onClick={() => go(sitting)}>
      {t.practice.start(answers ? sitting.length : Math.min(questions.length, PRACTICE_SIZE))}
    </Button>
  );
  if (size === 'sm') return next;
  const whole = kindOfCourse(courseId) === 'test' && answers && questions.length > sitting.length;
  return (
    <div className={styles.practise}>
      <div>
        {next}
        {whole ? (
          <Button size={size} variant="outline" disabled={busy} onClick={() => go(questions)}>
            {t.practice.startAll(questions.length)}
          </Button>
        ) : null}
      </div>
      <Text as="p" variant="caption" color="muted" center>
        {t.practice.startHint}
      </Text>
    </div>
  );
}
