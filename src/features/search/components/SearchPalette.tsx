import { useEffect } from 'react';
import { create } from 'zustand';

import { t } from '@/i18n/fa';
import { Dialog } from '@/ui';

import { Search } from './Search';
import styles from './Search.module.css';

const usePalette = create<{ open: boolean }>(() => ({ open: false }));
export const openSearch = () => usePalette.setState({ open: true });
const close = () => usePalette.setState({ open: false });

/** ⌘ on a Mac, Ctrl elsewhere. */
export const SEARCH_KEYS = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘K' : 'Ctrl K';

/** Search over whatever page is open: ⌘K (or Ctrl+K), or a slash. */
export function SearchPalette() {
  const open = usePalette((s) => s.open);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLElement && (e.target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName));
      if ((e.code === 'KeyK' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !typing && !document.querySelector('dialog[open]'))) {
        e.preventDefault();
        openSearch();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  if (!open) return null;
  return (
    <Dialog label={t.search.title} onClose={close} className={styles.palette}>
      <Search onGo={close} />
    </Dialog>
  );
}
