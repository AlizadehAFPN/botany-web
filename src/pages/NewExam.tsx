import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';

import { Columns, Page } from '@/app/Page';
import type { Catalog } from '@/catalog/catalog';
import { decodeScope, scopeChapterIds } from '@/catalog/scope';
import { useCatalog } from '@/catalog/store';
import { useNow } from '@/db/queries';
import { useRecall } from '@/features/flashcards/hooks';
import { checkState, CoursePicker } from '@/features/quiz/components/CoursePicker';
import styles from '@/features/quiz/components/quiz.module.css';
import { defaultExamConfig, useCreateExam } from '@/features/quiz/hooks';
import { examPool } from '@/features/quiz/materialize';
import type { ExamFocus } from '@/features/quiz/types';
import { t } from '@/i18n/fa';
import { faDigits, faPercent } from '@/lib/format';
import { useSettings, type ExamFeedback } from '@/settings/store';
import { Button, Divider, IconTile, Pill, SectionHeader, SegmentedControl, Stepper, Surface, Text, ToggleRow } from '@/ui';

/**
 * Builds an exam on one page: what it is made from (one row per course, opened only to pick
 * single chapters) beside how it runs. `?scope=` preselects the chapters of a course, a part, a
 * volume or a chapter.
 */
export function NewExamPage() {
  const catalog = useCatalog();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const defaults = useSettings();
  const createExam = useCreateExam();

  const [selected, setSelected] = useState<ReadonlySet<string>>(() => new Set(scopeChapterIds(catalog, decodeScope(catalog, params.get('scope') ?? undefined))));
  // A course opens by itself only where its chapters are worth seeing: when some of them are picked and some are not.
  const [opened, setOpened] = useState<ReadonlySet<string>>(() => new Set(catalog.courses.filter((c) => checkState(c.chapterIds, selected) === 'mixed').map((c) => c.id)));
  const [sources, setSources] = useState({ bank: true, cards: true });
  const [count, setCount] = useState(defaults.examQuestionCount);
  const [timeLimit, setTimeLimit] = useState(defaults.examTimeLimit);
  const [feedback, setFeedback] = useState<ExamFeedback>(defaults.examFeedback);
  const [focus, setFocus] = useState<ExamFocus>('random');
  const [error, setError] = useState<string | null>(null);
  const now = useNow();

  // Keep chapters in content order, whatever order they were ticked in.
  const allIds = catalog.allChapterIds();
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
  const toggleOpened = (courseId: string) =>
    setOpened((prev) => {
      const next = new Set(prev);
      if (!next.delete(courseId)) next.add(courseId);
      return next;
    });

  const start = async () => {
    const id = await createExam.mutateAsync({
      config: defaultExamConfig(chapterIds, { count: effectiveCount, sources, focus, timeLimit, feedback }),
      title: examTitle(catalog, chapterIds),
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
    <Page title={t.builder.title} heading={t.builder.title} crumbs={[{ label: t.exams.title, to: '/exams' }]}>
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
            {catalog.courses.map((course) => (
              <CoursePicker key={course.id} course={course} selected={selected} open={opened.has(course.id)} onOpen={() => toggleOpened(course.id)} onToggle={toggle} />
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
            {recall && recall.seen > 0 ? (
              <Text as="p" variant="caption" weight="semibold" color="primary">
                {t.builder.readiness(faPercent(recall.overall))}
              </Text>
            ) : null}
          </div>
          <Divider />
          <Text as="p" weight="semibold">
            {t.builder.sources}
          </Text>
          <ToggleRow label={t.builder.bank} description={t.builder.bankHint} value={sources.bank} onChange={(bank) => setSources((s) => ({ ...s, bank }))} />
          <ToggleRow label={t.builder.fromCards} description={t.builder.fromCardsHint} value={sources.cards} onChange={(cards) => setSources((s) => ({ ...s, cards }))} />
        </Surface>
        <Surface className={styles.starter}>{starter}</Surface>
      </Columns>
      <div data-glass className={styles.builderFoot}>
        {starter}
      </div>
    </Page>
  );
}

/** «آزمون: <course, part or chapter>» when the selection is exactly one of them, otherwise a mixed title. */
function examTitle(catalog: Catalog, chapterIds: readonly string[]): string {
  if (chapterIds.length === 1) {
    const chapter = catalog.chapter(chapterIds[0]);
    if (chapter) return t.exams.titleFor(chapter.title);
  }
  if (chapterIds.length === catalog.totals.chapters && catalog.courses.length > 1) return t.exams.titleFor(t.common.all);
  const same = (ids: readonly string[]) => ids.length === chapterIds.length && ids.every((id) => chapterIds.includes(id));
  const course = catalog.courses.find((c) => same(c.chapterIds));
  if (course) return t.exams.titleFor(course.title);
  const part = catalog.courses.flatMap((c) => c.parts).find((p) => same(p.chapterIds));
  if (part) return t.exams.titleFor(part.title);
  return t.exams.mixedTitle(chapterIds.length);
}
