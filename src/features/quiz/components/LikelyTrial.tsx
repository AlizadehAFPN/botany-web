import { Link, useNavigate } from 'react-router';

import type { Course } from '@/catalog/types';
import { courseArt } from '@/features/library/courseArt';
import { t } from '@/i18n/fa';
import { randomSeed } from '@/lib/random';
import { Button, confirm, HeroCard, HeroChip, Icon, ProgressBar, Text } from '@/ui';

import { outOf20 } from '../grading';
import { useAttempts, useCreateExam, useLastAnswers } from '../hooks';
import { countKnown, LIKELY_EXAM_QUESTIONS, trialConfig, trialMark, trialSet, type LikelyPart } from '../likely';
import { MINUTES_PER_QUESTION } from '../mock';
import styles from './likely.module.css';

/** The trial exam made of a course's likely questions: starts one, picks up the one left open, and shows how the last one went. */
export function LikelyTrial({ course, parts }: { course: Course; parts: readonly LikelyPart[] }) {
  const attempts = useAttempts();
  const answers = useLastAnswers().data;
  const create = useCreateExam();
  const navigate = useNavigate();
  const questions = parts.flatMap((part) => part.questions);
  const known = answers ? countKnown(questions, answers) : 0;
  const count = Math.min(LIKELY_EXAM_QUESTIONS, questions.length);
  const minutes = count * MINUTES_PER_QUESTION;
  const mine = (attempts.data ?? []).filter((a) => a.mock === trialMark(course.id));
  const open = mine.find((a) => a.finishedAt === null);
  const last = mine.find((a) => a.finishedAt !== null && a.score !== null);

  const start = async () => {
    if (!answers) return;
    if (!(await confirm({ title: t.mock.confirmTitle, message: t.mock.confirmMessage(count, minutes), confirm: t.mock.go, cancel: t.common.cancel }))) return;
    const id = await create.mutateAsync({ config: trialConfig(course.id, trialSet(parts, answers, randomSeed())), title: t.likely.trialTitle(course.title) });
    if (id) void navigate(`/exam/${id}`);
  };

  return (
    <HeroCard pattern="plots" seed={4} className={styles.trial}>
      <div className="row between" style={{ flexWrap: 'wrap', gap: '6px 12px' }}>
        <HeroChip glyph={courseArt(course).glyph}>{course.title}</HeroChip>
        {last?.score != null ? (
          <Link to={`/exam/${last.id}/result`} className={styles.lastGrade}>
            {t.mock.last}
            <b>{t.exam.outOf20(outOf20(last.score))}</b>
            <Icon name="chevron-forward" size={15} />
          </Link>
        ) : null}
      </div>
      <div>
        <Text as="h2" variant="headline" weight="extrabold" color="onHero">
          {t.common.questions(questions.length)}
        </Text>
        <Text as="p" variant="label" color="onHeroMuted">
          {t.likely.intro}
        </Text>
      </div>
      <div className={styles.meter}>
        <ProgressBar value={known / questions.length} color="var(--accent-bright)" track="rgb(255 255 255 / 0.22)" height={8} />
        <Text as="p" variant="caption" color="onHeroMuted">
          {t.likely.progress(known, questions.length)}
        </Text>
      </div>
      <div className={styles.trialGo}>
        {open ? (
          <Button to={`/exam/${open.id}`} icon="play" size="lg" variant="onHero">
            {t.likely.trialResume}
          </Button>
        ) : (
          <Button icon="ribbon" size="lg" variant="onHero" disabled={!answers} loading={create.isPending} onClick={() => void start()}>
            {t.likely.trial}
          </Button>
        )}
        <Text as="p" variant="caption" color="onHeroMuted">
          {t.likely.trialPlan(count, Math.min(count, parts.length), minutes)}
        </Text>
      </div>
    </HeroCard>
  );
}
