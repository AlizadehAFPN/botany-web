import { Page } from '@/app/Page';
import { useCatalog } from '@/catalog/store';
import { useNow } from '@/db/queries';
import { useCourseChoices, useSetEnrolled, type CourseChoice } from '@/features/content/hooks';
import { CourseCover, CourseEmblem } from '@/features/library/components/CourseCover';
import { askedIn } from '@/features/quiz/standing';
import styles from '@/features/settings/settings.module.css';
import { useSyncStatusText } from '@/features/sync/status';
import { useConnected, useSyncStore } from '@/features/sync/store';
import { useSyncNow } from '@/features/sync/SyncButton';
import { t } from '@/i18n/fa';
import { faSize } from '@/lib/format';
import { Button, confirm, IconTile, Loading, Pill, SectionHeader, Surface, Text, type Tone } from '@/ui';

/**
 * Every course there is to study: those in the library, and the others, to add. A course that is
 * not in this browser yet is downloaded right away when added (a sync, so progress goes too). New
 * courses and new versions come with a sync, so the page opens with where sync stands.
 */
export function CoursesPage() {
  const choices = useCourseChoices();
  const connected = useConnected();
  if (!choices.data) return <Loading />;
  const studying = choices.data.filter((c) => c.enrolled);
  // A course no longer offered is listed only while it is studied.
  const others = choices.data.filter((c) => !c.enrolled && !c.archived);
  return (
    <Page title={t.courses.title} heading={t.courses.title} crumbs={[{ label: t.library.title, to: '/library' }]} ask={false}>
      {connected ? <SyncStrip /> : <ConnectStrip />}
      {studying.length > 0 ? (
        <>
          <SectionHeader title={t.courses.studying} />
          <List choices={studying} connected={connected} />
        </>
      ) : null}
      {others.length > 0 || connected ? <SectionHeader title={t.courses.others} /> : null}
      {others.length > 0 ? (
        <List choices={others} connected={connected} />
      ) : connected ? (
        <Surface className={styles.strip}>
          <IconTile glyph="sprout" tone="neutral" size={46} />
          <div className="grow">
            <Text as="p" weight="semibold">
              {t.courses.none}
            </Text>
            <Text as="p" variant="caption" color="muted">
              {t.courses.noneMessage}
            </Text>
          </div>
        </Surface>
      ) : null}
    </Page>
  );
}

function ConnectStrip() {
  return (
    <Surface className={styles.strip}>
      <IconTile icon="cloud-offline-outline" tone="info" size={46} />
      <Text as="p" color="muted" className="grow">
        {t.courses.notConnected}
      </Text>
      <Button to="/connect" icon="key-outline">
        {t.courses.openSync}
      </Button>
    </Surface>
  );
}

/** Where sync stands, and the button that brings new courses and new versions. */
function SyncStrip() {
  const { sync, syncing, failed, done } = useSyncNow();
  const error = useSyncStore((s) => s.error);
  const status = useSyncStatusText(useNow());
  return (
    <Surface className={styles.strip}>
      <IconTile icon={failed ? 'alert-circle-outline' : 'cloud-done-outline'} tone={failed ? 'danger' : 'success'} size={46} />
      <div className="grow">
        <Text as="p" weight="semibold">
          {status}
        </Text>
        <Text as="p" variant="caption" color={failed && error ? 'danger' : 'muted'}>
          {failed && error ? t.sync.errors[error] : t.courses.syncHint}
        </Text>
      </div>
      <Button icon={done ? 'checkmark' : 'sync'} variant="tonal" loading={syncing} onClick={sync}>
        {t.sync.syncNow}
      </Button>
    </Surface>
  );
}

const List = ({ choices, connected }: { choices: readonly CourseChoice[]; connected: boolean }) => (
  <div className={styles.courses}>
    {choices.map((choice) => (
      <CourseCard key={choice.course.id} choice={choice} connected={connected} />
    ))}
  </div>
);

