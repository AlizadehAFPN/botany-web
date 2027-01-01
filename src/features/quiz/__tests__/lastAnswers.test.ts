/** The last answer to each question, read from the exams in this browser with the site's real stores. */
import { beforeEach, describe, expect, it } from 'vitest';

import type { OpenQuestion } from '@/catalog/types';
import type { Db } from '@/db/database';
import { openTestDatabase } from '@/test/database';

import { practiceConfig, trialConfig, trialMark } from '../likely';
import { createAttempt, deleteAttempt, finishAttempt, listAttempts, loadAttempt, loadLastAnswers, saveAnswer } from '../storage';
import type { ExamConfig, OpenItem, QuizResponse, SelfGrade } from '../types';

const QUESTIONS = ['q-a', 'q-b', 'q-c'].map(
  (id): OpenQuestion => ({ id, courseId: 'c', chapterId: 'c.1', type: 'open', prompt: [], answer: [], explanation: [], tags: [] }),
);
const ITEMS = QUESTIONS.map(
  (q): OpenItem => ({ kind: 'open', origin: 'bank', sourceId: q.id, chapterId: q.chapterId, prompt: [], answer: [], explanation: [] }),
);
const mark = (selfGrade: SelfGrade): QuizResponse => ({ kind: 'open', selfGrade });

let db: Db;

beforeEach(async () => {
  db = await openTestDatabase();
});

function exam(id: string, startedAt: number, config: ExamConfig = practiceConfig(QUESTIONS)) {
  return createAttempt(db, { id, title: 'سوالات امتحانی', config, items: ITEMS, startedAt });
}

describe('the last answer to each question', () => {
  it('is empty before the first exam', async () => {
    expect((await loadLastAnswers(db)).size).toBe(0);
  });

  it('is the latest one, whichever exam it was given in', async () => {
    await exam('e1', 1000);
    await exam('e2', 2000);
    await saveAnswer(db, 'e1', 0, ITEMS[0], mark('correct'), 1100);
    await saveAnswer(db, 'e2', 0, ITEMS[0], mark('wrong'), 2100);
    await saveAnswer(db, 'e2', 1, ITEMS[1], mark('partial'), 2200);
    // The older exam is picked up again after the newer one.
    await saveAnswer(db, 'e1', 1, ITEMS[1], mark('correct'), 2300);

    const last = await loadLastAnswers(db);
    expect(last.get('q-a')).toEqual({ outcome: 'wrong', answeredAt: 2100 });
    expect(last.get('q-b')).toEqual({ outcome: 'correct', answeredAt: 2300 });
    expect(last.has('q-c')).toBe(false);
  });

  it('passes over a skipped question and keeps the answer before it', async () => {
    await exam('e1', 1000);
    await exam('e2', 2000);
    await saveAnswer(db, 'e1', 2, ITEMS[2], mark('correct'), 1100);
    await saveAnswer(db, 'e2', 2, ITEMS[2], null, 2100);
    expect((await loadLastAnswers(db)).get('q-c')).toEqual({ outcome: 'correct', answeredAt: 1100 });
  });

  it('goes with a deleted exam', async () => {
    await exam('e1', 1000);
    await saveAnswer(db, 'e1', 0, ITEMS[0], mark('correct'), 1100);
    await deleteAttempt(db, 'e1');
    expect((await loadLastAnswers(db)).size).toBe(0);
  });
});

describe('a trial exam of the likely questions', () => {
  it('keeps its questions and its mark, and gets a result like any other exam', async () => {
    await exam('e1', 1000, trialConfig('chemistry', QUESTIONS));
    await saveAnswer(db, 'e1', 0, ITEMS[0], mark('correct'), 1100);
    await finishAttempt(db, 'e1', 1200);

    const attempt = await loadAttempt(db, 'e1');
    expect(attempt?.config.questionIds).toEqual(['q-a', 'q-b', 'q-c']);
    expect(attempt?.correctCount).toBe(1);
    expect((await listAttempts(db))[0].mock).toBe(trialMark('chemistry'));
  });
});
