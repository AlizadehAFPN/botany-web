import { useState, type CSSProperties } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router';

import { Page } from '@/app/Page';
import type { Catalog } from '@/catalog/catalog';
import { chapterLabel } from '@/catalog/labels';
import { useCatalog } from '@/catalog/store';
import { courseNameOf } from '@/features/quiz/components/AttemptList';
import { gradeTone } from '@/features/quiz/components/GradePill';
import { credit, FULL_MARK, outOf20, scoreAnswers, type Score } from '@/features/quiz/grading';
import { OutcomePill, QuizItemView } from '@/features/quiz/components/QuizItemView';
import styles from '@/features/quiz/components/quiz.module.css';
import { useAttempt, useRetryMistakes } from '@/features/quiz/hooks';
import { isGraded, subjectOf } from '@/features/quiz/kinds';
import { courseExamsPath } from '@/features/quiz/paths';
import type { Attempt, Outcome } from '@/features/quiz/types';
import { t } from '@/i18n/fa';
import { faDate, faDigits, faNumber } from '@/lib/format';
import { Button, Divider, HeroCard, HeroChip, Loading, ProgressBar, SectionHeader, SegmentedControl, SunDial, Surface, Text, TONES } from '@/ui';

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

/**
 * How an exam went: the grade (practice has none, only how many were right), where the grade comes
 * from, how each chapter went, and every question with its answer. From here one goes on to the
 * mistakes, or back to the course's exams.
 */
function Result({ attempt }: { attempt: Attempt }) {
  const catalog = useCatalog();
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
    const id = await retry.mutateAsync({ attempt, title: t.exams.retryTitle(subjectOf(attempt.title)) });
    if (id) void navigate(`/exam/${id}`);
  };

  const graded = isGraded(attempt.use);
  const subject = subjectOf(attempt.title);
  const course = attempt.courseIds.length === 1 ? catalog.course(attempt.courseIds[0]) : undefined;
  const courseName = courseNameOf(catalog, attempt);
  const chapters = byChapter(catalog, attempt);

  return (
    <Page title={t.result.title} crumbs={[{ label: t.exams.title, to: '/exams' }, ...(course ? [{ label: course.title, to: courseExamsPath(course.id) }] : [])]}>
      <div className={styles.resultGrid}>
        <div className={styles.resultSide}>
          <HeroCard pattern="rings" seed={3} className={styles.mark}>
            <SunDial value={result.ratio} size={180} trackColor="rgb(255 255 255 / 0.22)" rays={40} weight={3.5}>
              {/* An exam is graded out of 20, as the real one is; practice only counts what was right. */}
              <Text variant="hero" weight="extrabold" color="onHero" style={{ lineHeight: 1.25 }}>
                {graded ? faNumber(outOf20(result.ratio), 2) : faDigits(result.counts.correct)}
              </Text>
              <Text variant="label" weight="bold" color="onHeroMuted">
                {graded ? t.exam.ofTwenty : t.result.rightOf(attempt.items.length)}
              </Text>
            </SunDial>
            <Text as="h1" variant="title" weight="bold" color="onHero" bidi style={{ marginTop: 8 }}>
              {subject}
            </Text>
            <div className={styles.chips}>
              <HeroChip>{t.uses[attempt.use]}</HeroChip>
              {attempt.kind ? <HeroChip>{t.kinds.name[attempt.kind]}</HeroChip> : null}
            </div>
            <Text as="p" variant="label" color="onHeroMuted">
              {[courseName === subject ? null : courseName, faDate(attempt.finishedAt ?? attempt.startedAt)].filter(Boolean).join(t.common.sep)}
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
            <Divider />
            <Explanation attempt={attempt} result={result} graded={graded} />
            <div className={styles.after}>
              {mistakes > 0 ? (
                <Button icon="refresh" loading={retry.isPending} onClick={() => void retryMistakes()}>
                  {`${t.result.retryMistakes} (${faDigits(mistakes)})`}
                </Button>
              ) : null}
              <Button to={course ? courseExamsPath(course.id) : '/exams'} icon="checkbox-outline" variant={mistakes > 0 ? 'tonal' : 'primary'}>
                {course ? t.result.backToExams : t.exams.title}
              </Button>
            </div>
          </Surface>
        </div>
        <div>
          {chapters.length > 1 ? (
            <>
              <SectionHeader title={t.result.byChapter} />
              <Surface className={styles.byChapter}>
                {chapters.map((chapter) => (
                  <div key={chapter.id}>
                    <div>
                      <span className="col grow">
                        <Text variant="caption" color="faint">
                          {chapter.label}
                        </Text>
                        <Text variant="label" weight="semibold" bidi lines={2}>
                          {chapter.title}
                        </Text>
                      </span>
                      <Text variant="caption" color="muted" style={{ flex: 'none' }}>
                        {t.exams.right(chapter.correct, chapter.total)}
                      </Text>
                    </div>
                    <ProgressBar value={chapter.ratio} color={TONES[gradeTone(chapter.ratio)].fg} />
                  </div>
                ))}
              </Surface>
            </>
          ) : null}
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

/** Where the grade comes from, in numbers the reader can follow; for practice, why there is none. */
function Explanation({ attempt, result, graded }: { attempt: Attempt; result: Score; graded: boolean }) {
  const total = attempt.items.length;
  if (!graded) {
    return (
      <Text as="p" variant="caption" color="muted">
        {t.result.noGrade}
      </Text>
    );
  }
  const kinds = attempt.kind === 'mixed' ? (['test', 'written'] as const) : attempt.kind ? ([attempt.kind] as const) : [];
  return (
    <div className="col" style={{ gap: 5 }}>
      <Text as="h2" variant="label" weight="bold">
        {t.result.how}
      </Text>
      {[t.result.worth(total, FULL_MARK / total), ...kinds.map((kind) => t.kinds.marks[kind]), t.result.sum(outOf20(result.ratio))].map((line) => (
        <Text as="p" key={line} variant="caption" color="muted">
          {line}
        </Text>
      ))}
    </div>
  );
}

interface ChapterResult {
  id: string;
  label: string;
  title: string;
  correct: number;
  total: number;
  /** The share of the chapter's marks earned, 0 to 1. */
  ratio: number;
}

/** How each chapter of an exam went, the weakest first. Chapters no longer in the content are left out. */
function byChapter(catalog: Catalog, attempt: Attempt): ChapterResult[] {
  const rows = new Map<string, { correct: number; total: number; points: number }>();
  attempt.items.forEach((item, i) => {
    const row = rows.get(item.chapterId) ?? { correct: 0, total: 0, points: 0 };
    const answer = attempt.answers.get(i);
    row.total++;
    if (answer?.outcome === 'correct') row.correct++;
    row.points += credit(item, answer?.response);
    rows.set(item.chapterId, row);
  });
  return [...rows]
    .flatMap(([id, row]) => {
      const chapter = catalog.chapter(id);
      return chapter ? [{ id, label: chapterLabel(chapter), title: chapter.title, correct: row.correct, total: row.total, ratio: row.points / row.total }] : [];
    })
    .sort((a, b) => a.ratio - b.ratio);
}
