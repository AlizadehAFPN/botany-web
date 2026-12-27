import { Page } from '@/app/Page';
import { t } from '@/i18n/fa';
import { Button, EmptyState } from '@/ui';

/** An address that leads nowhere: a chapter that has gone from its course, or no page at all. */
export function NotFoundPage() {
  return (
    <Page title={t.common.notFound} crumbs={[{ label: t.tabs.today, to: '/' }]}>
      <EmptyState
        icon="help-circle"
        title={t.common.notFound}
        message={t.common.notFoundMessage}
        tone="neutral"
        action={
          <Button to="/library" variant="tonal" icon="library">
            {t.tabs.library}
          </Button>
        }
      />
    </Page>
  );
}
