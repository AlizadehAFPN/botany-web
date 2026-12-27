/**
 * What covers the page (a picture, the ask panel on a phone, a drawer) and closes with the
 * browser's back button, as anything opened over a page is expected to.
 */
import { useEffect, useRef } from 'react';
import { useBlocker } from 'react-router';
import { create } from 'zustand';

type Close = () => void;
const useOverlays = create<{ open: Close[] }>(() => ({ open: [] }));

/** While `active`, going back calls `close` instead of leaving the page. */
export function useBackCloses(close: Close, active = true) {
  const latest = useRef(close);
  useEffect(() => {
    latest.current = close;
  });
  useEffect(() => {
    if (!active) return;
    const mine = () => latest.current();
    useOverlays.setState((s) => ({ open: [...s.open, mine] }));
    return () => useOverlays.setState((s) => ({ open: s.open.filter((one) => one !== mine) }));
  }, [active]);
}

/** Once, at the root. */
export function useBackButton() {
  const blocker = useBlocker(({ historyAction }) => historyAction === 'POP' && useOverlays.getState().open.length > 0);
  useEffect(() => {
    if (blocker.state !== 'blocked') return;
    blocker.reset();
    useOverlays.getState().open.at(-1)?.();
  }, [blocker]);
}
