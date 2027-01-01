import { useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router';

import { Columns, Page } from '@/app/Page';
import type { Catalog } from '@/catalog/catalog';
import { decodeScope, scopeChapterIds } from '@/catalog/scope';
import { useCatalog } from '@/catalog/store';
import type { Course } from '@/catalog/types';
import { useNow } from '@/db/queries';
import { useRecall } from '@/features/flashcards/hooks';
import { CourseHeading } from '@/features/library/components/CourseHeading';
import { shelfOf, volumeParts } from '@/features/library/shelf';
import { KindPill } from '@/features/quiz/components/KindPill';
import styles from '@/features/quiz/components/quiz.module.css';
import { checkState, VolumePicker } from '@/features/quiz/components/VolumePicker';
import { defaultExamConfig, useCreateExam } from '@/features/quiz/hooks';
import { kindOfCourse } from '@/features/quiz/kinds';
import { examPool } from '@/features/quiz/materialize';
import { courseExamsPath } from '@/features/quiz/paths';
import { askedIn } from '@/features/quiz/standing';
import type { ExamFocus } from '@/features/quiz/types';
import { t } from '@/i18n/fa';
import { faDigits, faPercent } from '@/lib/format';
import { useSettings, type ExamFeedback } from '@/settings/store';
import { Button, Divider, IconTile, Pill, SectionHeader, SegmentedControl, Stepper, Surface, Text, ToggleRow } from '@/ui';

/**
 * Builds an exam of one course on one page: what it is made from (a row per volume, opened only
 * to pick single chapters) beside how it runs. `?scope=`: the course, or the part or chapter of it
 * to start with. Without one there is no course to ask, and the exams page is where one is chosen.
 */
export function NewExamPage() {
  const catalog = useCatalog();
  const [params] = useSearchParams();
  const scope = decodeScope(catalog, params.get('scope') ?? undefined);
  const chapterIds = scope.type === 'all' ? [] : scopeChapterIds(catalog, scope);
  const course = catalog.course(catalog.chapter(chapterIds[0] ?? '')?.courseId ?? '');
  return course ? <Builder key={course.id} course={course} initial={chapterIds} /> : <Navigate to="/exams" replace />;
}

function Builder({ course, initial }: { course: Course; initial: readonly string[] }) {
  const catalog = useCatalog();
  const navigate = useNavigate();
  const defaults = useSettings();
  const createExam = useCreateExam();

  const volumes = shelfOf(catalog, course.id);
  // A question bank is made for exams; the cards are asked only where there is none, or when they are wanted too.
  const hasBank = askedIn(catalog, course.chapterIds).length > 0;
  const hasCards = catalog.cardsIn(course.chapterIds).length > 0;

  const [selected, setSelected] = useState<ReadonlySet<string>>(() => new Set(initial));
  // A volume opens by itself only where its chapters are worth seeing: when some of them are picked and some are not.
  const [opened, setOpened] = useState<ReadonlySet<string>>(() => new Set(volumes.filter((v) => checkState(v.chapterIds, selected) === 'mixed').map((v) => v.id)));
  const [sources, setSources] = useState({ bank: true, cards: !hasBank });
  const [count, setCount] = useState(defaults.examQuestionCount);
  const [timeLimit, setTimeLimit] = useState(defaults.examTimeLimit);
  const [feedback, setFeedback] = useState<ExamFeedback>(defaults.examFeedback);
  const [focus, setFocus] = useState<ExamFocus>('random');
  const [error, setError] = useState<string | null>(null);
  const now = useNow();

  // Keep chapters in content order, whatever order they were ticked in.
  const allIds = course.chapterIds.filter((id) => catalog.chapter(id));
  const chapterIds = allIds.filter((id) => selected.has(id));
  const pool = examPool(catalog, { chapterIds, sources });
  const available = pool.questions.length + pool.cards.length;
  const effectiveCount = Math.min(count, available);
  const canStart = effectiveCount > 0;
  const recall = useRecall(chapterIds, now);
  const everything = chapterIds.length === allIds.length;

  const toggle = (ids: readonly string[], on: boolean) => {
    setError(null);
    setSelected((prev) => {
      const next = new Set(prev);
      for (const id of ids) {
        if (on) next.add(id);
        else next.delete(id);
      }
      return next;
    });
  };
  const toggleOpened = (volumeId: string) =>
    setOpened((prev) => {
      const next = new Set(prev);
      if (!next.delete(volumeId)) next.add(volumeId);
      return next;
    });

  const start = async () => {
    const id = await createExam.mutateAsync({
      config: defaultExamConfig(chapterIds, { count: effectiveCount, sources, focus, timeLimit, feedback }),
      title: examTitle(catalog, course, chapterIds),
    });
    if (id) void navigate(`/exam/${id}`, { replace: true });
    else setError(t.builder.noQuestions);
  };

  const starter = (
    <>
      <div className="center">
        {error || !canStart ? (
          <Pill tone="danger" icon="alert-circle">
            {error ?? t.builder.nothingSelected}
          </Pill>
        ) : (
          <Text variant="label" weight="semibold" color="muted">
            {t.builder.summary(effectiveCount, chapterIds.length, timeLimit === 0 ? t.builder.summaryNoLimit : t.common.minutes(timeLimit))}
          </Text>
        )}
      </div>
      <Button icon="play" size="lg" full disabled={!canStart} loading={createExam.isPending} onClick={() => void start()}>
        {t.builder.start}
      </Button>
    </>
  );

  return (
    <Page
      title={t.builder.title}
      crumbs={[
        { label: t.exams.title, to: '/exams' },
        { label: course.title, to: courseExamsPath(course.id) },
      ]}>
      <CourseHeading course={course} title={t.builder.title} now={now}>
        <Text variant="label" weight="semibold" color="muted" bidi>
          {course.title}
        </Text>
        <KindPill kind={kindOfCourse(course.id)} />
      </CourseHeading>
      <Columns
        weights={[1.12, 1]}
        lead={
          <>
            <SectionHeader
              title={t.builder.scope}
              action={
                <div className="row" style={{ gap: 12 }}>
                  <Text variant="label" weight="semibold" color="muted">
                    {t.builder.chaptersOf(chapterIds.length, allIds.length)}
                  </Text>
                  <Button variant="glass" size="sm" onClick={() => toggle(allIds, !everything)}>
                    {everything ? t.builder.selectNone : t.builder.selectAll}
                  </Button>
                </div>
              }
            />
            {volumes.map((volume) => (
              <VolumePicker key={volume.id} volume={volume} course={course} selected={selected} open={opened.has(volume.id)} onOpen={() => toggleOpened(volume.id)} onToggle={toggle} />
            ))}
          </>
        }>
        <SectionHeader title={t.builder.settings} />
        <Surface className={styles.settings}>
          <div className={styles.setting}>
            <IconTile icon="list" tone="info" size={42} />
            <div className="grow">
              <Text as="p" weight="semibold">
                {t.builder.count}
              </Text>
              <Text as="p" variant="caption" color="muted">
                {t.builder.available(available)}
              </Text>
            </div>
            <Stepper typed label={t.builder.count} value={effectiveCount} min={available > 0 ? 1 : 0} max={Math.max(available, 1)} onChange={setCount} />
          </div>
          <Divider />
          <div className={styles.setting}>
            <IconTile icon="timer-outline" tone="warning" size={42} />
            <div className="grow">
              <Text as="p" weight="semibold">
                {t.builder.timeLimit}
              </Text>
              <Text as="p" variant="caption" color="muted">
                {timeLimit === 0 ? t.builder.noLimit : t.common.minutes(timeLimit)}
              </Text>
            </div>
            <Stepper typed label={t.builder.timeLimit} value={timeLimit} min={0} max={180} step={5} format={(v) => (v === 0 ? '∞' : faDigits(v))} onChange={setTimeLimit} />
          </div>
          <Divider />
          <div className={styles.field}>
            <Text as="p" weight="semibold">
              {t.builder.feedback}
            </Text>
            <SegmentedControl
              label={t.builder.feedback}
              options={[
                { value: 'immediate', label: t.builder.feedbackImmediate },
                { value: 'end', label: t.builder.feedbackEnd },
              ]}
              value={feedback}
              onChange={setFeedback}
            />
          </div>
          <Divider />
          <div className={styles.field}>
            <Text as="p" weight="semibold">
              {t.builder.focus}
            </Text>
            <SegmentedControl
              label={t.builder.focus}
              options={[
                { value: 'random', label: t.builder.focusRandom, icon: 'shuffle' },
                { value: 'weak', label: t.builder.focusWeak, icon: 'locate-outline' },
              ]}
              value={focus}
              onChange={setFocus}
            />
            <Text as="p" variant="caption" color="muted">
              {focus === 'weak' ? t.builder.focusWeakHint : t.builder.focusRandomHint}
            </Text>
            {sources.cards && recall && recall.seen > 0 ? (
              <Text as="p" variant="caption" weight="semibold" color="primary">
                {t.builder.readiness(faPercent(recall.overall))}
              </Text>
            ) : null}
          </div>
          {hasBank && hasCards ? (
            <>
              <Divider />
              <ToggleRow label={t.builder.fromCards} description={t.builder.fromCardsHint} value={sources.cards} onChange={(cards) => setSources((s) => ({ ...s, cards }))} />
            </>
          ) : null}
        </Surface>
        <Surface className={styles.starter}>{starter}</Surface>
      </Columns>
      <div data-glass className={styles.builderFoot}>
        {starter}
      </div>
    </Page>
  );
}

/** «آزمون: <course, volume, part or chapter>» when the selection is exactly one of them, otherwise the course and how many chapters. */
function examTitle(catalog: Catalog, course: Course, chapterIds: readonly string[]): string {
  const same = (ids: readonly string[]) => ids.length === chapterIds.length && ids.every((id) => chapterIds.includes(id));
  if (same(course.chapterIds)) return t.exams.titleFor(course.title);
  const chapter = chapterIds.length === 1 ? catalog.chapter(chapterIds[0]) : undefined;
  if (chapter) return t.exams.titleFor(chapter.title);
  const volumes = shelfOf(catalog, course.id);
  const volume = volumes.find((v) => same(v.chapterIds));
  if (volume) return t.exams.titleFor(volume.title);
  const part = volumes.flatMap((v) => volumeParts(catalog, v)).find((p) => p.title !== null && same(p.chapters.map((c) => c.id)));
  return part?.title ? t.exams.titleFor(part.title) : t.exams.mixedTitle(course.title, chapterIds.length);
}
