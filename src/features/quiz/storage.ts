/** Persistence for exams (stores exam_attempt, exam_body and exam_answer). */
import { parseJson, write, type Db, type ExamAnswerRow, type ExamAttemptRow } from '@/db/database';

import { grade, scoreAnswers } from './grading';
import { coursesOfChapters, examUse, kindOfItems } from './kinds';
import type { LastAnswer } from './standing';
import type { AnswerRecord, Attempt, AttemptSummary, ExamConfig, Outcome, QuizItem, QuizResponse } from './types';
import type { AnswerHistory } from './weakness';

/** The answers of one exam: keys are [attempt, position], and an array sorts after every number. */
export const answersOf = (attemptId: string) => IDBKeyRange.bound([attemptId], [attemptId, []]);

/** What an exam's settings and questions say about it. */
type Facts = Pick<AttemptSummary, 'courseIds' | 'kind' | 'use'>;

function factsOf(config: Partial<ExamConfig>, items: readonly QuizItem[]): Facts {
  return {
    courseIds: coursesOfChapters(config.chapterIds ?? []),
    kind: kindOfItems(items.map((item) => item.kind)),
    use: examUse({ chapterIds: [], timeLimit: 0, feedback: 'end', ...config }),
  };
}

const NO_FACTS = factsOf({}, []);

/**
 * The facts of the exams read so far. They come from `exam_body`, which holds every question of an
 * exam whole, and neither its settings nor its questions ever change: so each is read only once.
 */
const factsRead = new WeakMap<Db, Map<string, Facts>>();

async function loadFacts(db: Db, ids: readonly string[]): Promise<ReadonlyMap<string, Facts>> {
  const known = factsRead.get(db) ?? new Map<string, Facts>();
  factsRead.set(db, known);
  await Promise.all(
    ids
      .filter((id) => !known.has(id))
      .map(async (id) => {
        const body = await db.get('exam_body', id);
        if (body) known.set(id, factsOf(parseJson<Partial<ExamConfig>>(body.config, {}), parseJson<QuizItem[]>(body.items, [])));
      }),
  );
  return known;
}

function toSummary(row: ExamAttemptRow, answered: number, facts: Facts): AttemptSummary {
  return {
    id: row.id,
    title: row.title,
    startedAt: row.started_at,
    finishedAt: row.finished_at,
    score: row.score,
    correctCount: row.correct_count,
    total: row.total,
    answeredCount: answered,
    mock: row.mock,
    ...facts,
  };
}

export async function createAttempt(
  db: Db,
  attempt: { id: string; title: string; config: ExamConfig; items: QuizItem[]; startedAt: number },
): Promise<void> {
  await write(db, async (tx) => {
    await tx.objectStore('exam_attempt').add({
      id: attempt.id,
      title: attempt.title,
      started_at: attempt.startedAt,
      finished_at: null,
      score: null,
      correct_count: null,
      total: attempt.items.length,
      mock: attempt.config.mock ?? null,
      synced: 0,
    });
    await tx.objectStore('exam_body').add({
      id: attempt.id,
      config: JSON.stringify(attempt.config),
      items: JSON.stringify(attempt.items),
    });
  });
}

export async function loadAttempt(db: Db, id: string): Promise<Attempt | null> {
  const [row, body, rows] = await Promise.all([db.get('exam_attempt', id), db.get('exam_body', id), db.getAll('exam_answer', answersOf(id))]);
  if (!row || !body) return null;
  const answers = new Map<number, AnswerRecord>(
    rows.map((a) => [
      a.position,
      { response: parseJson<QuizResponse | null>(a.response, null), outcome: a.outcome, answeredAt: a.answered_at },
    ]),
  );
  const config = parseJson<ExamConfig>(body.config, {} as ExamConfig);
  const items = parseJson<QuizItem[]>(body.items, []);
  return { ...toSummary(row, rows.filter((a) => a.outcome !== 'skipped').length, factsOf(config, items)), config, items, answers };
}

/** Every exam, newest first: each course lists its own, and the averages are taken from them. */
export async function listAttempts(db: Db): Promise<AttemptSummary[]> {
  const [rows, answers] = await Promise.all([db.getAll('exam_attempt'), db.getAll('exam_answer')]);
  const facts = await loadFacts(db, rows.map((row) => row.id));
  const answered = new Map<string, number>();
  for (const a of answers) if (a.outcome !== 'skipped') answered.set(a.attempt_id, (answered.get(a.attempt_id) ?? 0) + 1);
  return rows.sort((a, b) => b.started_at - a.started_at).map((row) => toSummary(row, answered.get(row.id) ?? 0, facts.get(row.id) ?? NO_FACTS));
}

export async function saveAnswer(
  db: Db,
  attemptId: string,
  position: number,
  item: QuizItem,
  response: QuizResponse | null,
  answeredAt: number,
): Promise<Outcome> {
  const outcome = grade(item, response);
  const row: ExamAnswerRow = {
    attempt_id: attemptId,
    position,
    source_id: item.sourceId,
    response: response ? JSON.stringify(response) : null,
    outcome,
    answered_at: answeredAt,
  };
  await write(db, async (tx) => {
    // The exam may have been deleted in another tab meanwhile: an answer never outlives its exam.
    if (await tx.objectStore('exam_attempt').getKey(attemptId)) await tx.objectStore('exam_answer').put(row);
  });
  return outcome;
}

/** Grades the attempt from its stored answers and marks it finished. */
export async function finishAttempt(db: Db, id: string, finishedAt: number): Promise<void> {
  const attempt = await loadAttempt(db, id);
  if (!attempt || attempt.finishedAt) return;
  const result = scoreAnswers(attempt.items, (i) => attempt.answers.get(i)?.response);
  await write(db, async (tx) => {
    const store = tx.objectStore('exam_attempt');
    const row = await store.get(id);
    if (!row || row.finished_at !== null) return;
    await store.put({ ...row, finished_at: finishedAt, score: result.ratio, correct_count: result.counts.correct });
  });
}

const MISS: Record<Outcome, number> = { wrong: 1, partial: 0.5, correct: 0, skipped: 0 };

/** Every answered question's past exam answers, by bank question or card id. Skipped answers are left out. */
export async function loadAnswerHistory(db: Db): Promise<Map<string, AnswerHistory>> {
  const history = new Map<string, AnswerHistory>();
  for (const a of await db.getAll('exam_answer')) {
    if (a.outcome === 'skipped') continue;
    const h = history.get(a.source_id) ?? { attempts: 0, misses: 0 };
    history.set(a.source_id, { attempts: h.attempts + 1, misses: h.misses + MISS[a.outcome] });
  }
  return history;
}

/** The latest answer to every question ever answered, in any exam, finished or not. A skipped one counts for nothing. */
export async function loadLastAnswers(db: Db): Promise<Map<string, LastAnswer>> {
  const last = new Map<string, LastAnswer>();
  for (const a of await db.getAll('exam_answer')) {
    if (a.outcome === 'skipped') continue;
    const before = last.get(a.source_id);
    if (!before || a.answered_at > before.answeredAt) last.set(a.source_id, { outcome: a.outcome, answeredAt: a.answered_at });
  }
  return last;
}

/** Deletes an exam here, and (once synced) on the user's other devices. */
export async function deleteAttempt(db: Db, id: string): Promise<void> {
  await write(db, async (tx) => {
    await tx.objectStore('exam_attempt').delete(id);
    await tx.objectStore('exam_body').delete(id);
    await tx.objectStore('exam_answer').delete(answersOf(id));
    await tx.objectStore('exam_deleted').put({ id, synced: 0 });
  });
}
