import { useState } from 'react';

import { Page } from '@/app/Page';
import { useCatalog } from '@/catalog/store';
import type { Course } from '@/catalog/types';
import { useNow } from '@/db/queries';
import { examStartOf, finalReviewDays } from '@/features/flashcards/deadline';
import { CourseEmblem } from '@/features/library/components/CourseCover';
import styles from '@/features/settings/settings.module.css';
import { weekdayIndex } from '@/features/stats/field';
import { t } from '@/i18n/fa';
import { calendarDaysBetween, dayKey, faDigits, localDayAt } from '@/lib/format';
import { haptics } from '@/lib/haptics';
import { dayKeyOfJalali, JALALI_MONTHS, jalaliMonthLength, jalaliOfDayKey } from '@/lib/jalali';
import { useSettings } from '@/settings/store';
import { Button, cx, IconButton, IconTile, Surface, Text } from '@/ui';

/** A course without a date gets this many days ahead when one is added, to adjust from. */
const NEW_DATE_DAYS_AHEAD = 30;
/** How far ahead the calendar goes, in months. */
const MONTHS_AHEAD = 12;

/** «۲۳ دی» */
function shortDate(key: string): string {
  const j = jalaliOfDayKey(key);
  return `${faDigits(j.jd)} ${JALALI_MONTHS[j.jm - 1]}`;
}

/**
 * Exam dates, one per course, picked on a Persian calendar. Reviews of a course are kept before
 * its exam (features/flashcards/deadline.ts), and the calendar shows its final review days.
 */
export function ExamDatesPage() {
  const catalog = useCatalog();
  return (
    <Page title={t.examDates.title} heading={t.examDates.title} crumbs={[{ label: t.settings.title, to: '/settings' }]} ask={false}>
      <Surface className={styles.dateHead}>
        <IconTile icon="calendar-outline" tone="accent" size={46} />
        <Text as="p" variant="label" color="muted" className="grow">
          {t.examDates.intro}
        </Text>
      </Surface>
      <div className={styles.dates}>
        {catalog.courses.map((course) => (
          <CourseExamDate key={course.id} course={course} />
        ))}
      </div>
    </Page>
  );
}

function CourseExamDate({ course }: { course: Course }) {
  const now = useNow();
  const date = useSettings((s) => s.examDates[course.id]);
  const update = useSettings((s) => s.update);
  const start = examStartOf(date);

  const setDate = (next: string | null) => {
    const { [course.id]: _old, ...rest } = useSettings.getState().examDates;
    haptics.tap();
    update({ examDates: next ? { ...rest, [course.id]: next } : rest });
  };

  const set = start !== null && date ? date : null;
  const daysLeft = start !== null ? calendarDaysBetween(now, start) : null;
  const final = start !== null && now < start ? finalReviewDays(start).map((at) => dayKey(at)) : [];

  return (
    <Surface className={styles.date}>
      <div className={styles.dateHead}>
        <CourseEmblem course={course} size={50} />
        <div className="grow">
          <Text as="h2" weight="bold" bidi lines={2}>
            {course.title}
          </Text>
          <Text as="p" variant="caption" weight={set ? 'semibold' : 'regular'} color={set && daysLeft !== null && daysLeft >= 0 ? 'primary' : 'muted'}>
            {set ? t.examDates.exam(`${shortDate(set)} ${faDigits(jalaliOfDayKey(set).jy)}`) : t.examDates.none}
          </Text>
        </div>
      </div>
      {set && daysLeft !== null ? (
        <>
          <div className={styles.dateBody}>
            <Countdown days={daysLeft} />
            {/* The calendar opens on the exam's month; when the date is taken away and set again, on that one's. */}
            <Calendar picked={set} final={final} now={now} onPick={setDate} />
          </div>
          <div className={styles.dateFoot}>
            {final.length > 0 ? (
              <p className={cx('grow', styles.key2)}>
                <i />
                {t.examDates.final(shortDate(final[0]), shortDate(final[final.length - 1]))}
              </p>
            ) : (
              <span />
            )}
            <Button icon="trash-outline" variant="ghost" size="sm" onClick={() => setDate(null)}>
              {t.examDates.remove}
            </Button>
          </div>
        </>
      ) : (
        <>
          <Text as="p" variant="label" color="muted">
            {t.examDates.addHint}
          </Text>
          <Button icon="calendar-outline" variant="tonal" onClick={() => setDate(dayKey(localDayAt(now, NEW_DATE_DAYS_AHEAD)))} full>
            {t.examDates.add}
          </Button>
        </>
      )}
    </Surface>
  );
}

