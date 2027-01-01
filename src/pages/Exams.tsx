import { useState } from 'react';

import { Columns, Page } from '@/app/Page';
import { useCatalog } from '@/catalog/store';
import { AttemptList } from '@/features/quiz/components/AttemptList';
import { CourseExamCard } from '@/features/quiz/components/CourseExamCard';
import { KindsCard } from '@/features/quiz/components/KindsCard';
import { useAttempts } from '@/features/quiz/hooks';
import { t } from '@/i18n/fa';
import { Button, EmptyState, SectionHeader } from '@/ui';

/** How many of the latest results are shown before asking for the rest. */
const LATEST = 5;

/**
 * Exams, by course: what was left open, then every course with the kind of its exam and how it
 * stands (each opens its own page of exams), beside the latest results and what the two kinds are.
 */
export function ExamsPage() {
  const catalog = useCatalog();
  const attempts = useAttempts().data ?? [];
  const [all, setAll] = useState(false);
  const open = attempts.filter((a) => a.finishedAt === null);
  const finished = attempts.filter((a) => a.finishedAt !== null);
  if (catalog.courses.length === 0) {
    return (
      <Page title={t.exams.title}>
        <EmptyState
          icon="checkbox-outline"
          title={t.today.noContent}
          message={t.today.noContentMessage}
          action={
            <Button to="/courses" icon="add">
              {t.today.chooseCourses}
            </Button>
          }
        />
      </Page>
    );
  }
  return (
    <Page title={t.exams.title}>
      <Columns
        lead={
          <>
            {open.length > 0 ? (
              <>
                <SectionHeader title={t.exams.inProgress} />
                <AttemptList attempts={open} />
              </>
            ) : null}
            <SectionHeader title={t.exams.courses} />
            {catalog.courses.map((course) => (
              <CourseExamCard key={course.id} course={course} />
            ))}
          </>
        }>
        {finished.length > 0 ? (
          <>
            <SectionHeader title={t.exams.latest} />
            <AttemptList attempts={all ? finished : finished.slice(0, LATEST)} />
            {!all && finished.length > LATEST ? (
              <Button variant="glass" onClick={() => setAll(true)}>
                {t.courseExams.showAll(finished.length)}
              </Button>
            ) : null}
          </>
        ) : null}
        <SectionHeader title={t.kinds.difference} />
        <KindsCard />
      </Columns>
    </Page>
  );
}
