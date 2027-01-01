import { Link, useNavigate, useParams, useSearchParams } from 'react-router';

import { Page } from '@/app/Page';
import { useCatalog } from '@/catalog/store';
import type { Question } from '@/catalog/types';
import { useNow } from '@/db/queries';
import { useAskFocus } from '@/features/ask/focus';
import { CourseHeading } from '@/features/library/components/CourseHeading';
import { isLikely, isPast, isPriority, NO_FILTER, questionSources, type QuestionGroup } from '@/features/quiz/bank';
import { KindPill } from '@/features/quiz/components/KindPill';
import { MasteryBar } from '@/features/quiz/components/MasteryBar';
import { PracticeButtons } from '@/features/quiz/components/PracticeButtons';
import { canFilter, QuestionFilters } from '@/features/quiz/components/QuestionFilters';
import { QuestionRow } from '@/features/quiz/components/QuestionRow';
import styles from '@/features/quiz/components/questions.module.css';
import { useStandings } from '@/features/quiz/hooks';
import { kindOfCourse } from '@/features/quiz/kinds';
import { courseExamsPath, groupPath, practicePath, questionPath, readFilter } from '@/features/quiz/paths';
import { masteryOf, type LastAnswers } from '@/features/quiz/standing';
import { t } from '@/i18n/fa';
import { IconTile, ProgressBar, SectionHeader, Surface, Text } from '@/ui';

import { NotFoundPage } from './NotFound';

/**
 * A course's questions, to practise or to read: practice of the whole course beside the
 * professor's own questions from earlier terms, where there are some, then the questions source by
 * source, in parts that each have a page. `?volumeId=`: only the questions of that volume.
 */
export function PracticePage() {
  const catalog = useCatalog();
  const { courseId = '' } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const now = useNow();
  const answers = useStandings();
  const course = catalog.course(courseId);
  useAskFocus(course ? { kind: 'course', courseId: course.id } : null);

  const all = course ? questionSources(catalog, course.id) : [];
  const volumeId = params.get('volumeId') ?? undefined;
  const mine = (sources: typeof all) => sources.filter((source) => !volumeId || source.volume.id === volumeId);
  const sources = mine(all);
  if (!course || sources.length === 0) return <NotFoundPage />;

  const filter = readFilter(params);
  // A group keeps its place among all of the course's, whatever the filter and the volume leave out.
  const places = new Map(all.flatMap((source) => source.groups).map((group, i) => [group.key, i]));
  const questions = sources.flatMap((source) => source.questions);
  const past = questions.filter(isPast);
  const shown = mine(questionSources(catalog, course.id, filter));
  const filters = canFilter(questions);
  const subject = volumeId ? sources[0].volume.title : course.title;
  const title = t.practice.title(subject);
  return (
    <Page
      title={volumeId ? sources[0].volume.title : t.courseExams.practice}
      windowTitle={title}
      crumbs={[
        { label: t.exams.title, to: '/exams' },
        { label: course.title, to: courseExamsPath(course.id) },
        ...(volumeId ? [{ label: t.courseExams.practice, to: practicePath(course.id) }] : []),
      ]}>
      <CourseHeading course={course} title={title} now={now}>
        <KindPill kind={kindOfCourse(course.id)} />
      </CourseHeading>
      <div className={styles.top}>
        <Surface className={styles.whole}>
          <MasteryBar mastery={masteryOf(questions, answers)} />
          <Text as="p" variant="caption" color="muted">
            {t.mastery.explain}
          </Text>
          <PracticeButtons courseId={course.id} subject={subject} questions={questions} />
        </Surface>
        {past.length > 0 ? <PastQuestions courseId={course.id} questions={past} answers={answers} /> : null}
      </div>
      {/* With several sources and nothing to filter by, each source's own name is heading enough. */}
      {filters || sources.length === 1 ? <SectionHeader title={t.practice.groups} /> : null}
      {filters ? (
        <Surface className={styles.choose}>
          {/* On paper, not on the photograph: what these questions are, and are not, has to be read. */}
          {questions.some(isLikely) ? (
            <Text as="p" variant="label" color="muted">
              {t.practice.likelyNote}
            </Text>
          ) : null}
          <QuestionFilters questions={questions} filter={filter} onChange={(next) => void navigate(practicePath(course.id, next, volumeId), { replace: true, preventScrollReset: true })} />
        </Surface>
      ) : null}
      {shown.map((source) => (
        <section key={source.volume.id} className={styles.source}>
          {/* One source needs no name of its own: the page already carries it. */}
          {sources.length > 1 ? <SectionHeader title={source.volume.title} as={filters ? 'h3' : 'h2'} /> : null}
          <div className={styles.parts}>
            {source.groups.map((group) => (
              <GroupCard key={group.key} courseId={course.id} group={group} to={groupPath(course.id, places.get(group.key) ?? 0, filter)} answers={answers} />
            ))}
          </div>
        </section>
      ))}
      {shown.length === 0 ? (
        <Surface className={styles.nothing}>
          <Text color="muted">{t.practice.none}</Text>
        </Surface>
      ) : null}
    </Page>
  );
}

/** The professor's own questions, apart from the ones written in their manner. */
function PastQuestions({ courseId, questions, answers }: { courseId: string; questions: readonly Question[]; answers: LastAnswers }) {
  return (
    <Surface padding={0} className={styles.list}>
      <header className={styles.listHead}>
        <IconTile icon="school" size={46} />
        <div className="grow">
          <Text as="h2" weight="bold">
            {t.practice.past}
          </Text>
          <Text as="p" variant="caption" color="muted">
            {t.practice.pastHint}
          </Text>
        </div>
      </header>
      <div className={styles.rows}>
        {questions.map((question, i) => (
          <QuestionRow key={question.id} question={question} number={i + 1} outcome={answers.get(question.id)?.outcome} to={questionPath(courseId, question.id, { ...NO_FILTER, past: true })} />
        ))}
      </div>
    </Surface>
  );
}

/** One part of a source (or one of its chapters): how much of it is known, a way to its questions, and a sitting of practice. */
function GroupCard({ courseId, group, to, answers }: { courseId: string; group: QuestionGroup; to: string; answers: LastAnswers }) {
  const { known, total } = masteryOf(group.questions, answers);
  return (
    <Surface className={styles.part}>
      <div>
        <Link to={to}>
          <Text as="h3" variant="title" weight="bold" bidi>
            {group.title}
          </Text>
        </Link>
        <Text as="p" variant="caption" color="muted">
          {[group.caption, t.practice.groupMeta(total, group.questions.filter(isPriority).length)].filter(Boolean).join(t.common.sep)}
        </Text>
      </div>
      <ProgressBar value={known / total} color="var(--success)" label={t.mastery.line(known, total)} />
      <div className={styles.partFoot}>
        <Text variant="caption" weight={known > 0 ? 'bold' : 'regular'} color={known > 0 ? 'success' : 'muted'}>
          {t.progress.known(known, total)}
        </Text>
        <PracticeButtons courseId={courseId} subject={group.title} questions={group.questions} size="sm" />
      </div>
    </Surface>
  );
}
