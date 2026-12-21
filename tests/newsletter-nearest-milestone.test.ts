import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { resolveLiquid, buildContactPropertyValues } from '@/lib/newsletter/resolve';
import { parseChartRecordForEmail } from '@/lib/hd-chart/parse-for-email';
import { getNearestLargeCycle, getNextLargeCycle, LARGE_CYCLES } from '@/lib/returns';
import type { ChartRecord, Cycles } from '@/lib/types/chart';
import { EMAIL_FIELDS } from '@/lib/newsletter/email-fields';
import shawnsChartData from './fixtures/shawns-chart.json';

// Shawn's cycles: Saturn 2003, Uranus 2017, Chiron 2024-04-22, Second Saturn 2032-07-07.
const record = shawnsChartData[0] as unknown as { chart: ChartRecord };
const chart = parseChartRecordForEmail(record.chart);

const NOW = new Date('2026-10-02T12:00:00Z');

describe('getNearestLargeCycle', () => {
  const cycles: Cycles = {
    saturn: '2003-05-28T08:26:13Z',
    uranus: '2016-01-01T00:00:00Z',
    chiron: '2029-01-01T00:00:00Z', // ~2.25 years ahead
    secondSaturn: '2040-01-01T00:00:00Z',
  };

  it('is the next milestone when it is 3.5 years away or less', () => {
    expect(getNearestLargeCycle(cycles, NOW)?.bg5Name).toBe('50 Year');
  });

  it('is the most recent past milestone when the next is more than 3.5 years away', () => {
    const later = { ...cycles, chiron: '2030-05-01T00:00:00Z' }; // ~3.6 years ahead
    expect(getNearestLargeCycle(later, NOW)?.bg5Name).toBe('40 Year');
  });

  it('is the 30 Year before it, however far away (under 30)', () => {
    const young: Cycles = {
      saturn: '2045-01-01T00:00:00Z',
      uranus: '2056-01-01T00:00:00Z',
      chiron: '2066-01-01T00:00:00Z',
      secondSaturn: '2074-01-01T00:00:00Z',
    };
    expect(getNearestLargeCycle(young, NOW)?.bg5Name).toBe('30 Year');
  });

  it('is the 60 Year once every milestone has passed', () => {
    const old = { ...cycles, chiron: '2010-01-01T00:00:00Z', secondSaturn: '2020-01-01T00:00:00Z' };
    expect(getNearestLargeCycle(old, NOW)?.bg5Name).toBe('60 Year');
  });

  it('is null only with no cycles', () => {
    expect(getNearestLargeCycle(undefined, NOW)).toBeNull();
  });
});

describe('nearest milestone conditions', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  const render = (condition: string) =>
    resolveLiquid(`{% if ${condition} %}YES{% else %}NO{% endif %}`, { chart });

  it('match the past milestone while the next is more than 3.5 years away', async () => {
    vi.setSystemTime(NOW); // Second Saturn Return is ~5.8 years ahead
    expect(await render('nearest_milestone == "50 Year"')).toBe('YES');
    expect(await render('nearest_milestone_timing == "past"')).toBe('YES');
    expect(await render('nearest_milestone_timing == "upcoming"')).toBe('NO');
  });

  it('match the next milestone once it is 3.5 years away or less', async () => {
    vi.setSystemTime(new Date('2029-06-01T00:00:00Z')); // Second Saturn Return ~3.1 years ahead
    expect(await render('nearest_milestone == "60 Year"')).toBe('YES');
    expect(await render('nearest_milestone_timing == "upcoming"')).toBe('YES');
  });

  it('are not shared contact properties (a broadcast gets them per issue, as of the send)', () => {
    vi.setSystemTime(NOW);
    expect(buildContactPropertyValues(chart)).not.toHaveProperty('nearest_milestone');
  });
});

describe('time to the nearest milestone', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('is the time since it when the nearest is past', async () => {
    vi.setSystemTime(NOW); // Chiron Return was 2024-04-22
    expect(await resolveLiquid('{{ time_to_nearest_milestone }}', { chart })).toBe('2 years, 5 months');
  });

  it('is the time until it when the nearest is upcoming', async () => {
    vi.setSystemTime(new Date('2029-06-01T00:00:00Z')); // Second Saturn Return is 2032-07-07
    expect(await resolveLiquid('{{ time_to_nearest_milestone }}', { chart })).toBe('3 years, 1 month');
  });
});

describe('nearest milestone fields in the editor', () => {
  const field = (key: string) => EMAIL_FIELDS.find(f => f.key === key);

  it('offer each BG5 milestone name', () => {
    expect(field('nearest_milestone')?.values).toEqual(LARGE_CYCLES.map(c => c.bg5Name));
  });

  it('offer upcoming and past for the timing', () => {
    expect(field('nearest_milestone_timing')?.values).toEqual(['upcoming', 'past']);
  });

  it('offer the time to the nearest milestone', () => {
    expect(field('time_to_nearest_milestone')).toBeDefined();
    expect(field('time_to_next_milestone_approx')?.label).toBe('Time to Next Milestone (approx.)');
    expect(field('time_to_nearest_milestone_approx')).toBeUndefined();
  });
});

describe('the next milestone', () => {
  const cycles: Cycles = {
    saturn: '2003-05-28T08:26:13Z',
    uranus: '2016-01-01T00:00:00Z',
    chiron: '2030-05-01T00:00:00Z', // ~3.6 years ahead: not the nearest, still the next
    secondSaturn: '2040-01-01T00:00:00Z',
  };

  it('is the first one still ahead, however far away', () => {
    expect(getNextLargeCycle(cycles, NOW)?.bg5Name).toBe('50 Year');
    expect(getNearestLargeCycle(cycles, NOW)?.bg5Name).toBe('40 Year');
  });

  it('is null once every milestone has passed, or with no cycles', () => {
    const old = { ...cycles, chiron: '2010-01-01T00:00:00Z', secondSaturn: '2020-01-01T00:00:00Z' };
    expect(getNextLargeCycle(old, NOW)).toBeNull();
    expect(getNextLargeCycle(undefined, NOW)).toBeNull();
  });

  describe('approximate time to it', () => {
    beforeEach(() => { vi.useFakeTimers(); });
    afterEach(() => { vi.useRealTimers(); });

    it('is the time until the next one, even when the nearest is past', async () => {
      vi.setSystemTime(NOW); // Chiron Return (past) is nearest; Second Saturn Return 2032-07-07 is next
      expect(await resolveLiquid('{{ time_to_next_milestone_approx }}', { chart })).toBe('just under 6 years');
      vi.setSystemTime(new Date('2029-06-01T00:00:00Z'));
      expect(await resolveLiquid('{{ time_to_next_milestone_approx }}', { chart })).toBe('just over 3 years');
    });

    it('is blank once every milestone has passed', async () => {
      vi.setSystemTime(new Date('2033-01-01T00:00:00Z'));
      expect(await resolveLiquid('{{ time_to_next_milestone_approx }}', { chart })).toBe('');
    });
  });
});
