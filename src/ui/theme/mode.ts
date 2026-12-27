/** Which theme the page is in: the one chosen in Settings, or the computer's own. */
import { useEffect, useSyncExternalStore } from 'react';

import { useSettings } from '@/settings/store';

const query = matchMedia('(prefers-color-scheme: dark)');

function subscribe(listener: () => void) {
  query.addEventListener('change', listener);
  return () => query.removeEventListener('change', listener);
}

export function useDark(): boolean {
  const theme = useSettings((s) => s.theme);
  const system = useSyncExternalStore(subscribe, () => query.matches);
  return theme === 'system' ? system : theme === 'dark';
}

/** Keeps the page in the theme; public/theme.js sets the first one, before anything is drawn. */
export function useThemeOnPage(): void {
  const dark = useDark();
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  }, [dark]);
}
