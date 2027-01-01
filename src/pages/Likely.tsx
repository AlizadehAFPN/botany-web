import { Link, useNavigate, useParams, useSearchParams } from 'react-router';

import { Page } from '@/app/Page';
import { useCatalog } from '@/catalog/store';
import type { OpenQuestion } from '@/catalog/types';
import { useAskFocus } from '@/features/ask/focus';
import { LikelyFilters } from '@/features/quiz/components/LikelyFilters';
import { LikelyRow } from '@/features/quiz/components/LikelyRow';
import { LikelyTrial } from '@/features/quiz/components/LikelyTrial';
import { PractiseButton } from '@/features/quiz/components/PractiseButton';
import styles from '@/features/quiz/components/likely.module.css';
import { useStandings } from '@/features/quiz/hooks';
import { countKnown, isPast, isPriority, likelyParts, NO_FILTER, type LastAnswer, type LikelyPart } from '@/features/quiz/likely';
import { likelyPartPath, likelyPath, likelyQuestionPath, readFilter } from '@/features/quiz/likelyPaths';
import { t } from '@/i18n/fa';
import { IconTile, ProgressBar, SectionHeader, Surface, Text } from '@/ui';

import { NotFoundPage } from './NotFound';

/**
 * «سوالات امتحانی» of a course: the trial exam made of them beside the professor's own questions
 * from earlier terms, then the likely ones, part by part as the notes are.
 */
export function LikelyPage() {
  const catalog = useCatalog();
  const { courseId = '' } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const course = catalog.course(courseId);
  const all = course ? likelyParts(catalog, course.id) : [];
  const answers = useStandings();
  useAskFocus(course ? { kind: 'course', courseId: course.id } : null);
  if (!course || all.length === 0) return <NotFoundPage />;

  const filter = readFilter(params);
  const questions = all.flatMap((part) => part.questions);
  const past = questions.filter(isPast);
  const shown = likelyParts(catalog, course.id, filter);
  return (
    <Page
      title={t.likely.title}
      heading={t.likely.title}
      crumbs={[
        { label: t.library.title, to: '/library' },
        { label: course.title, to: `/course/${course.id}` },
      ]}>
      <div className={styles.top}>
        <LikelyTrial course={course} parts={all} />
        {past.length > 0 ? <PastQuestions courseId={course.id} questions={past} answers={answers} /> : null}
      </div>
      <SectionHeader title={t.likely.byPart} />
      <Surface className={styles.choose}>
        {/* On paper, not on the photograph: what these questions are, and are not, has to be read. */}
        <Text as="p" variant="label" color="muted">
          {t.likely.byPartHint}
        </Text>
        <LikelyFilters questions={questions} filter={filter} onChange={(next) => void navigate(likelyPath(course.id, next), { replace: true, preventScrollReset: true })} />
      </Surface>
      {shown.length > 0 ? (
        <div className={styles.parts}>
          {shown.map((part) => (
            // A part keeps its place among all of them, whatever the filter leaves out.
            <PartCard key={part.title} part={part} to={likelyPartPath(course.id, all.findIndex((one) => one.title === part.title), filter)} answers={answers} />
          ))}
        </div>
      ) : (
        <Surface className={styles.nothing}>
          <Text color="muted">{t.likely.none}</Text>
        </Surface>
      )}
    </Page>
  );
}

/** The professor's own questions, apart from the ones written in their manner. */
function PastQuestions({ courseId, questions, answers }: { courseId: string; questions: readonly OpenQuestion[]; answers: ReadonlyMap<string, LastAnswer> }) {
  return (
    <Surface padding={0} className={styles.list}>
      <header className={styles.listHead}>
        <IconTile icon="school" size={46} />
        <div className="grow">
          <Text as="h2" weight="bold">
            {t.likely.past}
          </Text>
          <Text as="p" variant="caption" color="muted">
            {t.likely.pastHint}
          </Text>
        </div>
      </header>
      <div className={styles.rows}>
        {questions.map((question, i) => (
          <LikelyRow key={question.id} question={question} number={i + 1} outcome={answers.get(question.id)?.outcome} to={likelyQuestionPath(courseId, question.id, { ...NO_FILTER, past: true })} />
        ))}
      </div>
    </Surface>
  );
}

/** One part of the notes: how much of it is known, a way to its questions, and a sitting of practice. */
function PartCard({ part, to, answers }: { part: LikelyPart; to: string; answers: ReadonlyMap<string, LastAnswer> }) {
  const total = part.questions.length;
  const known = countKnown(part.questions, answers);
  return (
    <Surface className={styles.part}>
      <div>
        <Link to={to}>
          <Text as="h3" variant="title" weight="bold" bidi>
            {part.title}
          </Text>
        </Link>
        <Text as="p" variant="caption" color="muted">
          {t.likely.partMeta(total, part.questions.filter(isPriority).length)}
        </Text>
      </div>
      <ProgressBar value={known / total} color="var(--success)" label={t.likely.progress(known, total)} />
      <div className={styles.partFoot}>
        <Text variant="caption" weight={known > 0 ? 'bold' : 'regular'} color={known > 0 ? 'success' : 'muted'}>
          {t.common.of(known, total)}
        </Text>
        <PractiseButton title={part.title} questions={part.questions} label={t.likely.practiseShort} size="sm" variant="tonal" />
      </div>
    </Surface>
  );
}
