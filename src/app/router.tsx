import { createBrowserRouter } from 'react-router';

import { BookPage } from '@/pages/Book';
import { ChapterPage } from '@/pages/Chapter';
import { ConnectPage } from '@/pages/Connect';
import { CoursePage } from '@/pages/Course';
import { CoursesPage } from '@/pages/Courses';
import { ExamPage } from '@/pages/Exam';
import { ExamDatesPage } from '@/pages/ExamDates';
import { ExamResultPage } from '@/pages/ExamResult';
import { ExamsPage } from '@/pages/Exams';
import { LibraryPage } from '@/pages/Library';
import { LikelyPage } from '@/pages/Likely';
import { LikelyPartPage } from '@/pages/LikelyPart';
import { LikelyQuestionPage } from '@/pages/LikelyQuestion';
import { NewExamPage } from '@/pages/NewExam';
import { NotFoundPage } from '@/pages/NotFound';
import { PartPage } from '@/pages/Part';
import { ProgressPage } from '@/pages/Progress';
import { ReviewPage } from '@/pages/Review';
import { SearchPage } from '@/pages/SearchPage';
import { SettingsPage } from '@/pages/Settings';
import { SyncPage } from '@/pages/Sync';
import { TodayPage } from '@/pages/Today';

import { RouteError } from './ErrorPage';
import { Focused, Root, Shell, Study } from './Root';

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
                { path: 'course/:courseId/part/:index', element: <PartPage /> },
                { path: 'course/:courseId/likely', element: <LikelyPage /> },
                { path: 'course/:courseId/likely/part/:index', element: <LikelyPartPage /> },
                { path: 'course/:courseId/likely/:questionId', element: <LikelyQuestionPage /> },
                { path: 'chapter/:chapterId', element: <ChapterPage /> },
                { path: 'exams', element: <ExamsPage /> },
                { path: 'exam/new', element: <NewExamPage /> },
                { path: 'exam/:attemptId/result', element: <ExamResultPage /> },
                { path: 'progress', element: <ProgressPage /> },
                { path: 'search', element: <SearchPage /> },
                { path: 'settings', element: <SettingsPage /> },
                { path: 'sync', element: <SyncPage /> },
                { path: 'courses', element: <CoursesPage /> },
                { path: 'exam-dates', element: <ExamDatesPage /> },
                { path: '*', element: <NotFoundPage /> },
              ],
            },
          ],
        },
      ],
    },
  ]);
