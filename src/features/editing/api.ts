/**
 * The server calls for editing content from the app (server/sync/src/editor.ts): whether this
 * sync code may edit, and saving a flashcard's question.
 */
import type { RichText } from '@/catalog/types';
import { API_URL } from '@/features/sync/config';

import type { QuestionTextError } from '../../../packages/content-core/src/question';

/**
 * Why a save failed. `card_changed`: the question on the server is not the one this browser
 * showed (a sync brings the new one); `not_editable`: the app cannot write this card back
 * exactly; `bad_text`: the server refused the text (see `reason`).
 */
export type EditErrorKind = 'offline' | 'invalid_code' | 'not_editor' | 'card_changed' | 'not_editable' | 'not_found' | 'bad_text' | 'server';

export class EditError extends Error {
  readonly kind: EditErrorKind;
  readonly reason: QuestionTextError | undefined;

  constructor(kind: EditErrorKind, reason?: QuestionTextError) {
    super(`Editing failed: ${kind}`);
    this.name = 'EditError';
    this.kind = kind;
    this.reason = reason;
  }
}

/** A published course version, as the server names it. */
export interface VersionRef {
  version: number;
  contentHash: string;
}

/** What the server did with an edited question. */
export interface QuestionEdit {
  card: { id: string; front: RichText };
  /** The version the edit was made on. */
  base: VersionRef;
  /** The version published with the edit; null when the text says what the card already said. */
  version: (VersionRef & { publishedAt: number }) | null;
}

const TIMEOUT_MS = 20_000;
/** Publishing rewrites the course file on the server, which takes longer than a plain call. */
const SAVE_TIMEOUT_MS = 45_000;

async function call(path: string, init: { method: 'GET' | 'POST'; body?: unknown; timeout: number }): Promise<unknown> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method: init.method,
      headers: {
        Accept: 'application/json',
        ...(init.body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      signal: AbortSignal.timeout(init.timeout),
    });
  } catch {
    throw new EditError('offline');
  }
  let data: { error?: string; detail?: { reason?: QuestionTextError } } & Record<string, unknown>;
  try {
    data = await response.json();
  } catch {
    throw new EditError('server');
  }
  if (response.ok) return data;
  switch (data.error) {
    case 'invalid_code':
    case 'account_disabled':
      throw new EditError('invalid_code');
    case 'not_editor':
      throw new EditError('not_editor');
    case 'card_changed':
      throw new EditError('card_changed');
    case 'not_editable':
      throw new EditError('not_editable');
    case 'card_not_found':
    case 'card_not_published':
      throw new EditError('not_found');
    case 'bad_text':
      throw new EditError('bad_text', data.detail?.reason);
    default:
      throw new EditError(response.status === 401 ? 'invalid_code' : 'server');
  }
}

/** Whether this sync code may edit content from the app. */
export async function fetchEditorAccess(): Promise<boolean> {
  const data = (await call('/v1/account', { method: 'GET', timeout: TIMEOUT_MS })) as { editor?: unknown };
  return data.editor === true;
}

/**
 * Saves a card's question: `text` is the new question as Markdown without its pictures,
 * `previous` the text the page showed (`questionMarkdown` of its copy).
 */
export async function sendQuestion(cardId: string, edit: { text: string; previous: string }): Promise<QuestionEdit> {
  return (await call(`/v1/cards/${encodeURIComponent(cardId)}/question`, { method: 'POST', body: edit, timeout: SAVE_TIMEOUT_MS })) as QuestionEdit;
}
