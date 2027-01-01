import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router';

import { keyboardTaken } from '@/app/keyboard';
import { useBackCloses } from '@/app/overlays';
import { Page, useGoBack, type Crumb } from '@/app/Page';
import type { Catalog } from '@/catalog/catalog';
import { chapterLabel } from '@/catalog/labels';
import { useCatalog } from '@/catalog/store';
import type { Course, OpenQuestion } from '@/catalog/types';
import { useAskFocus } from '@/features/ask/focus';
import { LikelyMap, type LikelyGroup } from '@/features/quiz/components/LikelyMap';
import { LikelyPills } from '@/features/quiz/components/LikelyRow';
import { OutcomePill } from '@/features/quiz/components/QuizItemView';
import styles from '@/features/quiz/components/likely.module.css';
import quiz from '@/features/quiz/components/quiz.module.css';
import { useStandings } from '@/features/quiz/hooks';
import { countKnown, isProblem, likelyList, likelyParts, NO_FILTER, type LikelyList } from '@/features/quiz/likely';
import { likelyPartPath, likelyPath, likelyQuestionPath, readList } from '@/features/quiz/likelyPaths';
import { ChapterPeek } from '@/features/reader/components/ChapterPeek';
import { t } from '@/i18n/fa';
import { haptics } from '@/lib/haptics';
import { useSettings } from '@/settings/store';
import { Button, cx, Dialog, Icon, IconTile, Kbd, ProgressBar, Surface, Text } from '@/ui';
import { RichContent } from '@/ui/rich/RichContent';

import { NotFoundPage } from './NotFound';

/**
 * One likely exam question, with its full solution behind a button: it is answered on paper first.
 * From it one goes on through the list it was opened from: a chapter's questions, the ones from
 * past exams, or the list as it was filtered.
 */
export function LikelyQuestionPage() {
  const catalog = useCatalog();
  const { courseId = '', questionId = '' } = useParams();
  const [params] = useSearchParams();
  const course = catalog.course(courseId);
  if (!course) return <NotFoundPage />;

  const reading = readingOf(catalog, course.id, questionId, readList(params));
  return reading ? <Reading course={course} {...reading} /> : <NotFoundPage />;
}

/** The list in the address and the question's place in it. One that the list no longer has (the course has changed) is read among all of them. */
function readingOf(catalog: Catalog, courseId: string, questionId: string, wanted: LikelyList) {
  for (const list of [wanted, NO_FILTER]) {
    const questions = likelyList(catalog, courseId, list);
    const at = questions.findIndex((q) => q.id === questionId);
    if (at >= 0) return { list, questions, at };
  }
  return null;
}

/** What the question belongs to, as the map shows it: its chapter, the past questions, or its part of the notes. */
function setOf(catalog: Catalog, course: Course, list: LikelyList, question: OpenQuestion): { title: string; groups: LikelyGroup[]; crumb?: Crumb } {
  const whole = () => likelyList(catalog, course.id, list);
  const chapter = list.chapterId ? catalog.chapter(list.chapterId) : undefined;
  if (chapter) return { title: chapter.title, groups: [{ title: null, questions: whole() }], crumb: { label: chapterLabel(chapter), to: `/chapter/${chapter.id}` } };
  if (list.past) return { title: t.likely.past, groups: [{ title: null, questions: whole() }] };
  const part = likelyParts(catalog, course.id, list).find((one) => one.questions.some((q) => q.id === question.id));
  if (!part) return { title: t.likely.title, groups: [{ title: null, questions: whole() }] };
  const index = likelyParts(catalog, course.id).findIndex((one) => one.title === part.title);
  return {
    title: part.title,
    groups: part.chapters.map((one) => ({ title: part.chapters.length > 1 ? one.chapter.title : null, questions: one.questions })),
    crumb: { label: part.title, to: likelyPartPath(course.id, index, list) },
  };
}

