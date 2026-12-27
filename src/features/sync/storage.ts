/**
 * The progress database as sync sees it.
 *
 * Each synced row remembers what the server last confirmed (`synced_last_review`,
 * `synced_opened_at`, `synced_completed_updated_at`, `review_log.synced`). A row whose
 * value differs has a change to send. The app's own writes never touch these fields.
 *
 * Finished exams are sent whole, once (`exam_attempt.synced`); exams deleted here are listed
 * in exam_deleted until the server has heard of it.
 *
 * Merge rules (the same on the server and in the phone app): a card takes its most recent
 * review; reviews are all kept; a chapter takes its latest opening and its latest read/unread
 * change; a finished exam never changes, and a deleted one stays deleted.
 */
import { parseJson, write, type Db, type WriteTx } from '@/db/database';
import { answersOf } from '@/features/quiz/storage';
import type { ExamConfig } from '@/features/quiz/types';

import type { Changes, Confirmed, PulledExam, SyncCard, SyncChapter, SyncExam, SyncExamAnswer, SyncLog } from './types';

/** The server takes at most 100 exams and a 2 MB body per push; exams can be large, so fewer go. */
const EXAMS_PER_PUSH = 50;
const EXAM_BYTES_PER_PUSH = 1_000_000;

const later = (a: number | null, b: number | null) => (a ?? -1) > (b ?? -1);

/** Up to `limit` rows with changes the server has not confirmed, cards and chapters first. */
export async function collectLocalChanges(db: Db, limit: number): Promise<Changes> {
  const cards = (await db.getAll('card_state'))
    .filter((c) => c.last_review !== null && c.last_review !== c.synced_last_review)
    .sort((a, b) => a.last_review! - b.last_review!)
    .slice(0, limit)
    .map(
      (c): SyncCard => ({
        card_id: c.card_id,
        due: c.due,
        scheduler: c.scheduler,
        data: c.data,
        reps: c.reps,
        lapses: c.lapses,
        last_review: c.last_review!,
      }),
    );
  let room = limit - cards.length;

  const chapters = (await db.getAll('chapter_progress'))
    .filter((c) => c.opened_at !== c.synced_opened_at || c.completed_updated_at !== c.synced_completed_updated_at)
    .slice(0, room)
    .map(
      (c): SyncChapter => ({
        chapter_id: c.chapter_id,
        opened_at: c.opened_at,
        completed_at: c.completed_at,
        completed_updated_at: c.completed_updated_at,
      }),
    );
  room -= chapters.length;

  // `getAll` reads a count of 0 as "no limit", so a full push asks for nothing instead.
  const logs = (room > 0 ? await db.getAllFromIndex('review_log', 'synced', 0, room) : []).map(
    (l): SyncLog => ({
      uid: l.uid,
      card_id: l.card_id,
      rating: l.rating,
      was_new: l.was_new,
      reviewed_at: l.reviewed_at,
      duration_ms: l.duration_ms,
    }),
  );
  room -= logs.length;

  const deletes = (await db.getAll('exam_deleted'))
    .filter((d) => d.synced === 0)
    .slice(0, room)
    .map((d) => d.id);
  room -= deletes.length;

  const exams = await collectExams(db, Math.min(EXAMS_PER_PUSH, room));
  return { cards, logs, chapters, exams, exam_deletes: deletes };
}

/** Finished exams the server does not have yet, oldest first, about EXAM_BYTES_PER_PUSH of them (at least one). */
async function collectExams(db: Db, limit: number): Promise<SyncExam[]> {
  if (limit <= 0) return [];
  const waiting = (await db.getAll('exam_attempt'))
    .filter((a) => a.finished_at !== null && a.synced === 0)
    .sort((a, b) => a.finished_at! - b.finished_at!)
    .slice(0, limit);
  const exams: SyncExam[] = [];
  let bytes = 0;
  for (const a of waiting) {
    const [body, rows] = await Promise.all([db.get('exam_body', a.id), db.getAll('exam_answer', answersOf(a.id))]);
    if (!body) continue;
    const answers = JSON.stringify(
      rows.map(
        (r): SyncExamAnswer => ({
          position: r.position,
          source_id: r.source_id,
          response: r.response,
          outcome: r.outcome,
          answered_at: r.answered_at,
        }),
      ),
    );
    const size = body.config.length + body.items.length + answers.length;
    if (exams.length > 0 && bytes + size > EXAM_BYTES_PER_PUSH) break;
    bytes += size;
    exams.push({
      id: a.id,
      title: a.title,
      config: body.config,
      items: body.items,
      answers,
      started_at: a.started_at,
      finished_at: a.finished_at!,
      score: a.score,
      correct_count: a.correct_count,
      total: a.total,
    });
  }
  return exams;
}

/** Whether anything here still has to be sent. */
export async function hasLocalChanges(db: Db): Promise<boolean> {
  const c = await collectLocalChanges(db, 1);
  return c.cards.length + c.logs.length + c.chapters.length + c.exams.length + c.exam_deletes.length > 0;
}

/** Records that the server now has these exams, and these deletions. */
export async function markExamsSynced(tx: WriteTx, changes: Pick<Changes, 'exams' | 'exam_deletes'>): Promise<void> {
  const attempts = tx.objectStore('exam_attempt');
  for (const { id } of changes.exams) {
    const row = await attempts.get(id);
    if (row) await attempts.put({ ...row, synced: 1 });
  }
  const deleted = tx.objectStore('exam_deleted');
  for (const id of changes.exam_deletes) if (await deleted.getKey(id)) await deleted.put({ id, synced: 1 });
}

