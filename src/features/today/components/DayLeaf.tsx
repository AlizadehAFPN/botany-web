import { Link } from 'react-router';

import { chapterLabel } from '@/catalog/labels';
import { useCatalog } from '@/catalog/store';
import { reviewPath } from '@/features/library/components/Study';
import { readingMinutes } from '@/features/reader/readingTime';
import { useStreak, useStudyField } from '@/features/stats/hooks';
import { t } from '@/i18n/fa';
import { faPercent } from '@/lib/format';
import { Button, cx, Divider, Glyph, Icon, SunDial, Surface, Text } from '@/ui';
import { usePhone } from '@/ui/media';

import type { Day } from '../hooks';
import { reviewMinutes, type StepState } from '../plan';
import styles from './today.module.css';

/** Greener the more was studied, for the days of a week and the field on the progress page. */
export const PLOT_SHADES = ['var(--surface-muted)', ...[25, 50, 75, 100].map((n) => `color-mix(in srgb, var(--primary) ${n}%, var(--primary-soft))`)] as const;

const chapterPath = (id: string) => `/chapter/${id}`;

/**
 * «برگِ امروز», the day's sheet (a «برگ» is a leaf and a page): one card that says what today
 * asks for and what to do now. On top, how far off the exam is; then the step to take, with the
 * one button that takes it and a sun that fills as the day gets done; under it the day's short
 * list, each line a way in; and at the foot the week, a leaf a day.
 */
export function DayLeaf({ day, now }: { day: Day | undefined; now: number }) {
  return (
    <Surface leaf className={cx(styles.leaf, !day && styles.waiting)} padding="clamp(20px, 2.6vw, 34px)">
      {day ? <Sheet day={day} now={now} /> : null}
    </Surface>
  );
}

function Sheet({ day, now }: { day: Day; now: number }) {
  const { plan, reading } = day;
  return (
    <>
      <div className={styles.head}>
        <Text weight="bold" color="primary" className={styles.mark}>
          {t.today.leaf}
        </Text>
        <ExamChip day={day} />
      </div>
      <div className={styles.now}>
        <Sun day={day} />
        <NowText day={day} />
      </div>
      <NowButton day={day} />
      <Divider />
      <div className={styles.steps}>
        {plan.steps.map((step) =>
          step.kind === 'review' ? (
            <StepRow
              key="review"
              state={step.state}
              title={t.today.plan.review}
              detail={
                step.state === 'idle'
                  ? t.today.plan.reviewIdle
                  : day.waiting > 0
                    ? [t.today.plan.reviewLeft(day.waiting), day.reviewed > 0 ? t.today.plan.reviewDone(day.reviewed) : null].filter(Boolean).join(t.common.sep)
                    : t.today.plan.reviewDone(day.reviewed)
              }
              to={day.waiting > 0 ? reviewPath('all', 'due') : undefined}
            />
          ) : step.state === 'idle' ? null : (
            <StepRow
              key="read"
              state={step.state}
              title={step.state === 'extra' ? `${t.today.plan.readDone(day.readToday)}${t.common.sep}${t.today.plan.extra}` : t.today.plan.read}
              detail={reading ? reading.chapter.title : t.today.plan.readDone(day.readToday)}
              to={reading ? chapterPath(reading.chapter.id) : undefined}
            />
          ),
        )}
      </div>
      <Divider />
      <WeekLeaves now={now} />
    </>
  );
}

function Sun({ day: { plan } }: { day: Day }) {
  return (
    <SunDial value={plan.finished ? 1 : plan.progress} size={132} rays={44} weight={3.4} length={17} label={t.today.title}>
      {plan.finished ? (
        <Glyph name="check-bold" size={42} style={{ color: 'var(--primary)' }} />
      ) : plan.progress > 0 ? (
        <Text variant="headline" weight="extrabold" color="primary">
          {faPercent(plan.progress)}
        </Text>
      ) : (
        <Glyph name={plan.total === 0 ? 'seed-outline' : 'sprout'} size={42} style={{ color: 'var(--primary)' }} />
      )}
    </SunDial>
  );
}

