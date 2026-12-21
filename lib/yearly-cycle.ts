import type { BirthTime } from '@/lib/types/chart';

/**
 * Where a person is in their yearly cycle, as the newsletter's `yearly_cycle`
 * condition values. The Design date (anniversary of the Design moment) falls
 * about 88 days before the birthday.
 */
export const YEARLY_CYCLE_PHASES = {
  /** From one calendar month before the Design date, up to the day before it */
  monthBeforeDesign: 'Month before Design',
  /** From the Design date up to the day before the birthday */
  designToBirthday: 'Design to birthday',
  /** From the birthday up to the day before the same date a month later */
  monthAfterBirthday: 'Month after birthday',
  /** The rest of the year */
  other: 'Other',
} as const;

export type YearlyCyclePhase = typeof YEARLY_CYCLE_PHASES[keyof typeof YEARLY_CYCLE_PHASES];

export interface YearlyCycle {
  phase: YearlyCyclePhase;
  /**
   * Whole days since the birthday in the month after it; otherwise whole days
   * until the next birthday.
   */
  days: number;
  /** The same span in whole calendar months, then days: "4 months, 3 days", "24 days", "0 days" */
  time: string;
}

const MS_PER_HOUR = 60 * 60 * 1000;
const MS_PER_DAY = 24 * MS_PER_HOUR;

/** A calendar day, as a UTC-midnight Date (only its year/month/day matter). */
type Day = Date;

/** The calendar day of `instant` at a fixed UTC offset in hours. */
export function dayAt(instant: Date, offsetHours: number): Day {
  const shifted = new Date(instant.getTime() + offsetHours * MS_PER_HOUR);
  return new Date(Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth(), shifted.getUTCDate()));
}

/**
 * The given month and day in `year`, kept in that month: a day past the
 * month's end becomes its last day (Feb 29 → Feb 28, Jan 31 + 1 month → Feb 28).
 */
function dayIn(year: number, month: number, day: number): Day {
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, month, Math.min(day, lastDay)));
}

/** The anniversary of `origin` in `year`. */
export function anniversary(origin: Day, year: number): Day {
  return dayIn(year, origin.getUTCMonth(), origin.getUTCDate());
}

/** The same day of the month `months` calendar months away (clamped to the month's end). */
function addMonths(day: Day, months: number): Day {
  return dayIn(day.getUTCFullYear(), day.getUTCMonth() + months, day.getUTCDate());
}

function daysBetween(from: Day, to: Day): number {
  return Math.round((to.getTime() - from.getTime()) / MS_PER_DAY);
}

const plural = (n: number, unit: string) => `${n} ${unit}${n === 1 ? '' : 's'}`;

/** "4 months, 3 days" from `from` to a later day: whole calendar months, then the days left. */
function monthsAndDays(from: Day, to: Day): string {
  let months = (to.getUTCFullYear() - from.getUTCFullYear()) * 12 + to.getUTCMonth() - from.getUTCMonth();
  if (addMonths(from, months) > to) months--;
  const days = daysBetween(addMonths(from, months), to);
  if (months === 0) return plural(days, 'day');
  return days === 0 ? plural(months, 'month') : `${plural(months, 'month')}, ${plural(days, 'day')}`;
}

/**
 * The person's yearly-cycle phase on the calendar day of `asOf`, with the days
 * to or from their birthday. Calendar days are counted at the birth time
 * zone's offset (the best guess at where they live), for the birthday, the
 * Design date and `asOf` alike. Null without a valid birth and Design time.
 */
export function getYearlyCycle(birthTime: BirthTime | null | undefined, asOf: Date): YearlyCycle | null {
  const birthInstant = new Date(birthTime?.utc ?? '');
  const designInstant = new Date(birthTime?.design ?? '');
  if (isNaN(birthInstant.getTime()) || isNaN(designInstant.getTime())) return null;

  const offset = birthTime?.timezone?.offset ?? 0;
  const birth = dayAt(birthInstant, offset);
  const design = dayAt(designInstant, offset);
  const today = dayAt(asOf, offset);
  const year = today.getUTCFullYear();

  // The most recent birthday on or before today
  let lastBirthday = anniversary(birth, year);
  if (lastBirthday > today) lastBirthday = anniversary(birth, year - 1);

  if (today < addMonths(lastBirthday, 1)) {
    return {
      phase: YEARLY_CYCLE_PHASES.monthAfterBirthday,
      days: daysBetween(lastBirthday, today),
      time: monthsAndDays(lastBirthday, today),
    };
  }

  const nextBirthday = anniversary(birth, lastBirthday.getUTCFullYear() + 1);
  // The Design date before that birthday: in its year, or the year before for
  // a birthday early in the year
  let designDate = anniversary(design, nextBirthday.getUTCFullYear());
  if (designDate >= nextBirthday) designDate = anniversary(design, nextBirthday.getUTCFullYear() - 1);

  const untilBirthday = { days: daysBetween(today, nextBirthday), time: monthsAndDays(today, nextBirthday) };
  if (today >= designDate) return { phase: YEARLY_CYCLE_PHASES.designToBirthday, ...untilBirthday };
  if (today >= addMonths(designDate, -1)) return { phase: YEARLY_CYCLE_PHASES.monthBeforeDesign, ...untilBirthday };
  return { phase: YEARLY_CYCLE_PHASES.other, ...untilBirthday };
}