function Reading({ course, list, questions, at }: { course: Course; list: LikelyList; questions: readonly OpenQuestion[]; at: number }) {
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
  const pathOf = (one: OpenQuestion) => likelyQuestionPath(course.id, one.id, list);

  // Another question is another page: it starts with its solution closed, one come back to as well.
  const [openId, setOpenId] = useState<string | null>(null);
  if (openId && openId !== question.id) setOpenId(null);
  const shown = openId === question.id;
  const [listing, setListing] = useState(false);
  const [peeking, setPeeking] = useState(false);
  useBackCloses(() => setListing(false), listing);
  useAskFocus({ kind: 'chapter', chapterId: question.chapterId });

  const crumbs: Crumb[] = [
    { label: t.library.title, to: '/library' },
    { label: course.title, to: `/course/${course.id}` },
    { label: t.likely.title, to: likelyPath(course.id, { kind: list.kind, priority: list.priority }) },
    ...(set.crumb ? [set.crumb] : []),
  ];
  const leave = useGoBack(crumbs[crumbs.length - 1].to);

  const show = () => {
    haptics.tap();
    setOpenId(question.id);
  };
  const go = (to: OpenQuestion) => void navigate(pathOf(to), { replace: true });

  // By the keys' places, so they work with a Persian keyboard as well.
  const onKey = (e: KeyboardEvent) => {
    if (keyboardTaken(e) || e.repeat) return;
    const act = (() => {
      if (e.code === 'ArrowLeft') return next && (() => go(next));
      if (e.code === 'ArrowRight') return previous && (() => go(previous));
      if (e.code === 'KeyO' && !e.shiftKey) return () => setPeeking(true);
      // Enter is left to a link or a button in focus.
      const open = e.code === 'Space' || (/Enter$/.test(e.code) && !document.activeElement?.matches('a, button'));
      return open && !shown ? show : undefined;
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
  const problem = isProblem(question);
  return (
    <Page title={title} windowTitle={`${title}${t.common.sep}${set.title}`} crumbs={crumbs} className={styles.page}>
      <div className={styles.reader}>
        <aside className={styles.readerSide}>
          <LikelyMap {...map} panel />
        </aside>
        <div className={styles.question}>
          <div className={styles.place}>
            <button type="button" className={quiz.placeButton} onClick={() => setListing(true)} aria-haspopup="dialog">
              <span className="one-line">{set.title}</span>
              <Icon name="chevron-down" size={15} />
            </button>
            <ProgressBar
              value={countKnown(together, answers) / together.length}
              height={8}
              color="var(--on-scene-accent)"
              track="var(--scene-track)"
              label={t.likely.progress(countKnown(together, answers), together.length)}
            />
          </div>
          <Asked key={question.id} question={question} />
          {shown ? (
            <Solution question={question} problem={problem} lesson={chapter ? { label: chapterLabel(chapter), title: chapter.title } : undefined} onLesson={() => setPeeking(true)} />
          ) : (
            <Text as="p" variant="label" className={cx('on-photo', styles.solveFirst)}>
              <Icon name="pencil-outline" size={18} />
              {t.likely.solveFirst}
            </Text>
          )}
          <div data-glass className={styles.steps}>
            <Button variant="glass" icon="arrow-back" className={styles.quiet} disabled={!previous} to={previous && pathOf(previous)} replace>
              {previous && place === 0 ? t.likely.previousPart : t.common.previous}
            </Button>
            {shown ? null : (
              <Button variant="onHero" icon="eye-outline" className={styles.act} onClick={show} hint={<Kbd>{t.review.keySpace}</Kbd>}>
                {problem ? t.likely.showSolution : t.likely.showAnswer}
              </Button>
            )}
            {next ? (
              <Button variant={shown ? 'onHero' : 'glass'} icon="arrow-forward" iconAfter className={shown ? styles.act : styles.quiet} to={pathOf(next)} replace>
                {place === together.length - 1 ? t.likely.nextPart : t.common.next}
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
          <LikelyMap {...map} onGo={() => setListing(false)} />
        </Dialog>
      ) : null}
      {peeking && chapter ? <ChapterPeek chapter={chapter} onClose={() => setPeeking(false)} /> : null}
    </Page>
  );
}

/** The question, on paper: its kind, how it went the last time, and its words. */
function Asked({ question }: { question: OpenQuestion }) {
  const scale = useSettings((s) => s.textScale);
  const outcome = useStandings().get(question.id)?.outcome;
  return (
    <Surface className={styles.asked}>
      <div className={styles.askedHead}>
        <LikelyPills question={question} />
        {outcome ? (
          <span className={styles.last}>
            <Text variant="caption" color="muted">
              {t.likely.lastTime}
            </Text>
            <OutcomePill outcome={outcome} />
          </span>
        ) : null}
      </div>
      <div className={styles.askedText}>
        <RichContent blocks={question.prompt} scale={scale * 1.15} compact />
      </div>
    </Surface>
  );
}

/** Below this part of the window, what has just opened is brought up to where it is read. */
const LOW = 0.6;

/** The full solution, what in it earns the marks, and the lesson it comes from. */
function Solution({ question, problem, lesson, onLesson }: { question: OpenQuestion; problem: boolean; lesson?: { label: string; title: string }; onLesson: () => void }) {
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
          {problem ? t.likely.solution : t.likely.answer}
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
                {t.likely.points}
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
        {lesson ? (
          // Opened beside the question, to look something up: it does not count as reading on.
          <Surface padding={14} onClick={onLesson} aria-label={`${t.likely.lesson}: ${lesson.title}`}>
            <span className="row" style={{ gap: 14 }}>
              <IconTile glyph="book-open-page-variant" size={44} />
              <span className="col grow">
                <Text variant="caption" weight="bold" color="primary">
                  {`${t.likely.lesson}${t.common.sep}${lesson.label}`}
                </Text>
                <Text weight="bold" bidi lines={2}>
                  {lesson.title}
                </Text>
              </span>
              <Icon name="chevron-forward" size={17} style={{ color: 'var(--text-faint)' }} />
            </span>
          </Surface>
        ) : null}
      </div>
    </div>
  );
}
