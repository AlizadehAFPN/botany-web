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

/** Which main page a page belongs to. */
export function sectionOf(pathname: string): string | null {
  if (pathname === '/') return '/';
  if (pathname === '/library' || /^\/(course|chapter)\//.test(pathname)) return '/library';
  if (pathname === '/exams' || pathname.startsWith('/exam/')) return '/exams';
  return pathname === '/progress' ? '/progress' : null;
}
