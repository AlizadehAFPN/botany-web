import type { KeyboardEvent, ReactNode } from 'react';

import { useBackdrop } from '@/features/backdrop/hooks';
import { BACKDROPS } from '@/features/backdrop/photos';
import { t } from '@/i18n/fa';
import { haptics } from '@/lib/haptics';
import { useSettings, type ThemePreference } from '@/settings/store';
import { cx, Icon, Text } from '@/ui';

import styles from './settings.module.css';

const THEMES: readonly ThemePreference[] = ['light', 'dark', 'system'];

/** The arrow keys move through a group of choices, as in any radio group; the page reads right to left. */
function moveInGroup(e: KeyboardEvent<HTMLElement>) {
  const by = e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowRight' || e.key === 'ArrowUp' ? -1 : 0;
  if (!by) return;
  const all = [...e.currentTarget.querySelectorAll<HTMLElement>('[role=radio]')];
  const at = all.indexOf(document.activeElement as HTMLElement);
  if (at < 0) return;
  e.preventDefault();
  const next = all[(at + by + all.length) % all.length];
  next.focus();
  next.click();
}

/** The look of the site: three small pictures of it, in front of the forest that is behind it now. */
export function ThemePicker() {
  const theme = useSettings((s) => s.theme);
  const update = useSettings((s) => s.update);
  const { photo } = useBackdrop();
  return (
    <div role="radiogroup" aria-label={t.settings.theme} className={styles.themes} onKeyDown={moveInGroup}>
      {THEMES.map((value) => (
        <button
          key={value}
          type="button"
          role="radio"
          aria-checked={theme === value}
          tabIndex={theme === value ? 0 : -1}
          className={styles.theme}
          onClick={() => {
            if (theme !== value) haptics.tap();
            update({ theme: value });
          }}>
          <span className={styles.window} aria-hidden>
            {value === 'dark' ? null : <Miniature photo={photo.thumb} />}
            {value === 'light' ? null : <Miniature photo={photo.thumb} dusk split={value === 'system'} />}
          </span>
          {t.settings.themeOptions[value]}
        </button>
      ))}
    </div>
  );
}

/** The site in small: the sidebar, a title and three cards. */
const Miniature = ({ photo, dusk, split }: { photo: string; dusk?: boolean; split?: boolean }) => (
  <span className={cx(styles.half, dusk && styles.dusk, split && styles.split)} style={{ backgroundImage: `url(${photo})` }}>
    {Array.from({ length: 7 }, (_, i) => (
      <i key={i} />
    ))}
  </span>
);

/**
 * Chooses the forest behind the site: the first tile lets it change by the day, each of the others
 * keeps one photograph for good. The page itself is the preview.
 */
export function BackdropPicker() {
  const update = useSettings((s) => s.update);
  const { mode, photo, todays } = useBackdrop();
  const rotating = mode === 'rotate';
  return (
    <>
      <div role="radiogroup" aria-label={t.settings.backdrop} className={styles.backdrops} onKeyDown={moveInGroup}>
        <Tile selected={rotating} label={t.settings.backdropModes.rotate} className={styles.rotate} onClick={() => update({ backdropMode: 'rotate' })}>
          <Icon name="shuffle" size={24} />
          {t.settings.backdropModes.rotate}
        </Tile>
        {BACKDROPS.map((item) => (
          <Tile key={item.id} selected={!rotating && item.id === photo.id} label={t.backdrops[item.id]} onClick={() => update({ backdropMode: 'fixed', backdropPhoto: item.id })}>
            <img src={item.thumb} alt="" width={320} height={240} loading="lazy" />
            {rotating && item.id === todays.id ? <span className={styles.todays}>{t.settings.backdropToday}</span> : null}
          </Tile>
        ))}
      </div>
      <Text as="p" variant="caption" color="muted">
        {rotating ? t.settings.backdropRotating(t.backdrops[todays.id]) : t.settings.backdropFixed(t.backdrops[photo.id])}
      </Text>
    </>
  );
}

function Tile({ selected, label, onClick, className, children }: { selected: boolean; label: string; onClick: () => void; className?: string; children: ReactNode }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      aria-label={label}
      title={label}
      tabIndex={selected ? 0 : -1}
      className={cx(styles.backdrop, className)}
      onClick={() => {
        if (!selected) haptics.tap();
        onClick();
      }}>
      {children}
      {selected ? (
        <span className={styles.check}>
          <Icon name="checkmark" size={13} />
        </span>
      ) : null}
    </button>
  );
}
