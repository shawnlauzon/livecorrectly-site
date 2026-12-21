import type { ChartRecord, Cycles } from '@/lib/types/chart';

/** A solar return this many months out (or sooner) counts as "coming up". */
export const SOLAR_WINDOW_MONTHS = 3;

/** A large cycle this many months away, before or after now, counts as "near" (3.5 years). */
export const LARGE_CYCLE_WINDOW_MONTHS = 42;

/**
 * The once-in-a-lifetime transits the engine reports in `chart.cycles`, in age
 * order. `name` is the Human Design term; `bg5Name` the BG5 term.
 */
export const LARGE_CYCLES: { key: keyof Cycles; name: string; bg5Name: string }[] = [
  { key: 'saturn', name: 'Saturn Return', bg5Name: '30 Year' },
  { key: 'uranus', name: 'Uranus Opposition', bg5Name: '40 Year' },
  { key: 'chiron', name: 'Chiron Return', bg5Name: '50 Year' },
  { key: 'secondSaturn', name: 'Second Saturn Return', bg5Name: '60 Year' },
];

export interface CycleDate {
  /** Human Design name, e.g. "Saturn Return" */
  name: string;
  /** BG5 name, e.g. "30 Year" */
  bg5Name: string;
  date: Date;
}

/** Next anniversary (UTC month/day) of the given timestamp strictly after `now`. */
export function getNextAnnualReturn(isoTimestamp: string, now: Date = new Date()): Date {
  const origin = new Date(isoTimestamp);
  const thisYear = now.getUTCFullYear();
  const candidate = new Date(
    Date.UTC(thisYear, origin.getUTCMonth(), origin.getUTCDate()),
  );
  if (candidate <= now) {
    candidate.setUTCFullYear(thisYear + 1);
  }
  return candidate;
}

/** All large-cycle dates in the chart, past and future, skipping missing/invalid values. */
export function getLargeCycleDates(chart: ChartRecord | null | undefined): CycleDate[] {
  return getCycleDates(chart?.chart?.cycles);
}

function getCycleDates(cycles: Cycles | null | undefined): CycleDate[] {
  if (!cycles) return [];

  const result: CycleDate[] = [];
  for (const { key, name, bg5Name } of LARGE_CYCLES) {
    const value = cycles[key];
    if (!value) continue;
    const date = new Date(value);
    if (!isNaN(date.getTime())) result.push({ name, bg5Name, date });
  }
  return result;
}

/** Next solar return if it falls within `months` of `now`, else null. */
export function getUpcomingSolarReturn(
  chart: ChartRecord | null | undefined,
  now: Date = new Date(),
  months: number = SOLAR_WINDOW_MONTHS,
): Date | null {
  const birthUtc = chart?.meta?.birthData?.time?.utc;
  if (!birthUtc || isNaN(new Date(birthUtc).getTime())) return null;

  const next = getNextAnnualReturn(birthUtc, now);
  return next <= addUtcMonths(now, months) ? next : null;
}

function addUtcMonths(date: Date, months: number): Date {
  const result = new Date(date);
  result.setUTCMonth(result.getUTCMonth() + months);
  return result;
}

/** Large cycles within `months` of `now`, past or future, in date order. */
export function getNearbyLargeCycles(
  chart: ChartRecord | null | undefined,
  now: Date = new Date(),
  months: number = LARGE_CYCLE_WINDOW_MONTHS,
): CycleDate[] {
  const start = addUtcMonths(now, -months);
  const end = addUtcMonths(now, months);
  return getLargeCycleDates(chart)
    .filter(({ date }) => date >= start && date <= end)
    .sort((a, b) => a.date.getTime() - b.date.getTime());
}

/** The first large cycle after `now`, however far off; null once every one has passed (or with no cycle dates). */
export function getNextLargeCycle(cycles: Cycles | null | undefined, now: Date = new Date()): CycleDate | null {
  return getCycleDates(cycles)
    .sort((a, b) => a.date.getTime() - b.date.getTime())
    .find(({ date }) => date > now) ?? null;
}

/**
 * The large cycle a person is "in": the next one once it is `months` away or
 * less, otherwise the most recent past one. Before the first cycle that is the
 * first cycle, however far off; after the last, the last. Null only when the
 * chart has no cycle dates.
 */
