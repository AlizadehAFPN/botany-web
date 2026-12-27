import { useState, type CSSProperties, type PointerEvent } from 'react';

import { PLOT_SHADES } from '@/features/today/components/DayLeaf';
import { t } from '@/i18n/fa';
import { faDigits, faWeekday } from '@/lib/format';
import { JALALI_MONTHS, jalaliOfDayKey } from '@/lib/jalali';
import { cx, IconTile, Surface, Text } from '@/ui';
import { usePhone } from '@/ui/media';

import type { Plot } from '../field';
import { useStudyField } from '../hooks';
import styles from './progress.module.css';

/** Weeks shown on a phone, and where the card is wide. */
const WEEKS = 16;
const MOST_WEEKS = 26;

/** Shown while the data loads, so the card does not jump. */
const EMPTY: Plot[][] = Array.from({ length: MOST_WEEKS }, (_, w) =>
  Array.from({ length: 7 }, (_, d) => ({ key: `${w}-${d}`, reviews: 0, level: 0 as const, today: false, future: false })),
);

interface Tip {
  plot: Plot;
  x: number;
  y: number;
}

/**
 * The study field: the last weeks seen from above, one plot per day, greener the more was reviewed
 * that day. Weeks run Saturday to Friday, the newest last. A day pointed at tells its date and
 * what was reviewed on it.
 */
export function StudyFieldCard({ now }: { now: number }) {
  const weeks = usePhone() ? WEEKS : MOST_WEEKS;
  const field = useStudyField(now, weeks);
  const [tip, setTip] = useState<Tip | null>(null);
  const columns = field?.weeks ?? EMPTY.slice(0, weeks);
  const summary = field && field.activeDays > 0 ? t.today.fieldSummary(field.activeDays, weeks) : t.today.fieldEmpty;

  const point = (e: PointerEvent, plot: Plot) => {
    const mark = e.currentTarget as HTMLElement;
    const grid = mark.parentElement as HTMLElement;
    // Kept inside the card at both ends.
    const x = Math.min(grid.offsetWidth - 70, Math.max(70, mark.offsetLeft + mark.offsetWidth / 2));
    setTip({ plot, x, y: mark.offsetTop });
  };

  return (
    <Surface className={styles.field}>
      <div className={styles.fieldHead}>
        <IconTile glyph="land-plots" size={46} />
        <div className="grow">
          <Text as="h2" variant="title" weight="bold">
            {t.today.field}
          </Text>
          <Text as="p" variant="caption" color="muted">
            {summary}
          </Text>
        </div>
      </div>
      <div role="img" aria-label={`${t.today.field}: ${summary}`} className={styles.grid} style={{ '--weeks': weeks } as CSSProperties} onPointerLeave={() => setTip(null)}>
        {monthStarts(columns).map(({ column, name }) => (
          <span key={column} className={styles.month} style={{ gridColumn: `${column + 2} / span 4` }}>
            {name}
          </span>
        ))}
        {t.today.weekdays.map((day, i) =>
          i % 2 === 0 ? (
            <span key={day} className={styles.weekday} style={{ gridRow: i + 2 }}>
              {day}
            </span>
          ) : null,
        )}
        {columns.map((week, w) =>
          week.map((plot, d) => (
            <span
              key={plot.key}
              className={cx(styles.plot, plot.future && styles.future, plot.today && styles.today)}
              style={{ gridColumn: w + 2, gridRow: d + 2, '--shade-of-day': PLOT_SHADES[plot.level] } as CSSProperties}
              onPointerEnter={plot.future || !field ? undefined : (e) => point(e, plot)}
              onPointerDown={plot.future || !field ? undefined : (e) => point(e, plot)}
            />
          )),
        )}
        {tip ? (
          <div className={styles.tip} style={{ left: tip.x, top: tip.y }}>
            <b>{dayName(tip.plot.key)}</b>
            <span>{tip.plot.reviews > 0 ? t.progress.dayReviews(tip.plot.reviews) : tip.plot.level > 0 ? t.progress.dayStudied : t.progress.dayEmpty}</span>
          </div>
        ) : null}
      </div>
      <div className={styles.fieldFoot}>
        <Text variant="caption" color="faint">
          {t.today.fieldHint}
        </Text>
        <div className={styles.legend} aria-hidden>
          <span>{t.today.less}</span>
          {PLOT_SHADES.map((shade) => (
            <i key={shade} style={{ background: shade }} />
          ))}
          <span>{t.today.more}</span>
        </div>
      </div>
    </Surface>
  );
}

/** «دوشنبه ۷ دی» */
function dayName(key: string): string {
  const [y, m, d] = key.split('-').map(Number);
  const j = jalaliOfDayKey(key);
  return `${faWeekday(new Date(y, m - 1, d, 12).getTime())} ${faDigits(j.jd)} ${JALALI_MONTHS[j.jm - 1]}`;
}

/** The columns in which a month begins, and its name; none where the next one would run into it. */
function monthStarts(weeks: readonly (readonly Plot[])[]): { column: number; name: string }[] {
  const starts: { column: number; name: string }[] = [];
  weeks.forEach((week, column) => {
    // The placeholder plots have no dates.
    const first = week.find((plot) => plot.key.length === 10 && jalaliOfDayKey(plot.key).jd === 1);
    if (first && column <= weeks.length - 2) starts.push({ column, name: JALALI_MONTHS[jalaliOfDayKey(first.key).jm - 1] });
  });
  return starts;
}
