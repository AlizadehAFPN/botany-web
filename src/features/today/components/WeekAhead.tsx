import { useState } from 'react';

import type { ForecastDay } from '@/features/flashcards/forecast';
import { useReviewForecast } from '@/features/flashcards/hooks';
import { weekdayIndex } from '@/features/stats/field';
import { t } from '@/i18n/fa';
import { DAY_START_HOUR, dayKey, faDigits, faWeekday } from '@/lib/format';
import { JALALI_MONTHS, jalaliOfDayKey } from '@/lib/jalali';
import { Icon, IconTile, Pill, Surface, Text } from '@/ui';

import { reviewMinutes } from '../plan';
import styles from './today.module.css';

/** How tall the fullest day stands, and the fewest cards that stand that tall: a day of two cards is not a full one. */
const BAR_HEIGHT = 80;
const FULL_DAY = 20;
/** A day with a card or two still stands visibly above an empty one. */
const LEAST_HEIGHT = 8;

const DUE = 'var(--primary)';
const FRESH = 'color-mix(in srgb, var(--primary) 46%, var(--primary-soft))';

const cardsOf = (day: ForecastDay) => day.due + day.fresh;

/** «دوشنبه ۷ دی» */
function dayName(at: number): string {
  const j = jalaliOfDayKey(dayKey(at));
  return `${faWeekday(at)} ${faDigits(j.jd)} ${JALALI_MONTHS[j.jm - 1]}`;
}

/** The same with the day's nearer name first: «فردا، دوشنبه ۷ دی». Today is here only for what is still to come. */
function dayTitle(day: ForecastDay): string {
  if (day.offset === 0) return t.today.ahead.laterToday(DAY_START_HOUR);
  return day.offset === 1 ? `${t.today.ahead.tomorrow}${t.common.sep}${dayName(day.at)}` : dayName(day.at);
}

/**
 * «هفتهٔ پیشِ رو»: how many cards each of the next seven days brings, as things stand now
 * (flashcards/forecast.ts). A stalk a day, as tall as its cards: the reviews already scheduled in
 * full green, the new cards of read chapters lighter on top. A day picked tells what it is made of.
 */
export function WeekAhead({ now }: { now: number }) {
  const days = useReviewForecast(now);
  return <Surface className={styles.ahead}>{days ? <Week days={days} /> : null}</Surface>;
}

function Week({ days }: { days: readonly ForecastDay[] }) {
  const [picked, setPicked] = useState<number | null>(null);
  const total = days.reduce((n, day) => n + cardsOf(day), 0);
  const most = Math.max(FULL_DAY, ...days.map(cardsOf));
  const shown = days.find((day) => day.at === picked) ?? days.find((day) => day.offset === 1) ?? days[0];
  return (
    <>
      <div className={styles.aheadHead}>
        <IconTile icon="calendar-outline" size={46} />
        <div className="grow">
          <Text as="h2" variant="title" weight="bold">
            {t.today.ahead.title}
          </Text>
          {total > 0 ? (
            <Text as="p" variant="caption" color="muted" lines={1}>
              {t.today.ahead.range(days[0].offset === 0 ? t.today.ahead.today : t.today.ahead.tomorrow, dayName(days[days.length - 1].at))}
            </Text>
          ) : null}
        </div>
        {total > 0 ? (
          <div className={styles.total}>
            <Text variant="headline" weight="extrabold" color="primary">
              {faDigits(total)}
            </Text>
            <Text variant="label" weight="semibold" color="muted">
              {t.library.stats.cards}
            </Text>
          </div>
        ) : null}
      </div>
      {total > 0 ? (
        <>
          <div className={styles.stalks}>
            {days.map((day, i) => (
              <Stalk key={day.at} day={day} index={i} height={Math.max(LEAST_HEIGHT, (cardsOf(day) / most) * BAR_HEIGHT)} selected={day === shown} onPick={() => setPicked(day.at)} />
            ))}
          </div>
          <DayDetail day={shown} />
          <Text as="p" variant="caption" color="faint">
            {t.today.ahead.hint}
          </Text>
        </>
      ) : (
        <Text as="p" variant="label" color="muted">
          {t.today.ahead.empty}
        </Text>
      )}
    </>
  );
}

const madeOf = (day: ForecastDay) => [day.due > 0 ? t.today.ahead.reviews(day.due) : null, day.fresh > 0 ? t.today.ahead.fresh(day.fresh) : null].filter((part) => part !== null);

/** One day: its number, its stalk, and its name under it. `height` is in hundredths of the row. */
function Stalk({ day, index, height, selected, onPick }: { day: ForecastDay; index: number; height: number; selected: boolean; onPick: () => void }) {
  const cards = cardsOf(day);
  const exam = day.exams.length > 0;
  return (
    <button
      type="button"
      className={styles.stalkDay}
      aria-pressed={selected}
      aria-label={[dayTitle(day), exam ? t.today.ahead.exam : null, cards > 0 ? madeOf(day).join(t.common.sep) : t.today.ahead.free].filter(Boolean).join(t.common.sep)}
      onClick={onPick}
      onMouseEnter={onPick}>
      <span className={styles.plot} style={{ color: cards > 0 ? undefined : 'var(--text-faint)' }}>
        {faDigits(cards)}
        {cards > 0 ? (
          <span className={styles.stalk} style={{ height: `${height}%`, animationDelay: `${index * 45}ms` }}>
            {day.fresh > 0 ? <span style={{ flex: day.fresh, background: FRESH }} /> : null}
            {day.due > 0 ? <span style={{ flex: day.due, background: DUE }} /> : null}
          </span>
        ) : (
          <span className={styles.none} />
        )}
      </span>
      <span className={styles.dayName}>
        {t.today.weekdays[weekdayIndex(day.at)]}
        {exam ? <Icon name="flag" size={14} /> : <small>{faDigits(jalaliOfDayKey(dayKey(day.at)).jd)}</small>}
      </span>
    </button>
  );
}

/** The day picked, in words; the dots beside its parts are the key to the stalks' two greens. */
function DayDetail({ day }: { day: ForecastDay }) {
  const cards = cardsOf(day);
  const mark = day.exams.length > 0 ? t.today.ahead.exam : day.finalReview ? t.today.ahead.finalReview : null;
  return (
    <div className={styles.detail}>
      <div className={styles.detailHead}>
        <Text variant="label" weight="bold" lines={1} className="grow">
          {dayTitle(day)}
        </Text>
        {mark ? (
          <Pill tone="accent" size="sm">
            {mark}
          </Pill>
        ) : null}
        {cards > 0 ? (
          <Text variant="caption" color="muted">
            {t.today.about(reviewMinutes(cards))}
          </Text>
        ) : null}
      </div>
      {cards > 0 ? (
        <div className={styles.parts}>
          {day.due > 0 ? (
            <span>
              <i style={{ background: DUE }} />
              {t.today.ahead.reviews(day.due)}
            </span>
          ) : null}
          {day.fresh > 0 ? (
            <span>
              <i style={{ background: FRESH }} />
              {t.today.ahead.fresh(day.fresh)}
            </span>
          ) : null}
        </div>
      ) : (
        <Text variant="caption" color="muted">
          {t.today.ahead.free}
        </Text>
      )}
    </div>
  );
}