export function getNearestLargeCycle(
  cycles: Cycles | null | undefined,
  now: Date = new Date(),
  months: number = LARGE_CYCLE_WINDOW_MONTHS,
): CycleDate | null {
  const dates = getCycleDates(cycles).sort((a, b) => a.date.getTime() - b.date.getTime());
  const next = dates.find(({ date }) => date > now);
  const previous = dates.filter(({ date }) => date <= now).at(-1);
  if (next && (!previous || next.date <= addUtcMonths(now, months))) return next;
  return previous ?? null;
}

/** "Mar 5, 2027" — UTC so the calendar day matches the engine's timestamp. */
export function formatReturnDate(date: Date): string {
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

/** Average days in a year. */
export const DAYS_PER_YEAR = 365.25;

/** Average days in a month (365.25 / 12). */
export const DAYS_PER_MONTH = DAYS_PER_YEAR / 12;

/**
 * "2 years, 5 months" / "4 months" / "28 days" between now and `date`, either
 * direction, rounded to the nearest month (or day, under a month); '' when under half a day.
 */
export function formatDuration(date: Date, now: Date = new Date()): string {
  const days = Math.abs(date.getTime() - now.getTime()) / (1000 * 60 * 60 * 24);

  if (days < DAYS_PER_MONTH) {
    const wholeDays = Math.round(days);
    return wholeDays > 0 ? `${wholeDays} ${wholeDays === 1 ? 'day' : 'days'}` : '';
  }

  const totalMonths = Math.round(days / DAYS_PER_MONTH);
  const years = Math.floor(totalMonths / 12);
  const months = totalMonths % 12;

  const parts: string[] = [];
  if (years > 0) parts.push(`${years} ${years === 1 ? 'year' : 'years'}`);
  if (months > 0) parts.push(`${months} ${months === 1 ? 'month' : 'months'}`);
  return parts.join(', ');
}

/** From this share of a month (about 26 days) the approximate time is in months, and of a year (about 10 months) in years */
const APPROX_SCALE_FROM = 0.85;
/** Within this share of a unit of the rounded amount it's "about"; further off, "just under" or "just over" */
const APPROX_ABOUT_WITHIN = 0.05;

function approxYears(years: number): string {
  const whole = Math.floor(years);
  const half = years % 1 !== 0;
  if (whole === 1) return half ? 'a year and a half' : 'a year';
  return half ? `${whole} and a half years` : `${whole} years`;
}

/**
 * The time between now and `date` on one scale, with a modifier: "12 days",
 * "just under a month", "about 5 months", "just under a year",
 * "about a year and a half", "just over 3 years". Either direction; '' when
 * under half a day. Days are exact. Months round to the nearest month and
 * years to the nearest half year; "about" when within 5% of a unit of that,
 * otherwise "just under" or "just over".
 */
export function formatApproxDuration(date: Date, now: Date = new Date()): string {
  const days = Math.abs(date.getTime() - now.getTime()) / (1000 * 60 * 60 * 24);
  const years = days / DAYS_PER_YEAR;
  const months = days / DAYS_PER_MONTH;

  let amount: number;
  let rounded: number;
  let words: string;
  if (years >= APPROX_SCALE_FROM) {
    amount = years;
    rounded = Math.round(years * 2) / 2;
    words = approxYears(rounded);
  } else if (months >= APPROX_SCALE_FROM) {
    amount = months;
    rounded = Math.round(months);
    words = rounded === 1 ? 'a month' : `${rounded} months`;
  } else {
    const wholeDays = Math.round(days);
    return wholeDays > 0 ? `${wholeDays} ${wholeDays === 1 ? 'day' : 'days'}` : '';
  }

  const off = amount - rounded;
  const modifier = Math.abs(off) <= APPROX_ABOUT_WITHIN ? 'about' : off < 0 ? 'just under' : 'just over';
  return `${modifier} ${words}`;
}

/** "in 1 year, 2 months" / "3 months ago" / "today". */
export function formatRelativeDate(date: Date, now: Date = new Date()): string {
  const label = formatDuration(date, now);
  if (!label) return 'today';
  return date < now ? `${label} ago` : `in ${label}`;
}
