/** Saving an edited question: the server publishes it, then this browser shows it at once. */
import { useMutation, useQueryClient } from '@tanstack/react-query';

import type { Flashcard } from '@/catalog/types';
import { useDb } from '@/db/database';
import { queryKeys } from '@/db/queries';
import { announce } from '@/db/tabs';
import { refreshCatalog } from '@/features/content/load';
import { runSync } from '@/features/sync/runner';
import { useSyncStore } from '@/features/sync/store';

import { questionMarkdown } from '../../../packages/content-core/src/question';
import { revokeEditorAccess } from './access';
import { EditError, sendQuestion } from './api';
import { installQuestionEdit } from './install';

export function useSaveQuestion() {
  const db = useDb();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ card, text }: { card: Flashcard; text: string }) => {
      const account = useSyncStore.getState().account;
      if (!account) throw new EditError('invalid_code');
      const previous = questionMarkdown(card.front);
      if (previous === null) throw new EditError('not_editable');
      let edit;
      try {
        edit = await sendQuestion(card.id, { text, previous });
      } catch (e) {
        if (e instanceof EditError && e.kind === 'not_editor') revokeEditorAccess(account);
        // The question changed on the server: a sync brings the new one, to edit that instead.
        if (e instanceof EditError && e.kind === 'card_changed') void runSync(db, queryClient);
        throw e;
      }
      if (await installQuestionEdit(db, card.courseId, edit)) {
        // As after a sync: screens read the new catalog themselves, queries built from it start over.
        announce('courses');
        await queryClient.invalidateQueries((await refreshCatalog(db)) ? undefined : { queryKey: queryKeys.courses });
      } else {
        // This browser had another version of the course: a sync downloads the one with the edit.
        void runSync(db, queryClient);
      }
      return edit;
    },
  });
}
