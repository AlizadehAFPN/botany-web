import { useSearchParams } from 'react-router';

import { decodeScope, encodeScope, scopeTitle } from '@/catalog/scope';
import { useCatalog } from '@/catalog/store';
import { useNow } from '@/db/queries';
import { ReviewSession } from '@/features/flashcards/components/ReviewSession';
import { useCardStates, useNewCardRules } from '@/features/flashcards/hooks';
import type { SessionMode } from '@/features/flashcards/queue';
import { t } from '@/i18n/fa';
import { Loading } from '@/ui';

/** A review session: `scope` (see catalog/scope.ts) and `mode` ('due' or 'all') are in the address. */
export function ReviewPage() {
  const catalog = useCatalog();
  const [params] = useSearchParams();
  const scope = decodeScope(catalog, params.get('scope') ?? undefined);
  const mode: SessionMode = params.get('mode') === 'all' ? 'all' : 'due';
  const now = useNow();
  const states = useCardStates();
  const rules = useNewCardRules(now);
  if (!states.data || !rules) return <Loading />;
  return (
    // Keyed so switching mode or scope starts a fresh session with the latest card states.
    <ReviewSession
      key={`${mode} ${encodeScope(scope)}`}
      title={scopeTitle(catalog, scope, mode === 'all' ? t.review.cram : t.review.title)}
      scope={scope}
      mode={mode}
      initialStates={states.data}
      newLimit={rules.newLimit}
      allowNew={rules.allowNew}
    />
  );
}
