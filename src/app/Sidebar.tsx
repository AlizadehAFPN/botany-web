import { motion } from 'motion/react';
import { Link, useLocation, useParams } from 'react-router';

import { encodeScope } from '@/catalog/scope';
import { useCatalog } from '@/catalog/store';
import type { Course } from '@/catalog/types';
import { useNow } from '@/db/queries';
import { useScopeWaiting } from '@/features/flashcards/hooks';
import { bookArt } from '@/features/library/bookArt';
import { CourseEmblem } from '@/features/library/components/CourseCover';
import { shelfOf } from '@/features/library/shelf';
import { openSearch, SEARCH_KEYS } from '@/features/search/components/SearchPalette';
import { useSyncStatusText } from '@/features/sync/status';
import { useConnected } from '@/features/sync/store';
import { useSyncNow } from '@/features/sync/SyncButton';
import { t } from '@/i18n/fa';
import { faDigits } from '@/lib/format';
import { useSettings } from '@/settings/store';
import { cx, Icon, IconButton, Kbd, Logo, Spinner, Text } from '@/ui';
import { useDark } from '@/ui/theme/mode';

import { NAV, sectionOf } from './nav';
import styles from './Root.module.css';

/** The way around the site, beside every page: the main pages, the courses, and sync. `rail`: icons only. */
export function Sidebar({ rail }: { rail: boolean }) {
  const catalog = useCatalog();
  const { pathname } = useLocation();
  const params = useParams();
  const section = sectionOf(pathname);
  const chapter = params.chapterId ? catalog.chapter(params.chapterId) : undefined;
  const openCourse = params.courseId ?? chapter?.courseId;
  const openBook = params.bookId ?? (chapter ? catalog.bookOf(chapter.id)?.id : undefined);
  return (
    <aside data-glass className={cx(styles.sidebar, rail && styles.rail)}>
      <Link to="/" className={styles.brand} aria-label={`${t.appName}، ${t.tabs.today}`}>
        <Logo size={rail ? 42 : 40} />
        {rail ? null : <b>{t.appName}</b>}
      </Link>
      <button type="button" className={styles.search} onClick={openSearch} title={rail ? `${t.shell.search} (${SEARCH_KEYS})` : undefined} aria-label={t.shell.search}>
        <Icon name="search" size={rail ? 21 : 18} />
        {rail ? null : (
          <>
            <span className="grow one-line">{t.shell.search}</span>
            <Kbd>{SEARCH_KEYS}</Kbd>
          </>
        )}
      </button>
      <nav className={styles.nav} aria-label={t.shell.main}>
        {NAV.map((item) => {
          const current = item.to === section;
          return (
            <Link key={item.to} to={item.to} className={styles.item} aria-current={current ? 'page' : undefined}>
              {current ? <motion.span layoutId="nav" className={styles.indicator} transition={{ type: 'spring', bounce: 0.12, duration: 0.45 }} /> : null}
              <Icon name={current ? item.active : item.icon} size={rail ? 22 : 20} />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
      {rail ? null : (
        <div className={styles.shelfTitle}>
          {t.shell.shelves}
          <Link to="/courses" title={t.library.manageCourses} aria-label={t.library.manageCourses}>
            <Icon name="add" size={17} />
          </Link>
        </div>
      )}
      <div className={styles.shelf}>
        {catalog.courses.map((course) =>
          rail ? (
            <RailCourse key={course.id} course={course} current={course.id === openCourse} />
          ) : (
            <CourseLink key={course.id} course={course} open={course.id === openCourse} book={openBook} />
          ),
        )}
      </div>
      <Foot rail={rail} />
    </aside>
  );
}

function useWaiting(course: Course): number {
  const waiting = useScopeWaiting(encodeScope({ type: 'course', id: course.id }), useNow());
  return waiting ? waiting.due + waiting.fresh : 0;
}

/** A course, and while it is open its volumes under it. */
function CourseLink({ course, open, book }: { course: Course; open: boolean; book?: string }) {
  const catalog = useCatalog();
  const waiting = useWaiting(course);
  const dark = useDark();
  const volumes = open ? shelfOf(catalog, course.id).filter((volume) => !volume.whole) : [];
  return (
    <>
      <Link to={`/course/${course.id}`} className={styles.course} aria-current={open && !book ? 'page' : undefined}>
        <CourseEmblem course={course} size={34} />
        <Text variant="label" weight="semibold" lines={2} className={styles.courseText}>
          {course.title}
        </Text>
        {waiting > 0 ? (
          <span className={styles.count} title={t.shelf.waiting(waiting)}>
            {faDigits(waiting)}
          </span>
        ) : null}
      </Link>
      {volumes.length > 0 ? (
        <div className={styles.volumes}>
          {volumes.map((volume) => {
            const art = bookArt(volume, course.id);
            return (
              <Link key={volume.id} to={`/course/${course.id}/book/${volume.id}`} className={styles.volume} aria-current={volume.id === book ? 'page' : undefined}>
                <span className={styles.spine} style={{ background: volume.kind === 'jozve' ? art.base : dark ? art.light : art.base }} />
                <span className="one-line">{volume.title}</span>
              </Link>
            );
          })}
        </div>
      ) : null}
    </>
  );
}

function RailCourse({ course, current }: { course: Course; current: boolean }) {
  const waiting = useWaiting(course);
  const label = waiting > 0 ? `${course.title}${t.common.sep}${t.shelf.waiting(waiting)}` : course.title;
  return (
    <Link to={`/course/${course.id}`} className={styles.railCourse} title={label} aria-label={label} aria-current={current ? 'page' : undefined}>
      <CourseEmblem course={course} size={42} />
      {waiting > 0 ? <span className={styles.dot} /> : null}
    </Link>
  );
}

function Foot({ rail }: { rail: boolean }) {
  const connected = useConnected();
  const { sync, syncing, failed, done } = useSyncNow();
  const text = useSyncStatusText(useNow());
  const dark = useDark();
  const update = useSettings((s) => s.update);
  const label = !connected ? t.sync.buttonConnect : failed ? t.sync.buttonError : text;
  const icon = !connected ? 'cloud-offline-outline' : failed ? 'alert-circle' : done ? 'checkmark-circle' : 'sync';
  const mark = syncing ? <Spinner size={18} /> : <Icon name={icon} size={19} />;
  const name = cx(styles.sync, failed && styles.syncFailed);
  return (
    <div className={styles.foot}>
      {rail ? (
        !connected || failed ? (
          <IconButton look="plain" icon={icon} label={label} to="/sync" size={42} color={failed ? '#ffb4a4' : undefined} />
        ) : (
          <IconButton look="plain" icon={icon} label={`${t.sync.buttonSync}، ${text}`} busy={syncing} onClick={sync} size={42} />
        )
      ) : !connected || failed ? (
        <Link to="/sync" className={name}>
          {mark}
          <span className="clamp" style={{ '--lines': 2 } as React.CSSProperties}>{label}</span>
        </Link>
      ) : (
        <button type="button" className={name} onClick={sync} disabled={syncing} title={t.sync.syncNow}>
          {mark}
          <span className="clamp" style={{ '--lines': 2 } as React.CSSProperties}>{label}</span>
        </button>
      )}
      <IconButton look="plain" icon={dark ? 'sunny-outline' : 'moon-outline'} label={dark ? t.shell.toLight : t.shell.toDark} onClick={() => update({ theme: dark ? 'light' : 'dark' })} size={40} />
      <IconButton look="plain" icon="settings-outline" label={t.settings.title} to="/settings" size={40} />
    </div>
  );
}
