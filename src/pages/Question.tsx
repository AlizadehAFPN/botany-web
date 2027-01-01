import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router';

import { keyboardTaken, takeFocus } from '@/app/keyboard';
import { useBackCloses } from '@/app/overlays';
import { Page, useGoBack, type Crumb } from '@/app/Page';
import type { Catalog } from '@/catalog/catalog';
import { chapterLabel } from '@/catalog/labels';
import { useCatalog } from '@/catalog/store';
import type { Chapter, Course, OpenQuestion, Question } from '@/catalog/types';
import { useAskFocus } from '@/features/ask/focus';
import { isProblem, NO_FILTER, questionList, questionSources, type QuestionList } from '@/features/quiz/bank';
import { QuestionMap, type MapGroup } from '@/features/quiz/components/QuestionMap';
import { QuestionPills } from '@/features/quiz/components/QuestionRow';
import { OutcomePill, QuizItemView, toggleChoice } from '@/features/quiz/components/QuizItemView';
import styles from '@/features/quiz/components/questions.module.css';
import quiz from '@/features/quiz/components/quiz.module.css';
import { useStandings } from '@/features/quiz/hooks';
import { fromQuestion } from '@/features/quiz/materialize';
import { chapterQuestionsPath, courseExamsPath, groupPath, practicePath, questionPath, readList } from '@/features/quiz/paths';
import { masteryOf } from '@/features/quiz/standing';
import type { QuizResponse } from '@/features/quiz/types';
import { ChapterPeek } from '@/features/reader/components/ChapterPeek';
import { t } from '@/i18n/fa';
import { haptics } from '@/lib/haptics';
import { createRng } from '@/lib/random';
import { useSettings } from '@/settings/store';
import { Button, Dialog, Icon, IconTile, Kbd, ProgressBar, Surface, Text } from '@/ui';
import { RichContent } from '@/ui/rich/RichContent';

import { NotFoundPage } from './NotFound';

/**
 * One question, to read and think about: a written one with its full solution behind a button, a
 * multiple-choice one to be tried. Nothing done here is recorded; that is what practice is for.
 * From it one goes on through the list it was opened from: a chapter's questions, the ones from
 * past exams, or the list as it was filtered.
 */
export function QuestionPage() {
  const catalog = useCatalog();
  const { courseId = '', questionId = '' } = useParams();
  const [params] = useSearchParams();
  const course = catalog.course(courseId);
  if (!course) return <NotFoundPage />;

  const reading = readingOf(catalog, course.id, questionId, readList(params));
  return reading ? <Reading course={course} {...reading} /> : <NotFoundPage />;
}

/** The list in the address and the question's place in it. One that the list no longer has (the course has changed) is read among all of them. */
function readingOf(catalog: Catalog, courseId: string, questionId: string, wanted: QuestionList) {
  for (const list of [wanted, NO_FILTER]) {
    const questions = questionList(catalog, courseId, list);
    const at = questions.findIndex((q) => q.id === questionId);
    if (at >= 0) return { list, questions, at };
  }
  return null;
}

/** What the question belongs to, as the map shows it: its chapter, the past questions, or its part of the source. And the pages above it. */
function setOf(catalog: Catalog, course: Course, list: QuestionList, question: Question): { title: string; groups: MapGroup[]; crumbs: Crumb[] } {
  const whole = (): MapGroup[] => [{ title: null, questions: questionList(catalog, course.id, list) }];
  const chapter = list.chapterId ? catalog.chapter(list.chapterId) : undefined;
  if (chapter) {
    return {
      title: chapter.title,
      groups: whole(),
      crumbs: [
        { label: t.library.title, to: '/library' },
        { label: course.title, to: `/course/${course.id}` },
        { label: chapterLabel(chapter), to: `/chapter/${chapter.id}` },
        { label: t.practice.ofChapter, to: chapterQuestionsPath(chapter.id) },
      ],
    };
  }
  const crumbs: Crumb[] = [
    { label: t.exams.title, to: '/exams' },
    { label: course.title, to: courseExamsPath(course.id) },
    { label: t.courseExams.practice, to: practicePath(course.id, { nature: list.nature, priority: list.priority }) },
  ];
  if (list.past) return { title: t.practice.past, groups: whole(), crumbs };
  const groupsOf = (wanted: typeof list) => questionSources(catalog, course.id, wanted).flatMap((source) => source.groups);
  const group = groupsOf(list).find((one) => one.questions.some((q) => q.id === question.id));
  if (!group) return { title: t.practice.groups, groups: whole(), crumbs };
  const index = groupsOf(NO_FILTER).findIndex((one) => one.key === group.key);
  return {
    title: group.title,
    groups: group.chapters.map((one) => ({ title: group.chapters.length > 1 ? one.chapter.title : null, questions: one.questions })),
    crumbs: [...crumbs, { label: group.title, to: groupPath(course.id, index, list) }],
  };
}

