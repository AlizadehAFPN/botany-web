import { Columns, Page } from '@/app/Page';
import { useCatalog } from '@/catalog/store';
import { useNow } from '@/db/queries';
import { useAttempts } from '@/features/quiz/hooks';
import { DayLeaf } from '@/features/today/components/DayLeaf';
import { MyShelves } from '@/features/today/components/MyShelves';
import { WeekAhead } from '@/features/today/components/WeekAhead';
import { useDay } from '@/features/today/hooks';
import { t } from '@/i18n/fa';
import { features } from '@/lib/features';
import { faDate, faWeekday } from '@/lib/format';
import { Button, EmptyState, IconTile, ListRow, SectionHeader, Surface, Text } from '@/ui';

/**
 * Today answers one question: what do I do now? The day's sheet («برگِ امروز», DayLeaf) holds the
 * whole answer. Beside it, how many cards each of the next days brings (WeekAhead), and the
 * courses as shelves. Looking back is the progress page's job.
 */
export function TodayPage() {
  const catalog = useCatalog();
  const now = useNow();
  const day = useDay(now);
  const overline = `${faWeekday(now)}${t.common.sep}${faDate(now)}`;
  if (catalog.totals.chapters === 0) {
    return (
      <Page title={t.today.title} overline={overline}>
        <EmptyState
          glyph="sprout"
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
    <Page title={t.today.title} overline={overline}>
      <Columns
        weights={[1.18, 1]}
        lead={
          <>
            <DayLeaf day={day} now={now} />
            {features.exams ? <UnfinishedExam /> : null}
          </>
        }>
        <WeekAhead now={now} />
        <MyShelves now={now} />
      </Columns>
    </Page>
  );
}

function UnfinishedExam() {
  const open = useAttempts().data?.find((a) => a.finishedAt === null);
  if (!open) return null;
  return (
    <>
      <SectionHeader title={t.today.unfinishedExam} />
      <Surface padding="8px 20px">
        <ListRow
          to={`/exam/${open.id}`}
          title={open.title}
          subtitle={t.exams.answered(open.answeredCount, open.total)}
          leading={<IconTile icon="document-text" tone="warning" />}
          trailing={
            <Text variant="label" weight="bold" color="primary">
              {t.today.resume}
            </Text>
          }
          bidi
        />
      </Surface>
    </>
  );
}
