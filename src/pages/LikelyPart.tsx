import { useMemo } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';

import { Page } from '@/app/Page';
import { chapterLabel } from '@/catalog/labels';
import { useCatalog } from '@/catalog/store';
import { useAskFocus } from '@/features/ask/focus';
import { LikelyFilters } from '@/features/quiz/components/LikelyFilters';
import { LikelyRow } from '@/features/quiz/components/LikelyRow';
import { PractiseButton } from '@/features/quiz/components/PractiseButton';
import styles from '@/features/quiz/components/likely.module.css';
import { useStandings } from '@/features/quiz/hooks';
import { countKnown, isPriority, likelyParts, type LikelyPart } from '@/features/quiz/likely';
import { likelyPartPath, likelyPath, likelyQuestionPath, readFilter } from '@/features/quiz/likelyPaths';
import { useHeadingInView, type Heading } from '@/features/reader/components/Contents';
import { t } from '@/i18n/fa';
import { faDigits } from '@/lib/format';
import { Divider, Icon, ProgressBar, Surface, Text } from '@/ui';

import { NotFoundPage } from './NotFound';

/** One part of the notes in «سوالات امتحانی»: its questions chapter by chapter, with all the parts beside them. */
export function LikelyPartPage() {
  const catalog = useCatalog();
  const { courseId = '', index: place } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const course = catalog.course(courseId);
  const all = course ? likelyParts(catalog, course.id) : [];
  const index = Number(place);
  const part = all[index] as LikelyPart | undefined;
  const answers = useStandings();
  useAskFocus(course ? { kind: 'course', courseId: course.id } : null);
  if (!course || !part) return <NotFoundPage />;

  const filter = readFilter(params);
  // The same parts with only the questions the filter lets through; one left with none has no entry here.
  const shown = new Map(likelyParts(catalog, course.id, filter).map((one) => [one.title, one]));
  const chapters = shown.get(part.title)?.chapters ?? [];
  const questions = shown.get(part.title)?.questions ?? [];
  const numbers = new Map(questions.map((q, i) => [q.id, i + 1]));
  const known = countKnown(questions, answers);
  const priority = questions.filter(isPriority).length;
  return (
    <Page
      title={part.title}
      heading={part.title}
      crumbs={[
        { label: t.library.title, to: '/library' },
        { label: course.title, to: `/course/${course.id}` },
        { label: t.likely.title, to: likelyPath(course.id, filter) },
      ]}>
      <div className={styles.split}>
        <aside className={styles.side}>
          <nav data-glass aria-label={t.likely.parts} className={styles.nav}>
            <Text as="h2" variant="label" weight="bold" className={styles.navTitle}>
              <Icon name="list" size={17} />
              {t.likely.parts}
            </Text>
            {all.map((one, i) => (
              <div key={one.title}>
                <Link to={likelyPartPath(course.id, i, filter)} replace className={styles.navPart} aria-current={i === index ? 'page' : undefined}>
                  <span dir="auto">{one.title}</span>
                  <span>{faDigits(shown.get(one.title)?.questions.length ?? 0)}</span>
                </Link>
                {i === index && chapters.length > 1 ? <ChapterLinks chapters={chapters} /> : null}
              </div>
            ))}
          </nav>
        </aside>
        <div className={styles.main}>
          <Surface className={styles.partHead}>
            {questions.length > 0 ? (
              <>
                <div className={styles.partDone}>
                  <div className={styles.meter}>
                    <Text weight="bold">{t.likely.partMeta(questions.length, priority)}</Text>
                    <ProgressBar value={known / questions.length} color="var(--success)" height={8} />
                    <Text variant="caption" color="muted">
                      {t.likely.progress(known, questions.length)}
                    </Text>
                  </div>
                  <div>
                    <PractiseButton title={part.title} questions={questions} label={t.likely.practise} />
                    <Text variant="caption" color="muted">
                      {t.likely.practiseHint}
                    </Text>
                  </div>
                </div>
                <Divider />
              </>
            ) : null}
            <LikelyFilters questions={part.questions} filter={filter} onChange={(next) => void navigate(likelyPartPath(course.id, index, next), { replace: true, preventScrollReset: true })} />
          </Surface>
          {questions.length === 0 ? (
            <Surface className={styles.nothing}>
              <Text color="muted">{t.likely.none}</Text>
            </Surface>
          ) : null}
          {chapters.map(({ chapter, questions: own }) => (
            <Surface key={chapter.id} id={anchorOf(chapter.id)} padding={0} className={styles.list}>
              <header className={styles.listHead}>
                <div className="grow">
                  <Text as="h2" variant="title" weight="bold" bidi>
                    {chapter.title}
                  </Text>
                  <Text as="p" variant="caption" color="muted">
                    {[t.common.questions(own.length), chapterLabel(chapter)].join(t.common.sep)}
                  </Text>
                </div>
              </header>
              <div className={styles.rows}>
                {own.map((question) => (
                  <LikelyRow
                    key={question.id}
                    question={question}
                    number={numbers.get(question.id) ?? 0}
                    outcome={answers.get(question.id)?.outcome}
                    to={likelyQuestionPath(course.id, question.id, filter)}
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

const anchorOf = (chapterId: string) => `likely-${chapterId}`;

/** The chapters of the part on the page, the one on the screen marked. */
function ChapterLinks({ chapters }: { chapters: LikelyPart['chapters'] }) {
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
