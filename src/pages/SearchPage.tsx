import { useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router';

import { Page } from '@/app/Page';
import { Search } from '@/features/search/components/Search';
import { t } from '@/i18n/fa';

/** Search as a page of its own. What was asked is kept with the page, so the way back from a result leads to the results again. */
export function SearchPage() {
  const navigate = useNavigate();
  const { state } = useLocation() as { state: { asked?: string } | null };
  const remember = useCallback((asked: string) => void navigate('.', { replace: true, state: { asked }, preventScrollReset: true }), [navigate]);
  return (
    <Page title={t.search.title} heading={t.search.title} crumbs={[{ label: t.tabs.today, to: '/' }]} width="reading">
      <Search page initial={state?.asked} onAsked={remember} />
    </Page>
  );
}
