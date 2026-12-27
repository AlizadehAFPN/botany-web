import '@fontsource-variable/vazirmatn/wght.css';
import '@/ui/styles/tokens.css';
import '@/ui/styles/base.css';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router';

import { ErrorPage } from '@/app/ErrorPage';
import { createRouter } from '@/app/router';
import { setCatalog } from '@/catalog/store';
import { DbProvider, openDatabase } from '@/db/database';
import { loadCatalog } from '@/features/content/load';
import { LaunchIntro } from '@/features/intro/LaunchIntro';

const root = createRoot(document.getElementById('root')!);

/** What is asked is on this device and changes only when something here changes it, so answers stay until then. */
const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: Infinity, gcTime: Infinity, retry: false, networkMode: 'always' },
    mutations: { networkMode: 'always' },
  },
});

async function start() {
  const db = await openDatabase();
  setCatalog(await loadCatalog(db));
  root.render(
    <StrictMode>
      <DbProvider value={db}>
        <QueryClientProvider client={queryClient}>
          <RouterProvider router={createRouter()} />
        </QueryClientProvider>
      </DbProvider>
      <LaunchIntro />
    </StrictMode>,
  );
}

start().catch((error: unknown) => root.render(<ErrorPage error={error} />));

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  // Kept for opening the site at once, and without the internet (src/sw.ts). The page itself comes first.
  window.addEventListener('load', () => void navigator.serviceWorker.register('/sw.js').catch(() => {}));
  // Study progress lives in this browser until it is synced: ask that it not be cleared for space.
  void navigator.storage?.persist?.();
}
