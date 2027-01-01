import { createBrowserRouter, Navigate, useLocation, useParams } from 'react-router';

import { BookPage } from '@/pages/Book';
import { ChapterPage } from '@/pages/Chapter';
import { ChapterQuestionsPage } from '@/pages/ChapterQuestions';
import { ConnectPage } from '@/pages/Connect';
import { CoursePage } from '@/pages/Course';
import { CourseExamsPage } from '@/pages/CourseExams';
import { CourseProgressPage } from '@/pages/CourseProgress';
import { CoursesPage } from '@/pages/Courses';
import { ExamPage } from '@/pages/Exam';
import { ExamDatesPage } from '@/pages/ExamDates';
import { ExamResultPage } from '@/pages/ExamResult';
import { ExamsPage } from '@/pages/Exams';
import { GuidePage } from '@/pages/Guide';
import { LibraryPage } from '@/pages/Library';
import { NewExamPage } from '@/pages/NewExam';
import { NotFoundPage } from '@/pages/NotFound';
import { PracticePage } from '@/pages/Practice';
import { PracticeGroupPage } from '@/pages/PracticeGroup';
import { ProgressPage } from '@/pages/Progress';
import { QuestionPage } from '@/pages/Question';
import { ReviewPage } from '@/pages/Review';
import { SearchPage } from '@/pages/SearchPage';
import { SettingsPage } from '@/pages/Settings';
import { SyncPage } from '@/pages/Sync';
import { TodayPage } from '@/pages/Today';

import { RouteError } from './ErrorPage';
import { Focused, Root, Shell, Study } from './Root';

/** The addresses of «سوالات امتحانی», as they were: a page kept open or bookmarked leads to what it has become. */
function FormerLikely() {
  const { courseId = '', questionId } = useParams();
  const { search } = useLocation();
  return <Navigate to={`/course/${courseId}/${questionId ? `question/${questionId}` : 'practice'}${search}`} replace />;
}

/** A part of a course had a page of its own; its chapters are on their volume's page. */
function FormerPart() {
  return <Navigate to={`/course/${useParams().courseId}`} replace />;
}

export const createRouter = () =>
  createBrowserRouter([
    {
      element: <Root />,
      errorElement: <RouteError />,
      children: [
        { path: 'connect', element: <ConnectPage /> },
        {
          element: <Study />,
          children: [
            {
              element: <Focused />,
              children: [
                { path: 'review', element: <ReviewPage /> },
                { path: 'exam/:attemptId', element: <ExamPage /> },
              ],
            },
            {
              element: <Shell />,
              children: [
                { index: true, element: <TodayPage /> },
                { path: 'library', element: <LibraryPage /> },
                { path: 'course/:courseId', element: <CoursePage /> },
                { path: 'course/:courseId/book/:bookId', element: <BookPage /> },
                { path: 'course/:courseId/exams', element: <CourseExamsPage /> },
                { path: 'course/:courseId/practice', element: <PracticePage /> },
                { path: 'course/:courseId/practice/:index', element: <PracticeGroupPage /> },
                { path: 'course/:courseId/question/:questionId', element: <QuestionPage /> },
                { path: 'course/:courseId/progress', element: <CourseProgressPage /> },
                { path: 'course/:courseId/likely/:questionId?', element: <FormerLikely /> },
                { path: 'course/:courseId/likely/part/:index', element: <FormerLikely /> },
                { path: 'course/:courseId/part/:index', element: <FormerPart /> },
                { path: 'chapter/:chapterId', element: <ChapterPage /> },
                { path: 'chapter/:chapterId/questions', element: <ChapterQuestionsPage /> },
                { path: 'exams', element: <ExamsPage /> },
                { path: 'exam/new', element: <NewExamPage /> },
                { path: 'exam/:attemptId/result', element: <ExamResultPage /> },
                { path: 'progress', element: <ProgressPage /> },
                { path: 'search', element: <SearchPage /> },
                { path: 'settings', element: <SettingsPage /> },
                { path: 'sync', element: <SyncPage /> },
                { path: 'courses', element: <CoursesPage /> },
                { path: 'exam-dates', element: <ExamDatesPage /> },
                { path: 'guide', element: <GuidePage /> },
                { path: '*', element: <NotFoundPage /> },
              ],
            },
          ],
        },
      ],
    },
  ]);
