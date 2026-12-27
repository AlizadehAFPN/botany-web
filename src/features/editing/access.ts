/**
 * Whether this browser may edit content: its sync code must be one the admin panel allowed to.
 * The answer is kept here (so the edit button is there at once, even offline) and asked
 * of the server again now and then while a review is open.
 */
import { useEffect } from 'react';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { useSyncStore } from '@/features/sync/store';

import { EditError, fetchEditorAccess } from './api';

/** How long an answer is trusted before it is asked again. */
const RECHECK_MS = 10 * 60_000;

interface AccessStore {
  /** Which account the answer is for (its fingerprint, as in the sync store). */
  account: string | null;
  editor: boolean;
  checkedAt: number;
  set: (account: string, editor: boolean, checkedAt: number) => void;
}

const useAccessStore = create<AccessStore>()(
  persist(
    (set) => ({
      account: null,
      editor: false,
      checkedAt: 0,
      set: (account, editor, checkedAt) => set({ account, editor, checkedAt }),
    }),
    {
      name: 'botany.editing',
      version: 1,
      partialize: ({ account, editor, checkedAt }) => ({ account, editor, checkedAt }),
    },
  ),
);

let checking: string | null = null;

/** Asks the server again unless it was asked recently; an offline browser keeps the last answer. */
export async function refreshEditorAccess(account: string, force = false): Promise<void> {
  const known = useAccessStore.getState();
  if (checking === account || (!force && known.account === account && Date.now() - known.checkedAt < RECHECK_MS)) return;
  checking = account;
  try {
    const editor = await fetchEditorAccess();
    if (useSyncStore.getState().account === account) useAccessStore.getState().set(account, editor, Date.now());
  } catch (e) {
    if (e instanceof EditError && e.kind === 'invalid_code') useAccessStore.getState().set(account, false, Date.now());
  } finally {
    checking = null;
  }
}

/** The server said this code may not edit (it was turned off in the panel meanwhile). */
export function revokeEditorAccess(account: string): void {
  useAccessStore.getState().set(account, false, Date.now());
}

/** Whether the edit buttons show: the browser is connected with a code that may edit. Checks again now and then. */
export function useCanEdit(): boolean {
  const account = useSyncStore((s) => s.account);
  const allowed = useAccessStore((s) => account !== null && s.account === account && s.editor);
  useEffect(() => {
    if (account) void refreshEditorAccess(account);
  }, [account]);
  return allowed;
}
