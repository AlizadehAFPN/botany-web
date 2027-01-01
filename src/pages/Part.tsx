import { useParams } from 'react-router';

import { Columns, Page } from '@/app/Page';
import { encodeScope } from '@/catalog/scope';
import { useCatalog } from '@/catalog/store';
import { useNow } from '@/db/queries';
import { useAskFocus } from '@/features/ask/focus';
import { ChapterTimeline } from '@/features/library/components/ChapterTimeline';
import { CourseCover, CoverStats } from '@/features/library/components/CourseCover';
import { StudyActions } from '@/features/library/components/Study';
import styles from '@/features/library/components/library.module.css';
import { courseArt } from '@/features/library/courseArt';
import { useChapterProgress, useNextReading, useReadCount } from '@/features/reader/hooks';
import { isGlossary } from '@/features/reader/next';
import { t } from '@/i18n/fa';
import { faDigits } from '@/lib/format';
import { HeroChip, ProgressBar, SectionHeader, Text } from '@/ui';
import { useDark } from '@/ui/theme/mode';

import { NotFoundPage } from './NotFound';

/** One part of a course: what can be done with its cards, and its chapters along the stem. */
export function PartPage() {
  const catalog = useCatalog();
  const { courseId = '', index: place } = useParams();
  const course = catalog.course(courseId);
  const parts = course ? catalog.partsOf(course.id) : [];
  const index = Number(place);
  const part = course && course.parts.length > 0 ? parts[index] : undefined;
  const now = useNow();
  const dark = useDark();
  const progress = useChapterProgress();
  const courseNext = useNextReading(courseId)?.chapterId;
  const chapterIds = part?.chapters.map((chapter) => chapter.id) ?? [];
  const { read, total } = useReadCount(chapterIds);
  useAskFocus(course ? { kind: 'course', courseId: course.id } : null);
  if (!course || !part) return <NotFoundPage />;

  const art = courseArt(course);
  const title = part.title ?? course.title;
  const cards = part.chapters.reduce((sum, chapter) => sum + chapter.cardIds.length, 0);
  const questions = part.chapters.reduce((sum, chapter) => sum + chapter.questionIds.length, 0);
  // The part's next chapter: the one the course sends the reader to when it is in this part,
  // otherwise the part's first one not marked as read, wherever the rest of the course stands.
  const nextId = chapterIds.includes(courseNext ?? '')
    ? courseNext
    : part.chapters.find((chapter) => progress.data && !isGlossary(chapter.id) && progress.data.get(chapter.id)?.completedAt == null)?.id;
  return (
    <Page
      title={title}
      crumbs={[
        { label: t.library.title, to: '/library' },
        { label: course.title, to: `/course/${course.id}` },
      ]}>
      <Columns
        weights={[5, 6]}
        lead={
          <>
            <CourseCover course={course} watermark={190} className={styles.partCover}>
              <div className="row">
                <HeroChip glyph={art.glyph}>{course.title}</HeroChip>
              </div>
              <div className="col" style={{ gap: 2, marginTop: 28 }}>
                <Text variant="label" weight="semibold" color="onHeroMuted">
                  {t.library.partNumber(index + 1, parts.length)}
                </Text>
                <Text as="h1" variant="display" weight="extrabold" color="onHero" bidi className="balance">
                  {title}
                </Text>
              </div>
              {total > 0 ? <ProgressBar value={read / total} color="var(--on-hero)" track="rgb(255 255 255 / 0.22)" height={6} /> : null}
              <CoverStats
                stats={[
                  { label: t.library.stats.chapters, value: faDigits(part.chapters.length) },
                  cards === 0 && questions > 0
                    ? { label: t.library.stats.questions, value: faDigits(questions) }
                    : { label: t.library.stats.cards, value: faDigits(cards) },
                  // A part holding only the glossary has nothing to read: no reading progress to show.
                  ...(total > 0 ? [{ label: t.library.stats.read, value: t.common.of(read, total) }] : []),
                ]}
              />
            </CourseCover>
            <StudyActions chapterIds={chapterIds} scope={encodeScope({ type: 'part', courseId: course.id, index })} now={now} examLabel={t.library.examPart} />
          </>
        }>
        <SectionHeader title={t.library.chaptersHeader} />
        <ChapterTimeline chapters={part.chapters} now={now} tint={dark ? art.onDark : art.onLight} nextId={nextId} />
      </Columns>
    </Page>
  );
}
