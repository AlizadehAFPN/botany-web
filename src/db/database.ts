/**
 * The database in the browser (IndexedDB): the user's progress (reviews, reading, exams),
 * which courses they study, and the course versions sync has downloaded. It holds the same
 * rows as the phone app's database, so both sides of a sync read and write the same shapes.
 *
 * To change the schema: raise DATABASE_VERSION and add a step to `upgrade`. Never edit a step
 * that has shipped; browsers have already run it.
 */
import { openDB, type DBSchema, type IDBPDatabase, type IDBPTransaction } from 'idb';
import { createContext, useContext } from 'react';

import type { CourseSnapshot, ListedCourse } from '@/catalog/snapshot';

export const DATABASE_NAME = 'botany';
const DATABASE_VERSION = 1;

/** Spaced-repetition state of a card reviewed at least once. */
export interface CardStateRow {
  card_id: string;
  due: number;
  /** Which algorithm wrote `data`, e.g. 'fsrs'. */
  scheduler: string;
  /** JSON, the algorithm's own state. */
  data: string;
  reps: number;
  lapses: number;
  last_review: number | null;
  /** What the server last confirmed; a row whose last_review differs has a change to send. */
  synced_last_review: number | null;
}

/** One flashcard answer. */
export interface ReviewLogRow {
  uid: string;
  card_id: string;
  /** 1 again, 2 hard, 3 good, 4 easy. */
  rating: number;
  was_new: number;
  reviewed_at: number;
  duration_ms: number | null;
  /** 1 once the server has it. A number, because booleans cannot be indexed. */
  synced: 0 | 1;
}

export interface ChapterProgressRow {
  chapter_id: string;
  opened_at: number | null;
  completed_at: number | null;
  /** When "read" was last marked or unmarked, so the latest change wins between devices. */
  completed_updated_at: number | null;
  synced_opened_at: number | null;
  synced_completed_updated_at: number | null;
}

/** An exam without its questions, which are in `exam_body`: lists read only this. */
export interface ExamAttemptRow {
  id: string;
  title: string;
  started_at: number;
  finished_at: number | null;
  /** 0..1 */
  score: number | null;
  correct_count: number | null;
  total: number;
  /** ExamConfig.mock, copied out of the config. */
  mock: string | null;
  synced: 0 | 1;
}

/** An exam's settings and its frozen questions, as JSON. */
export interface ExamBodyRow {
  id: string;
  config: string;
  items: string;
}

export interface ExamAnswerRow {
  attempt_id: string;
  position: number;
  source_id: string;
  response: string | null;
  outcome: 'correct' | 'partial' | 'wrong' | 'skipped';
  answered_at: number;
}

export interface EnrollmentRow {
  course_id: string;
  enrolled: 0 | 1;
  changed_at: number;
  /** 1: the server has not heard of the latest change yet. */
  pending: 0 | 1;
}

export interface BotanySchema extends DBSchema {
  card_state: { key: string; value: CardStateRow };
  review_log: { key: string; value: ReviewLogRow; indexes: { reviewed_at: number; synced: number } };
  chapter_progress: { key: string; value: ChapterProgressRow };
  exam_attempt: { key: string; value: ExamAttemptRow };
  exam_body: { key: string; value: ExamBodyRow };
  exam_answer: { key: [string, number]; value: ExamAnswerRow };
  exam_deleted: { key: string; value: { id: string; synced: 0 | 1 } };
  sync_state: { key: string; value: { key: string; value: string } };
  enrollment: { key: string; value: EnrollmentRow };
  /** A downloaded course version, whole; `course_version` names it without reading it. */
  course_content: { key: string; value: { course_id: string; snapshot: CourseSnapshot } };
  course_version: { key: string; value: { course_id: string; version: number; content_hash: string } };
  /** The server's list of courses as of the last sync. */
  course_listing: { key: string; value: { course_id: string; position: number; entry: ListedCourse } };
}

export type StoreName =
  | 'card_state'
  | 'review_log'
  | 'chapter_progress'
  | 'exam_attempt'
  | 'exam_body'
  | 'exam_answer'
  | 'exam_deleted'
  | 'sync_state'
  | 'enrollment'
  | 'course_content'
  | 'course_version'
  | 'course_listing';

