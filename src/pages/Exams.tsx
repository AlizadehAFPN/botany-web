import { Columns, Page } from '@/app/Page';
import { encodeScope } from '@/catalog/scope';
import { useCatalog } from '@/catalog/store';
import { shelfOf, volumeScope } from '@/features/library/shelf';
import { AttemptList } from '@/features/quiz/components/AttemptList';
import { LikelyCard } from '@/features/quiz/components/LikelyCard';
import { MockExamCard } from '@/features/quiz/components/MockExamCard';
import styles from '@/features/quiz/components/quiz.module.css';
import { useAttempts } from '@/features/quiz/hooks';
import { likelyCourses } from '@/features/quiz/likely';
import { t } from '@/i18n/fa';
import { features } from '@/lib/features';
import { Button, EmptyState, HeroCard, HeroChip, SectionHeader, Text } from '@/ui';

/** What there is to do beside what has been done: a new exam, the unfinished ones, and every grade so far. */
export function ExamsPage() {
  const catalog = useCatalog();
  const attempts = useAttempts();
  const open = attempts.data?.filter((a) => a.finishedAt === null) ?? [];
  const finished = attempts.data?.filter((a) => a.finishedAt !== null) ?? [];
  const questions = catalog.totals.cards + catalog.totals.questions;
  return (
    <Page title={t.exams.title}>
      <Columns
        weights={[1, 1.15]}
        lead={
          <>
            <HeroCard pattern="plots" seed={1} className={styles.heroExam}>
              <HeroChip glyph="clipboard-text-outline">{t.common.questions(questions)}</HeroChip>
              <div>
                <Text as="h2" variant="display" weight="extrabold" color="onHero">
                  {t.exams.newExam}
                </Text>
                <Text as="p" color="onHeroMuted">
                  {t.exams.newExamHint}
                </Text>
              </div>
              <Button to="/exam/new" icon="add" size="lg" variant="onHero" disabled={questions === 0}>
                {t.builder.title}
              </Button>
            </HeroCard>
            {likelyCourses(catalog).map((course) => (
              <LikelyCard key={course.id} course={course} />
            ))}
            {features.exams
              ? catalog.courses.map((course) => {
                  const notes = shelfOf(catalog, course.id).find((v) => v.kind === 'jozve');
                  return notes ? <MockExamCard key={course.id} chapterIds={notes.chapterIds} scope={encodeScope(volumeScope(notes))} title={notes.title} course={course.title} /> : null;
                })
              : null}
            {open.length > 0 ? (
              <>
                <SectionHeader title={t.exams.inProgress} />
                <AttemptList attempts={open} />
              </>
            ) : null}
          </>
        }>
        <SectionHeader title={t.exams.history} />
        {finished.length > 0 ? <AttemptList attempts={finished} /> : attempts.data ? <EmptyState glyph="clipboard-text-outline" title={t.exams.noHistory} tone="neutral" fill /> : null}
      </Columns>
    </Page>
  );
}
