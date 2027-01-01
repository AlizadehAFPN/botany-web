import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router';

import { Page, type Crumb } from '@/app/Page';
import { chapterLabel } from '@/catalog/labels';
import { encodeScope } from '@/catalog/scope';
import { useCatalog } from '@/catalog/store';
import type { Chapter } from '@/catalog/types';
import { useNow } from '@/db/queries';
import { openAsk, useAskFocus } from '@/features/ask/focus';
import { useCardCounts, useCardsAwaitingRead, useNewCardsToday, useRecall } from '@/features/flashcards/hooks';
import { bookPath } from '@/features/library/components/Bookshelf';
import { reviewPath } from '@/features/library/components/Study';
import { courseArt } from '@/features/library/courseArt';
import { shelfOf } from '@/features/library/shelf';
import { defaultExamConfig, useCreateExam } from '@/features/quiz/hooks';
import { likelyIn, NO_FILTER } from '@/features/quiz/likely';
import { likelyQuestionPath } from '@/features/quiz/likelyPaths';
import { Contents, ContentsCard, useHeadingInView, useHeadings } from '@/features/reader/components/Contents';
import styles from '@/features/reader/components/reader.module.css';
import { ReadingLine } from '@/features/reader/components/ReadingLine';
import { useChapterProgress, useMarkChapterOpened, useSetChapterCompleted } from '@/features/reader/hooks';
import { isGlossary } from '@/features/reader/next';
import { readingMinutes } from '@/features/reader/readingTime';
import { decodeTarget } from '@/features/search/passages';
import { t } from '@/i18n/fa';
import { asksChoice, features } from '@/lib/features';
import { faPercent } from '@/lib/format';
import { haptics } from '@/lib/haptics';
import { useSettings } from '@/settings/store';
import { Button, cx, Dialog, EmptyState, Icon, IconButton, IconTile, Ornament, Pill, Stepper, Surface, Text, type IconName } from '@/ui';
import { RichContent } from '@/ui/rich/RichContent';
import { useDark } from '@/ui/theme/mode';

import { NotFoundPage } from './NotFound';

export function ChapterPage() {
  const catalog = useCatalog();
  const { chapterId = '' } = useParams();
  const chapter = catalog.chapter(chapterId);
  // A chapter gone from the notes; and each chapter starts afresh when one goes on from another.
  return chapter ? <Reader key={chapter.id} chapter={chapter} /> : <NotFoundPage />;
}

