import { describe, it, expect, vi } from 'vitest';
import type { RawNewsletterIssue } from '@/lib/newsletter/loader';
import type { ChartRecord } from '@/lib/types/chart';
import shawnsChartData from './fixtures/shawns-chart.json';

vi.mock('@/lib/newsletter/loader', () => ({ loadNewsletterIssue: vi.fn() }));
vi.mock('@/lib/resend/contacts', () => ({
  getResendClient: vi.fn(),
  ensureNeonIdProperty: vi.fn(),
  ensureChartContactProperties: vi.fn(),
}));
vi.mock('@/lib/db', () => ({ upsertContactSyncState: vi.fn() }));

import { loadNewsletterIssue } from '@/lib/newsletter/loader';
import { broadcastPostscripts, postscriptProperties, resolvePostscripts } from '@/lib/newsletter/postscripts';
import { parseChartRecordForEmail } from '@/lib/hd-chart/parse-for-email';
import { renderNewsletterForBroadcastWithHtml } from '@/lib/resend/broadcasts';

const chart = parseChartRecordForEmail((shawnsChartData[0] as unknown as { chart: ChartRecord }).chart);
const MAY_1 = new Date('2027-05-01T17:00:00Z'); // 24 days after Shawn's birthday

describe('postscripts with variables', () => {
  it('are resolved for one reader, as of the given time', async () => {
    const ps = await resolvePostscripts(
      ['  Plain one  ', 'Hi {{ first_name }}, {{ days_from_birthday }} days since your birthday.'],
      { chart, firstName: 'Shawn', asOf: MAY_1 },
    );
    expect(ps).toEqual(['Plain one', 'Hi Shawn, 24 days since your birthday.']);
  });

  it('resolve a name without a chart', async () => {
    expect(await resolvePostscripts(["Hi {{ first_name | default: 'there' }}"], { firstName: 'Pat' }))
      .toEqual(['Hi Pat']);
  });

  it('leave {{firstName}}-style placeholders for the variable step', async () => {
    expect(await resolvePostscripts(['Hi {{firstName}}'], { chart, firstName: 'Shawn' }))
      .toEqual(['Hi {{firstName}}']);
  });

  it('become a property of the issue each, in a broadcast', () => {
    expect(broadcastPostscripts(['Plain', 'Hi {{ first_name }}'], 7, 1))
      .toEqual(['Plain', '{{{contact.n1_07_ps2}}}']);
    expect(postscriptProperties(['Plain', 'Hi {{ first_name }}'], 7, 1))
      .toEqual([{ propertyKey: 'n1_07_ps2', source: 'Hi {{ first_name }}' }]);
  });

  it('are left as properties in the broadcast HTML', async () => {
    vi.mocked(loadNewsletterIssue).mockResolvedValue({
      number: 7,
      newsletterId: 1,
      subject: 'Hello',
      preview: '',
      slug: null,
      description: '',
      oldSlugs: [],
      rawPs: ['Plain {{firstName}}', '{{ days_from_birthday }} days'],
      bodyJson: {},
      bodyHtml: '<p>hi</p>',
      liquidSectionMap: null,
      oneOff: false,
      updatedAt: '2026-10-20T00:00:00.000Z',
      createdAt: '2026-10-20T00:00:00.000Z',
    } satisfies RawNewsletterIssue);
    const doc = '<html><head></head><body><table><tr><td><p>hi</p></td></tr></table></body></html>';
    const { html } = await renderNewsletterForBroadcastWithHtml(7, doc);
    expect(html).toContain('P.S. Plain {{{FIRST_NAME|there}}}');
    expect(html).toContain('P.P.S. {{{contact.n1_07_ps2}}}');
  });
});
