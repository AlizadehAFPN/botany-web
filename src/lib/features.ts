/**
 * Switches for parts of the app that are built but not shown right now.
 * Turning one off only hides its entry points: code, routes and saved data stay,
 * so setting it back to true brings the feature back as it was.
 */
export const features: { exams: boolean; choiceQuestions: boolean; choiceCourses: readonly string[]; launchIntro: boolean } = {
  /** Exams, synced between phones with the rest of the progress. */
  exams: true,
  /**
   * Multiple-choice and true/false questions in exams. Off: exams ask only written questions
   * (the course's exam is written), and flashcards become written questions you grade yourself.
   */
  choiceQuestions: false,
  /** Courses whose real exam is multiple choice: they ask those questions while `choiceQuestions` is off. */
  choiceCourses: ['persian'],
  /** Animated logo when the app starts (src/features/intro). Off: the native splash just hides. */
  launchIntro: true,
};

/** Whether exams on this course may ask multiple-choice and true/false questions. */
export function asksChoice(courseId: string | undefined): boolean {
  return features.choiceQuestions || (courseId !== undefined && features.choiceCourses.includes(courseId));
}