/** With more than one right option, they are all picked before the answer is shown. */
const isSeveral = (question: Question) => question.type === 'choice' && question.correct.length > 1;

function Reading({ course, list, questions, at }: { course: Course; list: QuestionList; questions: readonly Question[]; at: number }) {
  const catalog = useCatalog();
  const navigate = useNavigate();
  const answers = useStandings();
  const question = questions[at];
  const chapter = catalog.chapter(question.chapterId);
  const set = setOf(catalog, course, list, question);
  const together = set.groups.flatMap((group) => group.questions);
  const place = together.findIndex((q) => q.id === question.id);
  const previous = at > 0 ? questions[at - 1] : undefined;
  const next = at < questions.length - 1 ? questions[at + 1] : undefined;
  const pathOf = (one: Question) => questionPath(course.id, one.id, list);

  // Another question is another page: it starts with nothing picked and its answer closed, one come back to as well.
  const [now, setNow] = useState<{ id: string; shown: boolean; response: QuizResponse | null }>({ id: question.id, shown: false, response: null });
  if (now.id !== question.id) setNow({ id: question.id, shown: false, response: null });
  const { shown, response } = now;
  const [listing, setListing] = useState(false);
  const [peeking, setPeeking] = useState(false);
  useBackCloses(() => setListing(false), listing);
  useAskFocus({ kind: 'chapter', chapterId: question.chapterId });

  const leave = useGoBack(set.crumbs[set.crumbs.length - 1].to);
  const written = question.type === 'open';
  // The options keep one order while the question is open.
  const item = useMemo(() => fromQuestion(question, createRng(1)), [question]);

  const show = () => {
    haptics.tap();
    setNow((was) => ({ ...was, shown: true }));
  };
  /** One right option: picking it shows at once whether it was. */
  const answer = (value: QuizResponse) => {
    haptics.tap();
    setNow((was) => ({ ...was, response: value, shown: !isSeveral(question) }));
  };
  const go = (to: Question) => void navigate(pathOf(to), { replace: true });

  // By the keys' places, so they work with a Persian keyboard as well.
  const onKey = (e: KeyboardEvent) => {
    if (keyboardTaken(e) || e.repeat) return;
    const act = (() => {
      if (e.code === 'ArrowLeft') return next && (() => go(next));
      if (e.code === 'ArrowRight') return previous && (() => go(previous));
      if (e.code === 'KeyO' && !e.shiftKey) return () => setPeeking(true);
      if (shown) return undefined;
      if (e.code === 'Space' || /Enter$/.test(e.code)) return show;
      const n = Number(/^(?:Digit|Numpad)([1-9])$/.exec(e.code)?.[1] ?? 0) - 1;
      if (n < 0) return undefined;
      if (item.kind === 'choice' && n < item.options.length) return () => answer(toggleChoice(item, response, n));
      return item.kind === 'truefalse' && n < 2 ? () => answer({ kind: 'truefalse', value: n === 0 }) : undefined;
    })();
    if (!act) return;
    // A focused button would be pressed by the same key as well.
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

  const title = t.exam.questionOf(place + 1, together.length);
  const map = { title: set.title, groups: set.groups, currentId: question.id, answers, pathOf };
  const known = masteryOf(together, answers).known;
  const lesson = chapter ? <Lesson chapter={chapter} onOpen={() => setPeeking(true)} /> : null;
  return (
    <Page title={title} windowTitle={`${title}${t.common.sep}${set.title}`} crumbs={set.crumbs} className={styles.page}>
      <div className={styles.reader}>
        <aside className={styles.readerSide}>
          <QuestionMap {...map} panel />
        </aside>
        <div className={styles.question}>
          <div className={styles.place}>
            <button type="button" className={quiz.placeButton} onClick={() => setListing(true)} aria-haspopup="dialog">
              <span className="one-line">{set.title}</span>
              <Icon name="chevron-down" size={15} />
            </button>
            <ProgressBar
              value={known / together.length}
              height={8}
              color="var(--on-scene-accent)"
              track="var(--scene-track)"
              label={t.mastery.line(known, together.length)}
            />
          </div>
          {written ? (
            <Asked key={question.id} question={question} />
          ) : (
            <QuizItemView key={question.id} item={item} response={response} onChange={answer} mode={shown ? 'feedback' : 'answering'} head={<Standing question={question} />} />
          )}
          {!shown ? <AnswerFirst hint={written ? t.practice.solveFirst : t.practice.pickFirst} /> : written ? <Solution question={question}>{lesson}</Solution> : lesson}
          <div data-glass className={styles.steps}>
            <Button variant="glass" icon="arrow-back" className={styles.quiet} disabled={!previous} to={previous && pathOf(previous)} replace>
              {previous && place === 0 ? t.practice.previousGroup : t.common.previous}
            </Button>
            {shown ? null : (
              <Button variant="onHero" icon="eye-outline" className={styles.act} onClick={show} hint={<Kbd>{t.review.keySpace}</Kbd>}>
                {isProblem(question) ? t.practice.showSolution : t.practice.showAnswer}
              </Button>
            )}
            {next ? (
              <Button variant={shown ? 'onHero' : 'glass'} icon="arrow-forward" iconAfter className={shown ? styles.act : styles.quiet} to={pathOf(next)} replace>
                {place === together.length - 1 ? t.practice.nextGroup : t.common.next}
              </Button>
            ) : (
              <Button variant={shown ? 'onHero' : 'glass'} icon="checkmark" className={shown ? styles.act : styles.quiet} onClick={leave}>
                {t.common.done}
              </Button>
            )}
          </div>
        </div>
      </div>
      {listing ? (
        <Dialog label={t.exam.questions} onClose={() => setListing(false)}>
          <QuestionMap {...map} onGo={() => setListing(false)} />
        </Dialog>
      ) : null}
      {peeking && chapter ? <ChapterPeek chapter={chapter} onClose={() => setPeeking(false)} /> : null}
    </Page>
  );
}

/** What the question is, and how it went the last time it was asked in practice or an exam. Nothing for one with neither. */
function Standing({ question }: { question: Question }) {
  const outcome = useStandings().get(question.id)?.outcome;
  return (
    <div className={styles.askedHead}>
      <QuestionPills question={question} />
      {outcome ? (
        <span className={styles.last}>
          <Text variant="caption" color="muted">
            {t.practice.lastTime}
          </Text>
          <OutcomePill outcome={outcome} />
        </span>
      ) : null}
    </div>
  );
}

/** A written question, on paper. */
function Asked({ question }: { question: Question }) {
  const scale = useSettings((s) => s.textScale);
  return (
    <Surface ref={takeFocus} tabIndex={-1} className={styles.asked}>
      <Standing question={question} />
      <div className={styles.askedText}>
        <RichContent blocks={question.prompt} scale={scale * 1.15} compact />
      </div>
    </Surface>
  );
}

/** Before the answer is opened: to think first, and that nothing done here is recorded. */
const AnswerFirst = ({ hint }: { hint: string }) => (
  <Surface padding="14px 20px" className={styles.first}>
    <Icon name="pencil-outline" size={20} />
    <div className="grow">
      <Text as="p" variant="label" weight="semibold">
        {hint}
      </Text>
      <Text as="p" variant="caption" color="muted">
        {t.practice.notCounted}
      </Text>
    </div>
  </Surface>
);

/** The chapter a question is from. Opened beside the question, to look something up: it does not count as reading on. */
const Lesson = ({ chapter, onOpen }: { chapter: Chapter; onOpen: () => void }) => (
  <Surface padding={14} onClick={onOpen} aria-label={`${t.practice.lesson}: ${chapter.title}`}>
    <span className="row" style={{ gap: 14 }}>
      <IconTile glyph="book-open-page-variant" size={44} />
      <span className="col grow">
        <Text variant="caption" weight="bold" color="primary">
          {`${t.practice.lesson}${t.common.sep}${chapterLabel(chapter)}`}
        </Text>
        <Text weight="bold" bidi lines={2}>
          {chapter.title}
        </Text>
      </span>
      <Icon name="chevron-forward" size={17} style={{ color: 'var(--text-faint)' }} />
    </span>
  </Surface>
);

/** Below this part of the window, what has just opened is brought up to where it is read. */
const LOW = 0.6;

/** The full solution, what in it earns the marks, and (`children`) the lesson it comes from. */
function Solution({ question, children }: { question: OpenQuestion; children: ReactNode }) {
  const scale = useSettings((s) => s.textScale);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const top = ref.current?.getBoundingClientRect().top ?? 0;
    if (top > window.innerHeight * LOW) ref.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);
  return (
    <div ref={ref} className={styles.solution}>
      <Surface className={styles.answer}>
        <Text as="h2" variant="label" weight="bold" color="primary">
          {isProblem(question) ? t.practice.solution : t.practice.answer}
        </Text>
        <div className={styles.answerText}>
          <RichContent blocks={question.answer} scale={scale} compact />
        </div>
      </Surface>
      <div className={styles.beside}>
        {question.key?.length ? (
          <Surface className={styles.points}>
            <div className={styles.pointsHead}>
              <Icon name="key-outline" size={20} />
              <Text as="h2" variant="label" weight="bold">
                {t.practice.points}
              </Text>
            </div>
            {question.key.map((point, i) => (
              <div key={i} className={styles.point}>
                <Icon name="checkmark-circle" size={19} />
                <RichContent blocks={point} scale={scale * 0.95} compact />
              </div>
            ))}
          </Surface>
        ) : null}
        {children}
      </div>
    </div>
  );
}
