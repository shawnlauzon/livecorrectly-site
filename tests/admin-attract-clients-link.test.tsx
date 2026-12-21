// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import type { ChartRecord } from '@/lib/types/chart';
import shawnsFixture from './fixtures/shawns-chart.json';

const { push } = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push, replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

// A chart marked view 999 can't be worked out, like a broken stored chart
vi.mock('@/lib/hd-chart/client-facts', async (importOriginal) => {
  const real = await importOriginal<typeof import('@/lib/hd-chart/client-facts')>();
  return {
    ...real,
    attractClientsTitle: (chart: { view: number }) => {
      if (chart.view === 999) throw new Error('broken chart');
      return real.attractClientsTitle(chart as never);
    },
  };
});

import AdminPage from '@/app/admin/page';
import { setAdminPassword } from '@/lib/admin-client-auth';
import { attractClientsHref } from '@/lib/newsletter/lead-magnet';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const GOOD = '11111111-1111-4111-8111-111111111111';
const BROKEN = '22222222-2222-4222-8222-222222222222';
const chartRecord = (shawnsFixture as unknown as Array<{ chart: ChartRecord }>)[0].chart;

const subscriber = (id: string, firstName: string, chart: ChartRecord) => ({
  id,
  email: `${firstName.toLowerCase()}@example.com`,
  first_name: firstName,
  last_name: null,
  birth_input: { date: '1990-01-01', time: '12:00', timeUnknown: false, city: 'Austin', country: 'US' },
  chart,
  next_step: 4,
  welcome_resend_step: null,
  email_status: 'active',
  email_status_at: null,
  unsub_token: '33333333-3333-4333-8333-333333333333',
  created_at: '2026-12-01T00:00:00Z',
  utm_source: null,
  utm_medium: null,
  utm_campaign: null,
  page: 'design',
  austin_local: null,
});

let container: HTMLDivElement;
let root: Root;
let consoleError: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  // The broken chart below logs on every render; keep test output clean
  consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
  setAdminPassword('test');
  push.mockClear();
  const subscribers = [
    subscriber(GOOD, 'Pat', chartRecord),
    subscriber(BROKEN, 'Sam', { ...chartRecord, chart: { ...chartRecord.chart, view: 999 } }),
  ];
  // Only the subscriber list answers; every other admin request fails, so its panel stays empty
  vi.stubGlobal('fetch', vi.fn(async (url: string) => url === '/api/admin/subscribers'
    ? new Response(JSON.stringify({ subscribers, engagement: {}, unsubFrom: {} }))
    : new Response('{}', { status: 500 })));
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  localStorage.clear();
});

const render = async () => {
  await act(async () => root.render(<AdminPage />));
  await act(async () => {});
};
const linkFor = (id: string) => container.querySelector<HTMLAnchorElement>(`a[href="${attractClientsHref(id)}"]`);

describe('attract-clients links on /admin', () => {
  it('builds the address from the slug, as an admin preview', () => {
    expect(attractClientsHref(GOOD)).toBe(`/attract-clients?s=${GOOD}&preview=true`);
  });

  it('gives each subscriber with a chart a link with their title, in a new tab', async () => {
    await render();
    const link = linkFor(GOOD)!;
    expect(link).not.toBeNull();
    expect(link.title).toBe('Seductive Tribal Builder, jazz-style storyteller');
    expect(link.target).toBe('_blank');
    expect(link.rel).toBe('noopener noreferrer');
    expect(link.getAttribute('aria-label')).toBe('Attract clients page for Pat');
  });

  it('does not open the detail page when the link is clicked', async () => {
    await render();
    const link = linkFor(GOOD)!;
    link.addEventListener('click', (e) => e.preventDefault());
    await act(async () => link.click());
    expect(push).not.toHaveBeenCalled();
  });

  it('keeps the list and the link when one chart cannot be worked out', async () => {
    await render();
    expect(linkFor(BROKEN)?.title).toBe('Attract clients page');
    expect(linkFor(GOOD)?.title).toBe('Seductive Tribal Builder, jazz-style storyteller');
    expect(consoleError).toHaveBeenCalledWith(expect.stringContaining(BROKEN), expect.any(Error));
  });
});