function Reader({ chapter }: { chapter: Chapter }) {
  const catalog = useCatalog();
  // `focus`: the place to open at, when the chapter is opened from an answer in search.
  const [params] = useSearchParams();
  const focus = params.get('focus') ?? undefined;
  const target = useMemo(() => decodeTarget(focus), [focus]);
  const { mutate: markOpened } = useMarkChapterOpened();
  useEffect(() => markOpened(chapter.id), [chapter.id, markOpened]);
  useAskFocus({ kind: 'chapter', chapterId: chapter.id });

  const textScale = useSettings((s) => s.textScale);
  const paper = useRef<HTMLElement>(null);
  const headings = useHeadings(chapter.summary, chapter.id);
  const current = useHeadingInView(headings);
  const [contentsOpen, setContentsOpen] = useState(false);
  const study = useChapterStudy(chapter);
  const course = catalog.course(chapter.courseId);
  const volume = shelfOf(catalog, chapter.courseId).find((v) => v.chapterIds.includes(chapter.id));

  const crumbs: Crumb[] = [{ label: t.library.title, to: '/library' }];
  if (course) crumbs.push({ label: course.title, to: `/course/${course.id}` });
  if (volume && !volume.whole) crumbs.push({ label: volume.title, to: bookPath(volume) });

  return (
    <Page title={chapterLabel(chapter)} windowTitle={chapter.title} crumbs={crumbs} className={cx(styles.wide, styles.withDock)}>
      <ReadingLine of={paper} />
      <ChapterHead chapter={chapter} done={study.done} scale={textScale} />
      <div className={styles.grid}>
        <aside className={styles.side}>
          <ContentsCard headings={headings} current={current} />
          <Tools study={study} />
        </aside>
        <article ref={paper} data-paper className={styles.paper}>
          <div className={styles.text}>
            {chapter.summary.length > 0 ? <RichContent blocks={chapter.summary} scale={textScale} focus={target} anchors={chapter.id} /> : <EmptyState bare glyph="sprout" title={t.chapter.noSummary} />}
            <End chapter={chapter} study={study} />
          </div>
        </article>
      </div>

      <div data-glass className={styles.dock}>
        {study.hasCards ? (
          <Button to={study.reviewTo} variant="onHero" icon={study.waiting > 0 ? 'albums' : 'shuffle'}>
            {study.waiting > 0 ? t.chapter.reviewCards(study.waiting) : t.library.practiceCourse}
          </Button>
        ) : null}
        {study.hasQuiz ? (
          // Beside the cards it is a small button; in a chapter with questions only, it is the one.
          study.hasCards ? (
            <IconButton look="plain" icon="checkbox-outline" label={t.chapter.quiz} busy={study.starting} onClick={study.startQuiz} size={46} />
          ) : (
            <Button variant="onHero" icon="checkbox" loading={study.starting} onClick={study.startQuiz}>
              {t.chapter.quiz}
            </Button>
          )
        ) : null}
        <IconButton look="plain" icon="list" label={t.chapter.contentsAndSize} onClick={() => setContentsOpen(true)} size={46} />
      </div>
      {contentsOpen ? (
        <Dialog label={t.chapter.contentsAndSize} onClose={() => setContentsOpen(false)}>
          <div className={styles.sheet}>
            <TextSize />
            {headings.length > 1 ? <Contents headings={headings} current={current} onGo={() => setContentsOpen(false)} /> : null}
          </div>
        </Dialog>
      ) : null}
    </Page>
  );
}

/** What can be done with a chapter: review its cards, take a short quiz, mark it read. */
function useChapterStudy(chapter: Chapter) {
  const now = useNow();
  const navigate = useNavigate();
  const ids = [chapter.id];
  const counts = useCardCounts(ids, now);
  const fresh = useNewCardsToday(ids, now) ?? 0;
  const awaiting = useCardsAwaitingRead(ids) ?? 0;
  const progress = useChapterProgress();
  const setCompleted = useSetChapterCompleted();
  const createExam = useCreateExam();
  const done = progress.data?.get(chapter.id)?.completedAt != null;
  const hasCards = chapter.cardIds.length > 0;
  const waiting = (counts?.due ?? 0) + fresh;
  // A chapter of a multiple-choice course is practised whole: every question it has, once.
  const whole = features.exams && asksChoice(chapter.courseId) ? chapter.questionIds.length : 0;
  return {
    done,
    awaiting,
    waiting,
    hasCards,
    hasQuiz: features.exams && (chapter.questionIds.length > 0 || hasCards),
    /** How many questions the quiz asks when it asks all of them; 0 when it is a short one, picked from the chapter. */
    whole,
    // With nothing waiting it goes straight to free practice, not to an empty review.
    reviewTo: reviewPath(encodeScope({ type: 'chapter', id: chapter.id }), waiting > 0 ? 'due' : 'all'),
    starting: createExam.isPending,
    toggleDone: () => {
      if (!done) haptics.success();
      setCompleted.mutate({ chapterId: chapter.id, completed: !done });
    },
    startQuiz: () =>
      createExam.mutate(
        {
          config: defaultExamConfig([chapter.id], { timeLimit: 0, feedback: 'immediate', ...(whole > 0 ? { count: whole, sources: { bank: true, cards: false } } : {}) }),
          title: t.exams.titleFor(chapter.title),
        },
        {
          onSuccess: (id) => {
            if (id) void navigate(`/exam/${id}`);
          },
        },
      ),
  };
}