export async function markLogsSynced(tx: WriteTx, uids: readonly string[]): Promise<void> {
  const store = tx.objectStore('review_log');
  for (const uid of uids) {
    const row = await store.get(uid);
    if (row) await store.put({ ...row, synced: 1 });
  }
}

/** Merges rows the server sent and records them as confirmed. */
export async function applyRemote(tx: WriteTx, changes: Confirmed & { logs?: SyncLog[]; exams?: PulledExam[] }): Promise<void> {
  for (const c of changes.cards) await applyCard(tx, c);
  for (const l of changes.logs ?? []) await tx.objectStore('review_log').put({ ...logRow(l), synced: 1 });
  for (const ch of changes.chapters) await applyChapter(tx, ch);
  for (const e of changes.exams ?? []) await applyExam(tx, e);
}

const logRow = ({ uid, card_id, rating, was_new, reviewed_at, duration_ms }: SyncLog): SyncLog => ({
  uid,
  card_id,
  rating,
  was_new,
  reviewed_at,
  duration_ms,
});

async function applyCard(tx: WriteTx, c: SyncCard): Promise<void> {
  const store = tx.objectStore('card_state');
  const mine = await store.get(c.card_id);
  const theirs = {
    card_id: c.card_id,
    due: c.due,
    scheduler: c.scheduler,
    data: c.data,
    reps: c.reps,
    lapses: c.lapses,
    last_review: c.last_review,
  };
  // Whichever side won, the server now has this review. If this browser's is newer, it still differs and is sent next.
  await store.put({ ...(!mine || later(c.last_review, mine.last_review) ? theirs : mine), synced_last_review: c.last_review });
}

async function applyChapter(tx: WriteTx, ch: SyncChapter): Promise<void> {
  const store = tx.objectStore('chapter_progress');
  const mine = await store.get(ch.chapter_id);
  const opened = !mine || later(ch.opened_at, mine.opened_at);
  const completed = !mine || later(ch.completed_updated_at, mine.completed_updated_at);
  await store.put({
    chapter_id: ch.chapter_id,
    opened_at: opened ? ch.opened_at : mine.opened_at,
    completed_at: completed ? ch.completed_at : mine.completed_at,
    completed_updated_at: completed ? ch.completed_updated_at : mine.completed_updated_at,
    synced_opened_at: ch.opened_at,
    synced_completed_updated_at: ch.completed_updated_at,
  });
}

async function applyExam(tx: WriteTx, e: PulledExam): Promise<void> {
  const attempts = tx.objectStore('exam_attempt');
  const answers = tx.objectStore('exam_answer');
  const deleted = tx.objectStore('exam_deleted');
  if (e.deleted) {
    await attempts.delete(e.id);
    await tx.objectStore('exam_body').delete(e.id);
    await answers.delete(answersOf(e.id));
    // Deleted here too and not sent yet: the server already knows.
    if (await deleted.getKey(e.id)) await deleted.put({ id: e.id, synced: 1 });
    return;
  }
  // Deleted here, and the deletion is on its way to the server.
  if (await deleted.getKey(e.id)) return;
  const mine = await attempts.get(e.id);
  if (mine) {
    // This browser's own exam, back from the server.
    await attempts.put({ ...mine, synced: 1 });
    return;
  }
  await attempts.put({
    id: e.id,
    title: e.title,
    started_at: e.started_at,
    finished_at: e.finished_at,
    score: e.score,
    correct_count: e.correct_count,
    total: e.total,
    mock: parseJson<Partial<ExamConfig>>(e.config, {}).mock ?? null,
    synced: 1,
  });
  await tx.objectStore('exam_body').put({ id: e.id, config: e.config, items: e.items });
  for (const a of parseJson<SyncExamAnswer[]>(e.answers, [])) {
    await answers.put({
      attempt_id: e.id,
      position: a.position,
      source_id: a.source_id,
      response: a.response,
      outcome: a.outcome,
      answered_at: a.answered_at,
    });
  }
}

const CURSOR = 'pull_cursor';

export async function getPullCursor(db: Db): Promise<number> {
  const cursor = Number((await db.get('sync_state', CURSOR))?.value ?? 0);
  return Number.isSafeInteger(cursor) && cursor > 0 ? cursor : 0;
}

export async function setPullCursor(tx: WriteTx, cursor: number): Promise<void> {
  await tx.objectStore('sync_state').put({ key: CURSOR, value: String(cursor) });
}

/**
 * Forgets what any server confirmed, so the next sync sends all of this browser's progress
 * and downloads everything. Used when connecting to a sync code.
 */
export async function resetSyncMarkers(db: Db): Promise<void> {
  await write(db, async (tx) => {
    for (let c = await tx.objectStore('card_state').openCursor(); c; c = await c.continue()) {
      await c.update({ ...c.value, synced_last_review: null });
    }
    for (let c = await tx.objectStore('review_log').openCursor(); c; c = await c.continue()) {
      await c.update({ ...c.value, synced: 0 });
    }
    for (let c = await tx.objectStore('chapter_progress').openCursor(); c; c = await c.continue()) {
      await c.update({ ...c.value, synced_opened_at: null, synced_completed_updated_at: null });
    }
    for (let c = await tx.objectStore('exam_attempt').openCursor(); c; c = await c.continue()) {
      await c.update({ ...c.value, synced: 0 });
    }
    for (let c = await tx.objectStore('exam_deleted').openCursor(); c; c = await c.continue()) {
      await c.update({ ...c.value, synced: 0 });
    }
    await tx.objectStore('sync_state').clear();
  });
}