function Countdown({ days }: { days: number }) {
  if (days <= 1) {
    return (
      <div className={styles.countdown}>
        <Text variant="headline" weight="extrabold" color={days < 0 ? 'muted' : 'primary'} className="balance">
          {days < 0 ? t.examDates.past : days === 0 ? t.examDates.today : t.examDates.tomorrow}
        </Text>
      </div>
    );
  }
  return (
    <div className={styles.countdown}>
      <b>{faDigits(days)}</b>
      <Text weight="semibold" color="muted">
        {t.examDates.daysLeft}
      </Text>
    </div>
  );
}

/** Months counted from year 0, so that one more is always the next. */
const monthOf = (key: string) => {
  const { jy, jm } = jalaliOfDayKey(key);
  return jy * 12 + jm - 1;
};

/** One month of the Persian calendar, Saturday first (the first column, on the right). Only days still ahead can be picked. */
function Calendar({ picked, final, now, onPick }: { picked: string; final: readonly string[]; now: number; onPick: (key: string) => void }) {
  const today = dayKey(now);
  const first = monthOf(today);
  const last = Math.max(first + MONTHS_AHEAD, monthOf(picked));
  const [shown, setShown] = useState(() => Math.max(first, monthOf(picked)));
  const jy = Math.floor(shown / 12);
  const jm = (shown % 12) + 1;
  const [y, m, d] = dayKeyOfJalali({ jy, jm, jd: 1 }).split('-').map(Number);
  const offset = weekdayIndex(new Date(y, m - 1, d, 12).getTime());
  return (
    <div className={styles.calendar}>
      <div className={styles.calendarHead}>
        <IconButton look="plain" icon="chevron-back" label={t.examDates.previousMonth} disabled={shown <= first} onClick={() => setShown(shown - 1)} size={38} />
        <Text weight="bold" aria-live="polite">
          {`${JALALI_MONTHS[jm - 1]} ${faDigits(jy)}`}
        </Text>
        <IconButton look="plain" icon="chevron-forward" label={t.examDates.nextMonth} disabled={shown >= last} onClick={() => setShown(shown + 1)} size={38} />
      </div>
      <div className={styles.days}>
        {t.today.weekdays.map((name) => (
          <span key={name} aria-hidden>
            {name}
          </span>
        ))}
        {Array.from({ length: jalaliMonthLength(jy, jm) }, (_, i) => {
          const key = dayKeyOfJalali({ jy, jm, jd: i + 1 });
          const at = final.indexOf(key);
          return (
            <button
              key={key}
              type="button"
              disabled={key < today}
              aria-pressed={key === picked}
              aria-label={`${faDigits(i + 1)} ${JALALI_MONTHS[jm - 1]}`}
              aria-current={key === today ? 'date' : undefined}
              className={cx(styles.day, key === today && styles.now, at >= 0 && styles.final, at === 0 && styles.finalFirst, at >= 0 && at === final.length - 1 && styles.finalLast)}
              style={i === 0 ? { gridColumnStart: offset + 1 } : undefined}
              onClick={() => onPick(key)}>
              {faDigits(i + 1)}
            </button>
          );
        })}
      </div>
    </div>
  );
}
