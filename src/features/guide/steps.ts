/**
 * The first steps in the app, for someone who has just opened it: add a course, read, review,
 * try an exam. Pure; whether each is done is read from the progress, never stored.
 */
export type GuideStep = 'course' | 'read' | 'review' | 'exam';

export interface GuideInput {
  courses: number;
  /** Whether the courses here have cards, and questions; without them there is no such step. */
  hasCards: boolean;
  hasQuestions: boolean;
  chaptersRead: number;
  cardsReviewed: number;
  examsFinished: number;
}

export interface GuideState {
  steps: { step: GuideStep; done: boolean }[];
  /** The one to do next; null once all are done. */
  next: GuideStep | null;
  done: number;
}

export function guideState(input: GuideInput): GuideState {
  // Before there is a course, all four are shown: together they say what the app is.
  const none = input.courses === 0;
  const steps: GuideState['steps'] = [
    { step: 'course', done: !none },
    { step: 'read', done: input.chaptersRead > 0 },
    ...(none || input.hasCards ? [{ step: 'review' as const, done: input.cardsReviewed > 0 }] : []),
    ...(none || input.hasQuestions ? [{ step: 'exam' as const, done: input.examsFinished > 0 }] : []),
  ];
  return {
    steps,
    // Without a course the others have nothing to work on, whatever an earlier one left behind.
    next: none ? 'course' : (steps.find((s) => !s.done)?.step ?? null),
    done: steps.filter((s) => s.done).length,
  };
}
