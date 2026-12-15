import { describe, it, expect } from 'vitest';
import { getYearlyCycle, YEARLY_CYCLE_PHASES } from '@/lib/yearly-cycle';
import type { BirthTime } from '@/lib/types/chart';

// Shawn: born 1974-04-07 16:00 CDT (UTC-5); Design 1974-01-10 07:06 UTC = Jan 10, 02:06 local.
// So each year: Design date Jan 10, birthday Apr 7.
const shawn = {
  utc: '1974-04-07T21:00:00Z',
  design: '1974-01-10T07:06:35Z',
  timezone: { id: 'America/Chicago', name: 'CDT', offset: -5 },
} as BirthTime;

// Noon in the reader's zone on a calendar day
const noonCentral = (day: string) => new Date(`${day}T17:00:00Z`);

describe('getYearlyCycle', () => {
  it('is Other the day before the month before Design', () => {
    expect(getYearlyCycle(shawn, noonCentral('2026-12-09'))).toEqual({
      phase: YEARLY_CYCLE_PHASES.other,
      days: 119,
      time: '3 months, 29 days',
    });
  });

  it('is the month before Design from one calendar month before it', () => {
    expect(getYearlyCycle(shawn, noonCentral('2026-12-10'))).toEqual({
      phase: YEARLY_CYCLE_PHASES.monthBeforeDesign,
      days: 118,
      time: '3 months, 28 days',
    });
  });

  it('is Design to birthday from the Design date', () => {
    expect(getYearlyCycle(shawn, noonCentral('2027-01-10'))).toEqual({
      phase: YEARLY_CYCLE_PHASES.designToBirthday,
      days: 87,
      time: '2 months, 28 days',
    });
  });

  it('is Design to birthday the day before the birthday', () => {
    expect(getYearlyCycle(shawn, noonCentral('2027-04-06'))).toEqual({
      phase: YEARLY_CYCLE_PHASES.designToBirthday,
      days: 1,
      time: '1 day',
    });
  });

  it('is the month after the birthday from the birthday, counting days since', () => {
    expect(getYearlyCycle(shawn, noonCentral('2027-04-07'))).toEqual({
      phase: YEARLY_CYCLE_PHASES.monthAfterBirthday,
      days: 0,
      time: '0 days',
    });
    expect(getYearlyCycle(shawn, noonCentral('2027-05-06'))).toEqual({
      phase: YEARLY_CYCLE_PHASES.monthAfterBirthday,
      days: 29,
      time: '29 days',
    });
  });

  it('is Other one calendar month after the birthday, counting days to the next one', () => {
    expect(getYearlyCycle(shawn, noonCentral('2027-05-07'))).toEqual({
      phase: YEARLY_CYCLE_PHASES.other,
      days: 336,
      time: '11 months',
    });
  });

  it('counts calendar days in the birth time zone, not UTC', () => {
    // 2027-04-08 03:00 UTC is still Apr 7, 22:00 in UTC-5: the birthday
    expect(getYearlyCycle(shawn, new Date('2027-04-08T03:00:00Z'))?.phase)
      .toBe(YEARLY_CYCLE_PHASES.monthAfterBirthday);
    // 2027-04-07 03:00 UTC is Apr 6, 22:00 in UTC-5: the day before
    expect(getYearlyCycle(shawn, new Date('2027-04-07T03:00:00Z'))).toEqual({
      phase: YEARLY_CYCLE_PHASES.designToBirthday,
      days: 1,
      time: '1 day',
    });
  });

  it('uses the local birth date when it differs from the UTC date', () => {
    // 1990-03-01 03:00 UTC is Feb 28, 21:00 in UTC-6
    const evening = {
      utc: '1990-03-01T03:00:00Z',
      design: '1989-12-01T03:00:00Z',
      timezone: { id: 'America/Chicago', name: 'CST', offset: -6 },
    } as BirthTime;
    expect(getYearlyCycle(evening, new Date('2027-02-28T18:00:00Z'))).toMatchObject({
      phase: YEARLY_CYCLE_PHASES.monthAfterBirthday,
      days: 0,
      time: '0 days',
    });
  });

  it('finds the Design date in the year before for an early-January birthday', () => {
    // Born Jan 10; Design about Oct 12 the year before
    const january = {
      utc: '1990-01-10T18:00:00Z',
      design: '1989-10-12T18:00:00Z',
      timezone: { id: 'UTC', name: 'UTC', offset: 0 },
    } as BirthTime;
    expect(getYearlyCycle(january, new Date('2026-10-12T12:00:00Z'))).toEqual({
      phase: YEARLY_CYCLE_PHASES.designToBirthday,
      days: 90,
      time: '2 months, 29 days',
    });
    expect(getYearlyCycle(january, new Date('2026-09-12T12:00:00Z'))?.phase)
      .toBe(YEARLY_CYCLE_PHASES.monthBeforeDesign);
  });

  it('keeps a Feb 29 birthday on Feb 28 in other years', () => {
    const leap = {
      utc: '2000-02-29T12:00:00Z',
      design: '1999-12-01T12:00:00Z',
      timezone: { id: 'UTC', name: 'UTC', offset: 0 },
    } as BirthTime;
    expect(getYearlyCycle(leap, new Date('2027-02-28T12:00:00Z'))).toEqual({
      phase: YEARLY_CYCLE_PHASES.monthAfterBirthday,
      days: 0,
      time: '0 days',
    });
  });

  it('says whole calendar months, then days', () => {
    // Apr 7 to the same day: 0 days; Jan 31 → clamps like the month boundaries
    expect(getYearlyCycle(shawn, noonCentral('2027-03-07'))?.time).toBe('1 month');
    expect(getYearlyCycle(shawn, noonCentral('2027-03-06'))?.time).toBe('1 month, 1 day');
    expect(getYearlyCycle(shawn, noonCentral('2027-02-07'))?.time).toBe('2 months');
  });

  it('is null without valid birth times', () => {
    expect(getYearlyCycle(null, new Date())).toBeNull();
    expect(getYearlyCycle({ ...shawn, design: 'nonsense' }, new Date())).toBeNull();
  });
});