/** What to do now, in words; with nothing left, what was done. */
function NowText({ day }: { day: Day }) {
  const catalog = useCatalog();
  const { plan, reading } = day;
  let overline: string | null = null;
  let title: string;
  let detail: string;
  if (plan.current === 'review') {
    overline = t.today.reviewTitle;
    title = t.today.reviewNow(day.waiting);
    detail = [day.due > 0 ? t.today.waitingDue(day.due) : null, day.fresh > 0 ? t.today.newAvailable(day.fresh) : null, t.today.about(reviewMinutes(day.waiting))]
      .filter(Boolean)
      .join(t.common.sep);
  } else if (plan.current === 'read' && reading) {
    const minutes = readingMinutes(reading.chapter.summary);
    overline = t.today.reading[reading.kind];
    title = reading.chapter.title;
    detail = [catalog.course(reading.chapter.courseId)?.title, chapterLabel(reading.chapter), minutes > 0 ? t.chapter.readingTime(minutes) : null].filter(Boolean).join(t.common.sep);
  } else if (plan.finished) {
    title = t.today.doneTitle;
    detail = [day.reviewed > 0 ? t.today.doneReviewed(day.reviewed) : null, day.readToday > 0 ? t.today.doneRead(day.readToday) : null, t.today.doneTomorrow].filter(Boolean).join(' ');
  } else {
    title = day.hasCards ? t.today.caughtUpTitle : t.today.noCardsYet;
    detail = day.hasCards ? t.today.nothingToday : t.today.plan.reviewIdleHint;
  }
  return (
    <div className={styles.nowText}>
      {overline ? (
        <Text variant="label" weight="bold" color="accent">
          {plan.total > 1 ? t.today.step(plan.position, plan.total) : overline}
        </Text>
      ) : null}
      <Text as="h2" weight="extrabold" bidi lines={3} className={cx(styles.title, 'balance')}>
        {title}
      </Text>
      <Text as="p" variant="label" color="muted">
        {detail}
      </Text>
    </div>
  );
}

function NowButton({ day }: { day: Day }) {
  const { plan, reading } = day;
  if (plan.current === 'review') {
    return (
      <Button to={reviewPath('all', 'due')} icon="play" size="lg" full>
        {day.reviewed > 0 ? t.today.continueReview : t.today.startReview}
      </Button>
    );
  }
  if (plan.current === 'read' && reading) {
    return (
      <Button to={chapterPath(reading.chapter.id)} icon="book" size="lg" full>
        {t.today.openChapter}
      </Button>
    );
  }
  if (!day.hasCards) return null;
  return (
    <Button to={reviewPath('all', 'all')} icon="shuffle" variant="tonal" size="lg" full>
      {t.today.freePractice}
    </Button>
  );
}

/** How far off the nearest exam is, and the way to the exam dates. Without a date, the way to set one. */
function ExamChip({ day: { exam } }: { day: Day }) {
  const catalog = useCatalog();
  const phone = usePhone();
  const course = exam ? catalog.course(exam.courseId) : undefined;
  const label = exam ? (catalog.courses.length > 1 && course && !phone ? t.today.examOf(exam.days, course.title) : t.today.examIn(exam.days)) : t.today.setExamDate;
  return (
    <Link to="/exam-dates" title={exam ? course?.title : undefined} className={cx(styles.exam, !exam && styles.unset)}>
      <Icon name={exam ? 'hourglass-outline' : 'calendar-outline'} size={15} />
      <span className="one-line">{label}</span>
    </Link>
  );
}

/** One line of the day's list: its mark (done, now, later), what it is, and where it stands. */
function StepRow({ state, title, detail, to }: { state: StepState; title: string; detail: string; to?: string }) {
  const done = state === 'done' || state === 'extra';
  const content = (
    <>
      <span className={cx(styles.stepMark, done ? styles.done : state === 'now' ? styles.current : state === 'idle' && styles.idle)}>{done ? <Glyph name="check-bold" size={15} /> : null}</span>
      <span className="col grow">
        <Text weight={state === 'now' ? 'bold' : 'semibold'} color={state === 'idle' ? 'muted' : 'text'} lines={1}>
          {title}
        </Text>
        <Text variant="caption" color="muted" lines={1} bidi>
          {detail}
        </Text>
      </span>
      {to ? <Icon name="chevron-forward" size={17} /> : null}
    </>
  );
  return to ? (
    <Link to={to} className={styles.step}>
      {content}
    </Link>
  ) : (
    <div className={styles.step}>{content}</div>
  );
}

/** The foot of the day's sheet: this week, a leaf a day from Saturday to Friday, and the days studied in a row. The rest of the history is on the progress page. */
function WeekLeaves({ now }: { now: number }) {
  const streak = useStreak(now) ?? 0;
  const week = useStudyField(now, 1)?.weeks[0];
  return (
    <Link to="/progress" className={styles.week} title={t.today.week}>
      <span className={styles.weekDays}>
        {t.today.weekdays.map((day, i) => {
          const plot = week?.[i];
          return (
            <span key={day} className={cx(styles.weekDay, plot?.today && styles.weekToday)}>
              <span className={styles.weekLeaf} style={plot?.future ? { border: '1px solid var(--border-strong)' } : { background: PLOT_SHADES[plot?.level ?? 0] }} />
              {day}
            </span>
          );
        })}
      </span>
      <span className={cx(styles.streak, streak > 0 && styles.streakOn)}>
        <Icon name="flame" size={18} />
        {streak > 0 ? t.today.streakDays(streak) : t.today.streakNone}
      </span>
    </Link>
  );
}