function statusOf({ enrolled, archived, onDevice, updateWaiting }: CourseChoice): { label: string; tone: Tone; hint?: string } | null {
  if (!enrolled) return null;
  if (archived) return { label: t.courses.archived, tone: 'neutral' };
  if (!onDevice) return { label: t.courses.waiting, tone: 'warning', hint: t.courses.waitingHint };
  if (updateWaiting) return { label: t.courses.updateWaiting, tone: 'info', hint: t.courses.updateHint };
  return { label: t.courses.inLibrary, tone: 'success' };
}

function CourseCard({ choice, connected }: { choice: CourseChoice; connected: boolean }) {
  const catalog = useCatalog();
  const { sync, syncing } = useSyncNow();
  const setEnrolled = useSetEnrolled();
  const { course, enrolled, onDevice, archived } = choice;
  const status = statusOf(choice);
  // Of a course that is here, the questions that are asked: the same number as everywhere else on the site.
  const mine = catalog.course(course.id);
  const questions = mine ? askedIn(catalog, mine.chapterIds).length : course.questions;
  const meta = [t.common.chapters(course.chapters), course.cards > 0 ? t.common.cards(course.cards) : null, questions > 0 ? t.common.questions(questions) : null].filter(Boolean);

  // Not in this browser yet: it is fetched now, which is what the button said it would do.
  const add = () => setEnrolled.mutate({ courseId: course.id, enrolled: true }, { onSuccess: () => (onDevice ? undefined : sync()) });
  const remove = async () => {
    const sure = await confirm({
      title: t.courses.removeTitle(course.title),
      message: archived ? t.courses.removeArchivedMessage : t.courses.removeMessage,
      confirm: t.courses.removeConfirm,
      cancel: t.common.cancel,
      danger: true,
    });
    if (sure) setEnrolled.mutate({ courseId: course.id, enrolled: false });
  };

  return (
    <Surface padding={0} className={styles.course}>
      <CourseCover course={course} watermark={150} className={styles.courseCover} style={enrolled ? undefined : { filter: 'saturate(0.72)' }}>
        <CourseEmblem course={course} size={48} />
        <div>
          <Text as="h3" variant="title" weight="extrabold" color="onHero" lines={2} bidi>
            {course.title}
          </Text>
          {course.subtitle ? (
            <Text as="p" variant="caption" color="onHeroMuted" lines={2} bidi>
              {course.subtitle}
            </Text>
          ) : null}
        </div>
      </CourseCover>
      <div className={styles.courseBody}>
        <Text as="p" variant="caption" color="muted">
          {meta.join(t.common.sep)}
        </Text>
        {status?.hint ? (
          <Text as="p" variant="caption" color="muted">
            {status.hint}
          </Text>
        ) : null}
        {enrolled && !onDevice && !archived ? (
          <Button icon="cloud-download-outline" loading={syncing} disabled={!connected} onClick={sync} full>
            {t.courses.download}
          </Button>
        ) : null}
        {enrolled ? (
          <div className={styles.courseFoot}>
            {status ? <Pill tone={status.tone}>{status.label}</Pill> : <span />}
            <Button variant="ghost" size="sm" onClick={() => void remove()} disabled={setEnrolled.isPending}>
              {t.courses.remove}
            </Button>
          </div>
        ) : (
          <Button
            icon={onDevice ? 'add' : 'cloud-download-outline'}
            variant="tonal"
            loading={setEnrolled.isPending || (syncing && !onDevice)}
            disabled={!onDevice && !connected}
            onClick={add}
            full>
            {onDevice ? t.courses.add : t.courses.addAndDownload(faSize(course.bytes))}
          </Button>
        )}
        {!enrolled && !onDevice && !connected ? (
          <Text as="p" variant="caption" color="muted">
            {t.courses.needsConnection}
          </Text>
        ) : null}
      </div>
    </Surface>
  );
}
