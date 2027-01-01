import { useEffect, useRef } from 'react';

/** Keeps the entry one is at (`aria-current`) in sight in a long list that scrolls in a box of its own, without moving the page. */
export function useCurrentInView<T extends HTMLElement>(current: number | string) {
  const ref = useRef<T>(null);
  useEffect(() => {
    const box = ref.current;
    const entry = box?.querySelector<HTMLElement>('[aria-current]');
    if (!box || !entry) return;
    const { top, bottom } = entry.getBoundingClientRect();
    const frame = box.getBoundingClientRect();
    if (top < frame.top || bottom > frame.bottom) box.scrollTo({ top: box.scrollTop + (top + bottom) / 2 - (frame.top + frame.bottom) / 2 });
  }, [current]);
  return ref;
}
