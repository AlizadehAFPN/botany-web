import { useState, type CSSProperties } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router';

import { Page } from '@/app/Page';
import { outOf20, scoreAnswers } from '@/features/quiz/grading';
import { OutcomePill, QuizItemView } from '@/features/quiz/components/QuizItemView';
import styles from '@/features/quiz/components/quiz.module.css';
import { useAttempt, useRetryMistakes } from '@/features/quiz/hooks';
import type { Attempt, Outcome } from '@/features/quiz/types';
import { t } from '@/i18n/fa';
import { faDate, faDigits, faNumber } from '@/lib/format';
import { Button, HeroCard, Loading, SectionHeader, SegmentedControl, SunDial, Surface, Text } from '@/ui';

import { ExamNotFound } from './Exam';

export function ExamResultPage() {
  const { attemptId = '' } = useParams();
  const attempt = useAttempt(attemptId);
  if (!attempt.isFetchedAfterMount) return <Loading />;
  if (!attempt.data) return <ExamNotFound />;
  if (attempt.data.finishedAt === null) return <Navigate to={`/exam/${attemptId}`} replace />;
  return <Result key={attemptId} attempt={attempt.data} />;
}

type Filter = 'all' | 'mistakes';

const PARTS: readonly { outcome: Outcome; color: string }[] = [
  { outcome: 'correct', color: 'var(--success)' },
  { outcome: 'partial', color: 'var(--warning)' },
  { outcome: 'wrong', color: 'var(--danger)' },
  { outcome: 'skipped', color: 'var(--border-strong)' },
];

function Result({ attempt }: { attempt: Attempt }) {
  const navigate = useNavigate();
  const retry = useRetryMistakes();
  const outcomes: Outcome[] = attempt.items.map((_, i) => attempt.answers.get(i)?.outcome ?? 'skipped');
  const result = scoreAnswers(attempt.items, (i) => attempt.answers.get(i)?.response);
  const mistakes = outcomes.filter((o) => o !== 'correct').length;
  // After an exam the mistakes are what is worth reading again: one click leaves only them.
  const [filter, setFilter] = useState<Filter>('all');
  const canFilter = mistakes > 0 && mistakes < outcomes.length;
  const shown = attempt.items.map((item, i) => ({ item, i })).filter(({ i }) => !canFilter || filter === 'all' || outcomes[i] !== 'correct');

  const retryMistakes = async () => {
    const id = await retry.mutateAsync({ attempt, title: t.exams.retryTitle(attempt.title) });
    if (id) void navigate(`/exam/${id}`);
  };

  return (
    <Page title={t.result.title} crumbs={[{ label: t.exams.title, to: '/exams' }]}>
      <div className={styles.resultGrid}>
        <div className={styles.resultSide}>
          <HeroCard pattern="rings" seed={3} className={styles.mark}>
            <SunDial value={result.ratio} size={180} trackColor="rgb(255 255 255 / 0.22)" rays={40} weight={3.5}>
              {/* Graded out of 20, as the exam itself is. */}
              <Text variant="hero" weight="extrabold" color="onHero" style={{ lineHeight: 1.25 }}>
                {faNumber(outOf20(result.ratio), 2)}
              </Text>
              <Text variant="label" weight="bold" color="onHeroMuted">
                {t.exam.ofTwenty}
              </Text>
            </SunDial>
            <Text as="h1" variant="title" weight="bold" color="onHero" bidi style={{ marginTop: 8 }}>
              {attempt.title}
            </Text>
            <Text as="p" variant="label" color="onHeroMuted">
              {faDate(attempt.finishedAt ?? attempt.startedAt)}
            </Text>
            {mistakes === 0 ? (
              <Text as="p" weight="semibold" color="onHero">
                {t.result.perfect}
              </Text>
            ) : null}
          </HeroCard>
          <Surface className={styles.breakdown}>
            <div className={styles.bar} aria-hidden>
              {PARTS.map((part) => (result.counts[part.outcome] > 0 ? <span key={part.outcome} style={{ flex: result.counts[part.outcome], background: part.color }} /> : null))}
            </div>
            <div className={styles.counts}>
              {PARTS.map((part) => (
                <div key={part.outcome} style={{ '--fg': part.color } as CSSProperties}>
                  <b>{faDigits(result.counts[part.outcome])}</b>
                  <span>{t.exam.outcome[part.outcome]}</span>
                </div>
              ))}
            </div>
            <div className={styles.after}>
              {mistakes > 0 ? (
                <Button icon="refresh" loading={retry.isPending} onClick={() => void retryMistakes()}>
                  {`${t.result.retryMistakes} (${faDigits(mistakes)})`}
                </Button>
              ) : null}
              <Button to="/exam/new" icon="add" variant={mistakes > 0 ? 'tonal' : 'primary'}>
                {t.result.newExam}
              </Button>
            </div>
          </Surface>
        </div>
        <div>
          <SectionHeader title={t.result.review} />
          {canFilter ? (
            <SegmentedControl
              label={t.result.review}
              options={[
                { value: 'all', label: t.result.filterAll(outcomes.length) },
                { value: 'mistakes', label: t.result.filterMistakes(mistakes) },
              ]}
              value={filter}
              onChange={setFilter}
            />
          ) : null}
          {shown.map(({ item, i }) => (
            <Surface key={i} className={styles.reviewed}>
              <div className={styles.reviewedHead}>
                <Text variant="label" weight="bold" color="muted" className="grow">
                  {t.exam.questionOf(i + 1, attempt.items.length)}
                </Text>
                <OutcomePill outcome={outcomes[i]} />
              </div>
              {/* A keyed answer's points («۳ از ۴ نکته») head its key. */}
              <QuizItemView item={item} response={attempt.answers.get(i)?.response ?? null} mode="review" inCard />
            </Surface>
          ))}
        </div>
      </div>
    </Page>
  );
}
