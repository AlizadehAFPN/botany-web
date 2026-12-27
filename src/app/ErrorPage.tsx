import { useEffect } from 'react';
import { useRouteError } from 'react-router';

import { t } from '@/i18n/fa';
import { Button, EmptyState } from '@/ui';

import { Scene } from './Scene';

/** Something broke: said plainly, with a way to go on. */
export function ErrorPage({ error }: { error: unknown }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <>
      <Scene />
      <main data-scene style={{ display: 'grid', placeContent: 'center', minHeight: '100dvh', padding: 20 }}>
        <EmptyState
          icon="warning"
          tone="warning"
          title={t.errors.title}
          message={t.errors.message}
          action={
            <Button icon="refresh" onClick={() => location.reload()}>
              {t.common.retry}
            </Button>
          }
        />
      </main>
    </>
  );
}

/** The same for a page that broke while it was drawn. */
export const RouteError = () => <ErrorPage error={useRouteError()} />;
