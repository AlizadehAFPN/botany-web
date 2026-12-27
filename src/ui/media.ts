/** Whether a media query holds, kept current. For what CSS cannot decide by itself (what to render at all). */
import { useCallback, useState, useSyncExternalStore } from 'react';

export function useMedia(query: string): boolean {
  const subscribe = useCallback(
    (listener: () => void) => {
      const media = matchMedia(query);
      media.addEventListener('change', listener);
      return () => media.removeEventListener('change', listener);
    },
    [query],
  );
  return useSyncExternalStore(subscribe, () => matchMedia(query).matches);
}

/** A phone: the tab bar at the bottom instead of the sidebar (the same width as in the style sheets). */
export const usePhone = () => useMedia('(max-width: 759.98px)');
export const useReducedMotion = () => useMedia('(prefers-reduced-motion: reduce)');

/** How wide an element is, kept current: for layouts that count what fits. 0 until it is on the page. */
export function useWidth<T extends HTMLElement>(): [ref: (node: T | null) => void, width: number] {
  const [width, setWidth] = useState(0);
  const ref = useCallback((node: T | null) => {
    if (!node) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
    observer.observe(node);
    setWidth(Math.round(node.clientWidth));
    return () => observer.disconnect();
  }, []);
  return [ref, width];
}
