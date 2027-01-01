import { useParams } from 'react-router';

import { Page, type Crumb } from '@/app/Page';
import { chapterLabel } from '@/catalog/labels';
import { useCatalog } from '@/catalog/store';
import { useAskFocus } from '@/features/ask/focus';
import { NO_FILTER } from '@/features/quiz/bank';
import { KindPill } from '@/features/quiz/components/KindPill';
import { MasteryBar } from '@/features/quiz/components/MasteryBar';
import { PracticeButtons } from '@/features/quiz/components/PracticeButtons';
import { QuestionRow } from '@/features/quiz/components/QuestionRow';
import styles from '@/features/quiz/components/questions.module.css';
import { useStandings } from '@/features/quiz/hooks';
import { kindOfCourse } from '@/features/quiz/kinds';
import { questionPath } from '@/features/quiz/paths';
import { askedIn, masteryOf } from '@/features/quiz/standing';
import { t } from '@/i18n/fa';
import { Surface, Text } from '@/ui';

import { NotFoundPage } from './NotFound';

/** One chapter's questions: how they stand, practice of them, and each of them to read. */
export function ChapterQuestionsPage() {
  const catalog = useCatalog();
  const { chapterId = '' } = useParams();
  const chapter = catalog.chapter(chapterId);
  const answers = useStandings();
  useAskFocus(chapter ? { kind: 'chapter', chapterId: chapter.id } : null);
  const questions = chapter ? askedIn(catalog, [chapter.id]) : [];
  if (!chapter || questions.length === 0) return <NotFoundPage />;

  const course = catalog.course(chapter.courseId);
  const crumbs: Crumb[] = [
    { label: t.library.title, to: '/library' },
    ...(course ? [{ label: course.title, to: `/course/${course.id}` }] : []),
    { label: chapterLabel(chapter), to: `/chapter/${chapter.id}` },
  ];
  return (
    <Page title={t.practice.ofChapter} windowTitle={`${t.practice.ofChapter}${t.common.sep}${chapter.title}`} crumbs={crumbs} width="reading">
      <header className={styles.chapterHead}>
        <div>
          <Text variant="label" weight="semibold" color="muted">
            {chapterLabel(chapter)}
          </Text>
          <KindPill kind={kindOfCourse(chapter.courseId)} />
        </div>
        <Text as="h1" variant="display" weight="extrabold" bidi className="balance">
          {chapter.title}
        </Text>
      </header>
      <Surface className={styles.whole}>
        <MasteryBar mastery={masteryOf(questions, answers)} />
        <PracticeButtons courseId={chapter.courseId} subject={chapter.title} questions={questions} />
      </Surface>
      <Surface padding={0} className={styles.list}>
        <div className={styles.rows}>
          {questions.map((question, i) => (
            <QuestionRow key={question.id} question={question} number={i + 1} outcome={answers.get(question.id)?.outcome} to={questionPath(chapter.courseId, question.id, { ...NO_FILTER, chapterId: chapter.id })} />
          ))}
        </div>
      </Surface>
    </Page>
  );
}