type ChapterStudy = ReturnType<typeof useChapterStudy>;

function ChapterHead({ chapter, done, scale }: { chapter: Chapter; done: boolean; scale: number }) {
  const catalog = useCatalog();
  const part = catalog.partOf(chapter.id);
  const recall = useRecall([chapter.id], useNow());
  const minutes = readingMinutes(chapter.summary);
  return (
    <header className={styles.top} style={{ '--scale': scale } as CSSProperties}>
      <div className={styles.badges}>
        <Pill tone="primary">{chapterLabel(chapter)}</Pill>
        {part ? (
          <Text variant="label" weight="medium" color="muted" bidi lines={1}>
            {part.title}
          </Text>
        ) : null}
      </div>
      <Text as="h1" variant="display" weight="extrabold" bidi className="balance">
        {chapter.title}
      </Text>
      <div className={styles.meta}>
        {minutes > 0 ? <Meta icon="time-outline">{t.chapter.readingTime(minutes)}</Meta> : null}
        {chapter.cardIds.length > 0 ? <Meta icon="albums-outline">{t.common.cards(chapter.cardIds.length)}</Meta> : null}
        {recall?.seenAverage != null ? <Meta icon="pulse-outline">{t.recall.chapterMeta(faPercent(recall.seenAverage))}</Meta> : null}
        {done ? (
          <Pill tone="success" icon="checkmark-circle">
            {t.chapter.markedRead}
          </Pill>
        ) : null}
      </div>
    </header>
  );
}

const Meta = ({ icon, children }: { icon: IconName; children: ReactNode }) => (
  <span>
    <Icon name={icon} size={17} />
    {children}
  </span>
);

/** Beside the paper, always at hand. */
function Tools({ study }: { study: ChapterStudy }) {
  return (
    <div data-glass className={styles.tools}>
      {study.hasCards ? (
        <Button to={study.reviewTo} variant="onHero" icon={study.waiting > 0 ? 'albums' : 'shuffle'} full>
          {study.waiting > 0 ? t.chapter.reviewCards(study.waiting) : t.library.practiceCourse}
        </Button>
      ) : null}
      {study.hasQuiz ? (
        <Button variant={study.hasCards ? 'glass' : 'onHero'} icon={study.hasCards ? 'checkbox-outline' : 'checkbox'} loading={study.starting} onClick={study.startQuiz} full>
          {t.chapter.quiz}
        </Button>
      ) : null}
      <Button variant="glass" icon={study.done ? 'checkmark-circle' : 'checkmark-circle-outline'} onClick={study.toggleDone} full>
        {study.done ? t.chapter.markedRead : t.chapter.markRead}
      </Button>
      {!study.done && study.awaiting > 0 ? <p className={styles.note}>{t.chapter.cardsAwaitRead(study.awaiting)}</p> : null}
      <hr />
      <TextSize />
    </div>
  );
}

/** The size is changed where the text is read. */
function TextSize() {
  const value = useSettings((s) => s.textScale);
  const update = useSettings((s) => s.update);
  return (
    <div className={styles.size}>
      {t.chapter.textSize}
      <Stepper label={t.chapter.textSize} value={value} min={0.8} max={1.6} step={0.1} format={faPercent} onChange={(textScale) => update({ textScale })} />
    </div>
  );
}