const STORES: StoreName[] = [
  'card_state',
  'review_log',
  'chapter_progress',
  'exam_attempt',
  'exam_body',
  'exam_answer',
  'exam_deleted',
  'sync_state',
  'enrollment',
  'course_content',
  'course_version',
  'course_listing',
];

/** Stores holding user progress, cleared by "reset progress" together with the sync bookkeeping. */
const PROGRESS_STORES: StoreName[] = [
  'card_state',
  'review_log',
  'chapter_progress',
  'exam_attempt',
  'exam_body',
  'exam_answer',
  'exam_deleted',
  'sync_state',
];

export type Db = IDBPDatabase<BotanySchema>;
/** A write in progress, over every store: everything written with it is saved together, or not at all. */
export type WriteTx = IDBPTransaction<BotanySchema, StoreName[], 'readwrite'>;

export function openDatabase(name: string = DATABASE_NAME): Promise<Db> {
  return openDB<BotanySchema>(name, DATABASE_VERSION, {
    upgrade(db, from) {
      if (from < 1) {
        db.createObjectStore('card_state', { keyPath: 'card_id' });
        const log = db.createObjectStore('review_log', { keyPath: 'uid' });
        log.createIndex('reviewed_at', 'reviewed_at');
        log.createIndex('synced', 'synced');
        db.createObjectStore('chapter_progress', { keyPath: 'chapter_id' });
        db.createObjectStore('exam_attempt', { keyPath: 'id' });
        db.createObjectStore('exam_body', { keyPath: 'id' });
        db.createObjectStore('exam_answer', { keyPath: ['attempt_id', 'position'] });
        db.createObjectStore('exam_deleted', { keyPath: 'id' });
        db.createObjectStore('sync_state', { keyPath: 'key' });
        db.createObjectStore('enrollment', { keyPath: 'course_id' });
        db.createObjectStore('course_content', { keyPath: 'course_id' });
        db.createObjectStore('course_version', { keyPath: 'course_id' });
        db.createObjectStore('course_listing', { keyPath: 'course_id' });
      }
    },
    // Another tab runs a newer version of the site: let it upgrade, and load that version here too.
    blocking(_current, _blocked, event) {
      (event.target as IDBDatabase).close();
      if (typeof location !== 'undefined') location.reload();
    },
  });
}

/**
 * Runs `task` as one write: all of it is saved, or (when it throws) none of it. Writes queue up
 * behind each other, in this tab and in others. Inside `task`, await only database requests: the
 * browser ends a transaction that is left waiting for anything else.
 */
export async function write<T>(db: Db, task: (tx: WriteTx) => Promise<T>): Promise<T> {
  const tx = db.transaction(STORES, 'readwrite');
  // Observed here so a transaction that fails is reported once, by the throw below.
  const saved = tx.done.then(
    () => null,
    (error: unknown) => ({ error }),
  );
  let result: T;
  try {
    result = await task(tx);
  } catch (e) {
    try {
      tx.abort();
    } catch {
      // Already ended by the error itself.
    }
    await saved;
    throw e;
  }
  const failed = await saved;
  if (failed) throw failed.error;
  return result;
}

/** Deletes this browser's progress, and its sync bookkeeping with it. Courses stay. */
export async function resetProgress(db: Db): Promise<void> {
  await write(db, async (tx) => {
    for (const store of PROGRESS_STORES) await tx.objectStore(store).clear();
  });
}

/** Parses a JSON value, returning `fallback` for null or malformed text. */
export function parseJson<T>(value: string | null | undefined, fallback: T): T {
  if (value == null) return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

/** A random id, unique across devices: 32 hex digits, as the phone app makes them. */
export function randomUid(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
}

const DbContext = createContext<Db | null>(null);
export const DbProvider = DbContext.Provider;

export function useDb(): Db {
  const db = useContext(DbContext);
  if (!db) throw new Error('useDb outside DbProvider');
  return db;
}
