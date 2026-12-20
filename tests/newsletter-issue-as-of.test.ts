import { describe, it, expect, vi } from 'vitest';
import type { RawNewsletterIssue } from '@/lib/newsletter/loader';
import type { ChartRecord } from '@/lib/types/chart';
import shawnsChartData from './fixtures/shawns-chart.json';

vi.mock('@/lib/newsletter/loader', () => ({ loadNewsletterIssue: vi.fn() }));

import { loadNewsletterIssue } from '@/lib/newsletter/loader';
import { getNewsletterIssue } from '@/lib/newsletter/email-loader';
import { parseChartRecordForEmail } from '@/lib/hd-chart/parse-for-email';

const chart = parseChartRecordForEmail((shawnsChartData[0] as unknown as { chart: ChartRecord }).chart);

describe('a newsletter issue for one subscriber (individually scheduled emails)', () => {
  it('works out the yearly cycle as of the given time', async () => {
    vi.mocked(loadNewsletterIssue).mockResolvedValue({
      number: 6,
      newsletterId: 1,
      subject: 'Hello',
      preview: '',
      slug: null,
      description: '',
      oldSlugs: [],
      rawPs: ['{{ first_name }}, {{ yearly_cycle }}'],
      bodyJson: {},
      bodyHtml: '<p>{{ yearly_cycle }}, {{ time_from_birthday }}</p>',
      liquidSectionMap: null,
      oneOff: false,
      leadMagnet: false,
      landingPitch: '',
      updatedAt: '2026-10-20T00:00:00.000Z',
      createdAt: '2026-10-20T00:00:00.000Z',
    } satisfies RawNewsletterIssue);

    // Shawn's birthday is Apr 7; May 1 is 24 days after it
    const issue = await getNewsletterIssue(6, 'Shawn', chart, 'sub-9', null, new Date('2027-05-01T17:00:00Z'));
    expect(issue?.bodyHtml).toContain('Month after birthday, 24 days');
    expect(issue?.ps).toEqual(['Shawn, Month after birthday']);
  });

  it('resolves the name in postscripts without a chart', async () => {
    const issue = await getNewsletterIssue(6, 'Pat', null, 'sub-9');
    expect(issue?.ps).toEqual(['Pat, ']);
  });
});
