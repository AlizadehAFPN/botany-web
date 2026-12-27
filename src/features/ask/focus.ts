/**
 * What is open when a question is asked. A page that shows something to ask about says so
 * (`useAskFocus`); the ask panel, which is beside every page, asks with it, so the answer looks at
 * that page first and at the rest of the notes after.
 */
import { useEffect } from 'react';
import { create } from 'zustand';

export type AskFocus =
  | { kind: 'chapter'; chapterId: string }
  /** A flashcard on screen (a review), in its chapter. */
  | { kind: 'card'; cardId: string }
  | { kind: 'course'; courseId: string };

interface AskPanelStore {
  /** Whether the panel is open beside the page. It stays open from page to page, and follows them. */
  open: boolean;
  focus: AskFocus | null;
  owner: object | null;
}

const usePanelStore = create<AskPanelStore>()(() => ({ open: false, focus: null, owner: null }));

export const useAskOpen = () => usePanelStore((s) => s.open);
export const useCurrentFocus = () => usePanelStore((s) => s.focus);
export const openAsk = () => usePanelStore.setState({ open: true });
export const closeAsk = () => usePanelStore.setState({ open: false });
export const toggleAsk = () => usePanelStore.setState((s) => ({ open: !s.open }));

/**
 * Tells the ask panel what this page shows, while the page is open. A page that shows nothing in
 * particular says nothing, and questions from it are about everything.
 */
export function useAskFocus(focus: AskFocus | null) {
  const key = JSON.stringify(focus);
  useEffect(() => {
    // Only the page that set the focus takes it back: the next page may have set its own first.
    const owner = {};
    usePanelStore.setState({ focus: key === 'null' ? null : (JSON.parse(key) as AskFocus), owner });
    return () => {
      if (usePanelStore.getState().owner === owner) usePanelStore.setState({ focus: null, owner: null });
    };
  }, [key]);
}
