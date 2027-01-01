import { t } from '@/i18n/fa';
import { features } from '@/lib/features';
import type { IconName } from '@/ui';

/** The four main pages. */
export const NAV: readonly { to: string; label: string; icon: IconName; active: IconName }[] = [
  { to: '/', label: t.tabs.today, icon: 'sunny-outline', active: 'sunny' },
  { to: '/library', label: t.tabs.library, icon: 'library-outline', active: 'library' },
  ...(features.exams ? ([{ to: '/exams', label: t.tabs.exams, icon: 'checkbox-outline', active: 'checkbox' }] as const) : []),
  { to: '/progress', label: t.tabs.progress, icon: 'stats-chart-outline', active: 'stats-chart' },
];

/** Which main page a page belongs to. A course's exams and its progress are under those pages, the rest of it under the courses. */
export function sectionOf({ pathname, search }: { pathname: string; search: string }): string | null {
  if (pathname === '/') return '/';
  // A chapter's own questions are read from the chapter.
  const ofChapter = new URLSearchParams(search).has('chapterId');
  if (/^\/(exams$|exam\/)/.test(pathname) || (/^\/course\/[^/]+\/(exams|practice|question)(\/|$)/.test(pathname) && !ofChapter)) return '/exams';
  if (/^\/(course\/[^/]+\/)?progress$/.test(pathname)) return '/progress';
  return /^\/(library$|course\/|chapter\/)/.test(pathname) ? '/library' : null;
}
