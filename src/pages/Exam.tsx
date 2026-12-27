import { Navigate, useParams } from 'react-router';

import { Page } from '@/app/Page';
import { ExamRunner } from '@/features/quiz/components/ExamRunner';
import { useAttempt } from '@/features/quiz/hooks';
import { t } from '@/i18n/fa';
import { Button, EmptyState, Loading } from '@/ui';

/** An exam that runs; one that is finished shows its result instead. */
export function ExamPage() {
  const { attemptId = '' } = useParams();
  const attempt = useAttempt(attemptId);
  if (!attempt.isFetchedAfterMount) return <Loading />;
  if (!attempt.data) return <ExamNotFound />;
  if (attempt.data.finishedAt !== null) return <Navigate to={`/exam/${attemptId}/result`} replace />;
  return <ExamRunner key={attemptId} attempt={attempt.data} />;
}

export function ExamNotFound() {
  return (
    <Page title={t.common.notFound} crumbs={[{ label: t.exams.title, to: '/exams' }]}>
      <EmptyState icon="help-circle" tone="neutral" title={t.common.notFound} message={t.common.notFoundMessage} action={<Button to="/exams">{t.exams.title}</Button>} />
    </Page>
  );
}
