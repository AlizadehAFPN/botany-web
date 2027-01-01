import type { ReactNode } from 'react';
import type { To } from 'react-router';

import { encodeScope } from '@/catalog/scope';
import { useCatalog } from '@/catalog/store';
import type { Course } from '@/catalog/types';
import { useCardsAwaitingRead, useScopeWaiting } from '@/features/flashcards/hooks';
import { KindPill } from '@/features/quiz/components/KindPill';
import { useStandings } from '@/features/quiz/hooks';
import { kindOfCourse } from '@/features/quiz/kinds';
import { courseExamsPath } from '@/features/quiz/paths';
import { askedIn, masteryOf } from '@/features/quiz/standing';
import { t } from '@/i18n/fa';
import { features } from '@/lib/features';
import { Icon, IconTile, type IconTileProps, Surface, Text } from '@/ui';

import styles from './library.module.css';
import { reviewPath } from './Study';

export const courseProgressPath = (courseId: string) => `/course/${courseId}/progress`;

/**
 * What can be done in a course, beside reading it: its cards, its exams and its progress, always
 * these in this order. A course without cards has no way to them.
 */
export function CourseMenu({ course, now }: { course: Course; now: number }) {
  const catalog = useCatalog();
  const scope = encodeScope({ type: 'course', id: course.id });
  const waiting = useScopeWaiting(scope, now);
  const awaiting = useCardsAwaitingRead(course.chapterIds) ?? 0;
  const mastery = masteryOf(askedIn(catalog, course.chapterIds), useStandings());
  const count = waiting ? waiting.due + waiting.fresh : 0;
  return (
    <div className={styles.menu}>
      {waiting && waiting.total > 0 ? (
        <Door
          to={reviewPath(scope, 'due')}
          icon={{ glyph: 'cards', tone: 'accent' }}
          title={t.courseMenu.review}
          hint={count > 0 ? t.courseMenu.reviewWaiting(count) : awaiting > 0 ? t.courseMenu.reviewLocked : t.courseMenu.reviewDone}
        />
      ) : null}
      {features.exams ? (
        <Door
          to={courseExamsPath(course.id)}
          icon={{ icon: 'checkbox-outline', tone: 'info' }}
          title={t.courseMenu.exams}
          hint={mastery.total > 0 ? t.mastery.line(mastery.known, mastery.total) : undefined}
          tag={<KindPill kind={kindOfCourse(course.id)} size="sm" />}
        />
      ) : null}
      <Door to={courseProgressPath(course.id)} icon={{ icon: 'stats-chart', tone: 'success' }} title={t.courseMenu.progress} hint={t.courseMenu.progressHint} />
    </div>
  );
}

function Door({ to, icon, title, hint, tag }: { to: To; icon: IconTileProps; title: string; hint?: string; tag?: ReactNode }) {
  return (
    <Surface to={to} className={styles.door}>
      <IconTile size={50} {...icon} />
      <span className="col grow">
        <span className={styles.doorTitle}>
          <Text weight="bold">{title}</Text>
          {tag}
        </span>
        {hint ? (
          <Text variant="caption" color="muted">
            {hint}
          </Text>
        ) : null}
      </span>
      <Icon name="chevron-forward" size={17} className={styles.chevron} />
    </Surface>
  );
}