/** Where the text ends: take its quiz where that is what the chapter is for, ask, try its exam questions, mark it read, and go on to the next chapter. */
function End({ chapter, study }: { chapter: Chapter; study: ChapterStudy }) {
  const catalog = useCatalog();
  const dark = useDark();
  const course = catalog.course(chapter.courseId);
  const art = course ? courseArt(course) : undefined;
  const tint = art ? (dark ? art.onDark : art.onLight) : undefined;
  // The glossary is not a chapter to read on to: the ways on and back pass over it.
  const order = (course?.chapterIds ?? []).filter((id) => id === chapter.id || !isGlossary(id));
  const at = order.indexOf(chapter.id);
  const next = catalog.chapter(order[at + 1] ?? '');
  const previous = catalog.chapter(order[at - 1] ?? '');
  const likely = features.exams ? likelyIn(catalog, [chapter.id]) : [];
  return (
    <div className={styles.end}>
      <Ornament />
      {study.whole > 0 ? (
        <Surface padding={16} onClick={study.startQuiz} className={styles.docked}>
          <span className={styles.way}>
            <IconTile icon="checkbox" tone="accent" size={44} />
            <span className="col grow">
              <Text weight="bold">{t.chapter.quiz}</Text>
              <Text variant="caption" color="muted">
                {t.chapter.quizWhole(study.whole)}
              </Text>
            </span>
            <span className={styles.go}>
              <Icon name="arrow-forward" size={18} />
            </span>
          </span>
        </Surface>
      ) : null}
      <Surface padding={16} onClick={openAsk}>
        <span className={styles.way}>
          <IconTile icon="chatbubbles" size={44} />
          <span className="col grow">
            <Text weight="bold">{t.ask.entryTitle}</Text>
            <Text variant="caption" color="muted">
              {t.ask.entryMessage}
            </Text>
          </span>
          <span className={styles.go}>
            <Icon name="arrow-forward" size={18} />
          </span>
        </span>
      </Surface>
      {likely.length > 0 ? (
        <Surface padding={16} to={likelyQuestionPath(chapter.courseId, likely[0].id, { ...NO_FILTER, chapterId: chapter.id })}>
          <span className={styles.way}>
            <IconTile glyph="file-question-outline" tone="accent" size={44} />
            <span className="col grow">
              <Text weight="bold">{t.likely.ofChapter}</Text>
              <Text variant="caption" color="muted">
                {t.likely.ofChapterHint(likely.length)}
              </Text>
            </span>
            <span className={styles.go}>
              <Icon name="arrow-forward" size={18} />
            </span>
          </span>
        </Surface>
      ) : null}
      <Button size="lg" full variant={study.done ? 'tonal' : 'primary'} icon={study.done ? 'checkmark-circle' : 'checkmark-circle-outline'} onClick={study.toggleDone}>
        {study.done ? t.chapter.markedRead : t.chapter.markRead}
      </Button>
      {!study.done && study.awaiting > 0 ? (
        <Text as="p" variant="caption" color="muted" center>
          {t.chapter.cardsAwaitRead(study.awaiting)}
        </Text>
      ) : null}
      <div className={cx(styles.ways, previous && next && styles.pair)}>
        {previous ? <Way chapter={previous} label={t.chapter.previousChapter} back /> : null}
        {next ? <Way chapter={next} label={t.chapter.nextChapter} tint={tint} /> : null}
      </div>
      {next ? null : (
        <Text as="p" variant="caption" color="faint" center>
          {t.chapter.lastChapter}
        </Text>
      )}
    </div>
  );
}

function Way({ chapter, label, tint, back }: { chapter: Chapter; label: string; tint?: string; back?: boolean }) {
  const arrow = (
    <span className={cx(styles.go, back && styles.back)}>
      <Icon name={back ? 'arrow-back' : 'arrow-forward'} size={18} />
    </span>
  );
  return (
    <Surface padding={16} to={`/chapter/${chapter.id}`} aria-label={`${label}: ${chapter.title}`}>
      <span className={styles.way}>
        {back ? arrow : null}
        <span className="col grow">
          <Text variant="caption" weight="bold" color={tint ? undefined : 'muted'} style={tint ? { color: tint } : undefined}>
            {`${label}${t.common.sep}${chapterLabel(chapter)}`}
          </Text>
          <Text weight="bold" bidi lines={2}>
            {chapter.title}
          </Text>
        </span>
        {back ? null : arrow}
      </span>
    </Surface>
  );
}
