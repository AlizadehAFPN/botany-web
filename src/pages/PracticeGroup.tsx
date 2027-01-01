import { useMemo } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';

import { Page } from '@/app/Page';
import { chapterLabel } from '@/catalog/labels';
import { useCatalog } from '@/catalog/store';
import { useAskFocus } from '@/features/ask/focus';
import { questionSources, type QuestionGroup } from '@/features/quiz/bank';
import { MasteryBar } from '@/features/quiz/components/MasteryBar';
import { PracticeButtons } from '@/features/quiz/components/PracticeButtons';
import { canFilter, QuestionFilters } from '@/features/quiz/components/QuestionFilters';
import { QuestionRow } from '@/features/quiz/components/QuestionRow';
import styles from '@/features/quiz/components/questions.module.css';
import { useStandings } from '@/features/quiz/hooks';
import { courseExamsPath, groupPath, practicePath, questionPath, readFilter } from '@/features/quiz/paths';
import { masteryOf } from '@/features/quiz/standing';
import { useHeadingInView, type Heading } from '@/features/reader/components/Contents';
import { t } from '@/i18n/fa';
import { faDigits } from '@/lib/format';
import { Divider, Icon, Surface, Text } from '@/ui';

import { NotFoundPage } from './NotFound';

/** The questions of one part of a source, chapter by chapter, with all the parts beside them. */
export function PracticeGroupPage() {
  const catalog = useCatalog();
  const { courseId = '', index: place } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const answers = useStandings();
  const course = catalog.course(courseId);
  useAskFocus(course ? { kind: 'course', courseId: course.id } : null);

  const sources = course ? questionSources(catalog, course.id) : [];
  const all = sources.flatMap((source) => source.groups);
  const index = Number(place);
  const group = all[index] as QuestionGroup | undefined;
  if (!course || !group) return <NotFoundPage />;

  const filter = readFilter(params);
  // The same groups with only the questions the filter lets through; one left with none has no entry here.
  const shown = new Map(questionSources(catalog, course.id, filter).flatMap((source) => source.groups.map((one) => [one.key, one])));
  const chapters = shown.get(group.key)?.chapters ?? [];
  const questions = shown.get(group.key)?.questions ?? [];
  const numbers = new Map(questions.map((q, i) => [q.id, i + 1]));
  const filters = canFilter(group.questions);
  return (
    <Page
      title={group.title}
      heading={group.title}
      overline={group.caption ?? (sources.length > 1 ? sources.find((source) => source.groups.includes(group))?.volume.title : undefined)}
      crumbs={[
        { label: t.exams.title, to: '/exams' },
        { label: course.title, to: courseExamsPath(course.id) },
        { label: t.courseExams.practice, to: practicePath(course.id, filter) },
      ]}>
      <div className={styles.split}>
        <aside className={styles.side}>
          <nav data-glass aria-label={t.practice.parts} className={styles.nav}>
            {sources.map((source) => (
              <div key={source.volume.id} className={styles.navSource}>
                <Text as="h2" variant="label" weight="bold" lines={1} className={styles.navTitle}>
                  <Icon name="list" size={17} />
                  <span className="one-line">{sources.length > 1 ? source.volume.title : t.practice.parts}</span>
                </Text>
                {source.groups.map((one) => {
                  const i = all.indexOf(one);
                  return (
                    <div key={one.key}>
                      <Link to={groupPath(course.id, i, filter)} replace className={styles.navPart} aria-current={i === index ? 'page' : undefined}>
                        <span dir="auto">{one.title}</span>
                        <span>{faDigits(shown.get(one.key)?.questions.length ?? 0)}</span>
                      </Link>
                      {i === index && chapters.length > 1 ? <ChapterLinks chapters={chapters} /> : null}
                    </div>
                  );
                })}
              </div>
            ))}
          </nav>
        </aside>
        <div className={styles.main}>
          {questions.length > 0 || filters ? (
            <Surface className={styles.partHead}>
              {questions.length > 0 ? (
                <div className={styles.partDone}>
                  <MasteryBar mastery={masteryOf(questions, answers)} />
                  <PracticeButtons courseId={course.id} subject={group.title} questions={questions} />
                </div>
              ) : null}
              {questions.length > 0 && filters ? <Divider /> : null}
              {filters ? <QuestionFilters questions={group.questions} filter={filter} onChange={(next) => void navigate(groupPath(course.id, index, next), { replace: true, preventScrollReset: true })} /> : null}
            </Surface>
          ) : null}
          {questions.length === 0 ? (
            <Surface className={styles.nothing}>
              <Text color="muted">{t.practice.none}</Text>
            </Surface>
          ) : null}
          {chapters.map(({ chapter, questions: own }) => (
            <Surface key={chapter.id} id={anchorOf(chapter.id)} padding={0} className={styles.list}>
              {/* A group that is one chapter already carries its name. */}
              {group.caption ? null : (
                <header className={styles.listHead}>
                  <div className="grow">
                    <Text as="h2" variant="title" weight="bold" bidi>
                      {chapter.title}
                    </Text>
                    <Text as="p" variant="caption" color="muted">
                      {[chapterLabel(chapter), t.common.questions(own.length)].join(t.common.sep)}
                    </Text>
                  </div>
                </header>
              )}
              <div className={styles.rows}>
                {own.map((question) => (
                  <QuestionRow
                    key={question.id}
                    question={question}
                    number={numbers.get(question.id) ?? 0}
                    outcome={answers.get(question.id)?.outcome}
                    to={questionPath(course.id, question.id, filter)}
                  />
                ))}
              </div>
            </Surface>
          ))}
        </div>
      </div>
    </Page>
  );
}

const anchorOf = (chapterId: string) => `questions-${chapterId}`;

/** The chapters of the part on the page, the one on the screen marked. */
function ChapterLinks({ chapters }: { chapters: QuestionGroup['chapters'] }) {
  const headings = useMemo(() => chapters.map(({ chapter }): Heading => ({ id: anchorOf(chapter.id), level: 2, title: chapter.title })), [chapters]);
  const current = useHeadingInView(headings);
  return (
    <div className={styles.navChapters}>
      {headings.map((heading, i) => (
        <button
          key={heading.id}
          type="button"
          dir="auto"
          className={styles.navChapter}
          aria-current={i === Math.max(0, current) ? 'location' : undefined}
          onClick={() => document.getElementById(heading.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>
          {heading.title}
        </button>
      ))}
    </div>
  );
}
