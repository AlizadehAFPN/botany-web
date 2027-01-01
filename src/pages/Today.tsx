import { Columns, Page } from '@/app/Page';
import { useCatalog } from '@/catalog/store';
import { useNow } from '@/db/queries';
import { StartCard } from '@/features/guide/components/StartCard';
import { useGuide } from '@/features/guide/hooks';
import { AttemptList } from '@/features/quiz/components/AttemptList';
import { useAttempts } from '@/features/quiz/hooks';
import { DayLeaf } from '@/features/today/components/DayLeaf';
import { WeekAhead } from '@/features/today/components/WeekAhead';
import { useDay } from '@/features/today/hooks';
import { t } from '@/i18n/fa';
import { features } from '@/lib/features';
import { faDate, faWeekday } from '@/lib/format';
import { SectionHeader } from '@/ui';

/**
 * Today answers one question: what do I do now? The day's sheet («برگِ امروز», DayLeaf) holds the
 * whole answer. Under it an exam left open, and beside it how many cards each of the next days
 * brings (WeekAhead). Someone new to the site gets the first steps (StartCard): above the sheet
 * until a chapter has been read, beside it after that. The courses are their own page's job, and
 * looking back is the progress page's.
 */
export function TodayPage() {
  const catalog = useCatalog();
  const now = useNow();
  const day = useDay(now);
  const guide = useGuide();
  const overline = `${faWeekday(now)}${t.common.sep}${faDate(now)}`;
  if (catalog.totals.chapters === 0) {
    return (
      <Page title={t.today.title} overline={overline} width="reading">
        <StartCard />
      </Page>
    );
  }
  const isNew = guide?.next === 'read';
  return (
    <Page title={t.today.title} overline={overline}>
      <Columns
        weights={[1.18, 1]}
        lead={
          <>
            {isNew ? <StartCard /> : null}
            <DayLeaf day={day} now={now} />
            {features.exams ? <UnfinishedExam /> : null}
          </>
        }>
        {isNew ? null : <StartCard />}
        <WeekAhead now={now} />
      </Columns>
    </Page>
  );
}

/** The exam or practice left open last; any others wait on the exams page. */
function UnfinishedExam() {
  const open = useAttempts().data?.find((a) => a.finishedAt === null);
  if (!open) return null;
  return (
    <>
      <SectionHeader title={t.today.unfinishedExam} />
      <AttemptList attempts={[open]} />
    </>
  );
}
