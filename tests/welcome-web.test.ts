import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { ChartRecord } from '@/lib/types/chart';
import type { Subscriber } from '@/lib/types/subscriber';
import shawnsChartData from './fixtures/shawns-chart.json';

vi.mock('@/lib/db', () => ({ getSubscriberById: vi.fn() }));

import { getSubscriberById } from '@/lib/db';
import {
  WELCOME_WEB_COPY,
  getWelcomeWebEntries,
  parseWelcomeStep,
  renderWelcomeWebHtml,
  resolveWelcomeReader,
  welcomeWebPath,
} from '@/lib/email/welcome-web';

const ID = '11111111-2222-3333-4444-555555555555';
const CHART = (shawnsChartData[0] as unknown as { chart: ChartRecord }).chart;

function subscriber(overrides: Partial<Subscriber> = {}): Subscriber {
  return {
    id: ID,
    first_name: 'Pat',
    last_name: null,
    chart: CHART,
    email_status: 'active',
    ...overrides,
  } as Subscriber;
}

describe('welcomeWebPath', () => {
  it('is the welcome page under the newsletter', () => {
    expect(welcomeWebPath(2)).toBe('/newsletter/welcome/2');
  });
});

describe('getWelcomeWebEntries', () => {
  it('lists the three welcome emails with their subjects and descriptions', () => {
    expect(getWelcomeWebEntries()).toEqual([
      {
        step: 1,
        title: 'The chart you asked for, and what it shows',
        description:
          "The pattern in your design you'll recognize right away, and why it isn't a flaw.",
        path: '/newsletter/welcome/1',
      },
      {
        step: 2,
        title: 'The advice that was never for you',
        description:
          'Why good advice so often fails you, and the decision-making strategy that works for your design.',
        path: '/newsletter/welcome/2',
      },
      {
        step: 3,
        title: 'Are you in the flow?',
        description:
          "A ten-second check that tells you whether you're working with your design or against it.",
        path: '/newsletter/welcome/3',
      },
    ]);
  });

  it('heads the library section with "Start here"', () => {
    expect(WELCOME_WEB_COPY.heading).toBe('Start here');
  });
});

describe('parseWelcomeStep', () => {
  it.each([
    ['1', 1],
    ['3', 3],
  ])('accepts %s', (raw, step) => {
    expect(parseWelcomeStep(raw)).toBe(step);
  });

  it.each(['0', '4', 'abc', '2.5', '02', '', '-1'])('rejects %j', (raw) => {
    expect(parseWelcomeStep(raw)).toBeNull();
  });
});

describe('resolveWelcomeReader', () => {
  beforeEach(() => vi.mocked(getSubscriberById).mockReset());

  it('is locked without an id', async () => {
    expect(await resolveWelcomeReader(null)).toEqual({ kind: 'locked' });
    expect(getSubscriberById).not.toHaveBeenCalled();
  });

  it('is locked when no subscriber matches', async () => {
    vi.mocked(getSubscriberById).mockResolvedValue(null);
    expect(await resolveWelcomeReader(ID)).toEqual({ kind: 'locked' });
  });

  it('is locked when the subscriber has no chart', async () => {
    vi.mocked(getSubscriberById).mockResolvedValue(
      subscriber({ chart: null as unknown as ChartRecord }),
    );
    expect(await resolveWelcomeReader(ID)).toEqual({ kind: 'locked' });
  });

  it('is personal for a subscriber with a chart', async () => {
    vi.mocked(getSubscriberById).mockResolvedValue(subscriber());
    const reader = await resolveWelcomeReader(ID);
    expect(reader.kind).toBe('personal');
    if (reader.kind !== 'personal') return;
    expect(reader.subscriber.id).toBe(ID);
    expect(reader.chart.careerDesign).toBeTruthy();
    expect(reader.unsubscribed).toBe(false);
  });

  it('flags an unsubscribed reader, who still sees their emails', async () => {
    vi.mocked(getSubscriberById).mockResolvedValue(subscriber({ email_status: 'unsubscribed' }));
    const reader = await resolveWelcomeReader(ID);
    expect(reader).toMatchObject({ kind: 'personal', unsubscribed: true });
  });
});

describe('renderWelcomeWebHtml', () => {
  const reader = async () => {
    vi.mocked(getSubscriberById).mockResolvedValue(subscriber());
    const r = await resolveWelcomeReader(ID);
    if (r.kind !== 'personal') throw new Error('expected a personal reader');
    return r;
  };

  it('is a fragment, not a whole document', async () => {
    const html = await renderWelcomeWebHtml(2, await reader());
    expect(html).not.toContain('<!DOCTYPE');
    expect(html).not.toContain('<html');
    expect(html).toContain('headshot');
  });

  // Next's compiler drops the space after an inline element; renderEmail()
  // restores it, so the web page goes through the same step as every email.
  it('keeps the space after inline elements, as emails do', async () => {
    const html = await renderWelcomeWebHtml(2, await reader());
    expect(html).toContain('<em>avoid</em>&nbsp;doing');
    expect(html).toMatch(/>Email me<\/a>&nbsp;and ask about it/);
  });

  it('links Welcome 1 to the reader\'s chart without UTMs', async () => {
    const html = await renderWelcomeWebHtml(1, await reader());
    expect(html).toContain(`href="/see-your-design/${ID}"`);
    expect(html).not.toContain('utm_');
  });
});
