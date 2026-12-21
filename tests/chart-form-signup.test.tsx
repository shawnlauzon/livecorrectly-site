// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { track } from '@/lib/analytics';
import ChartForm from '@/components/chart-form';

const { push } = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock('@/lib/analytics', () => ({ track: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));
vi.mock('@/lib/generate-chart', () => ({
  generateChart: vi.fn(async () => ({ chart: {} })),
}));
vi.mock('@/lib/hd-chart', () => ({ default: () => ({ type: () => 'Generator' }) }));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const SAVED_ID = '123e4567-e89b-42d3-a456-426614174000';

let container: HTMLDivElement;
let root: Root;
let fetchMock: ReturnType<typeof vi.fn>;

function stubFetch(exists: boolean, saved: Record<string, unknown> = { id: SAVED_ID }) {
  fetchMock = vi.fn(async (input: string | URL | Request) => {
    const url = String(input);
    const json = (body: unknown) => ({ ok: true, status: 200, json: async () => body });
    if (url.includes('maiamechanics')) return json({ 'America/Chicago': ['Austin'] });
    if (url.startsWith('/api/subscribers/check-email')) return json({ exists });
    if (url === '/api/subscribers') return json(saved);
    if (url === '/api/subscribers/chart-link') return json({ ok: true });
    if (url === '/api/guide/purchase') return json({ ok: true });
    throw new Error(`Unexpected fetch ${url}`);
  });
  vi.stubGlobal('fetch', fetchMock);
}

beforeEach(() => {
  vi.mocked(track).mockClear();
  push.mockClear();
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

const flush = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });

function setValue(el: HTMLInputElement, value: string) {
  el.value = value;
  el.dispatchEvent(new Event('input', { bubbles: true }));
}


const AUSTIN_LABEL = 'I live in or near Austin. Tell me about local events.';

function austinBox(): HTMLInputElement | null {
  const label = Array.from(container.querySelectorAll('label')).find((l) => l.textContent === AUSTIN_LABEL);
  return label ? container.querySelector<HTMLInputElement>(`#${label.htmlFor}`) : null;
}

async function fillAndSubmit(element: React.ReactElement, beforeSubmit?: () => void) {
  act(() => root.render(element));
  const q = (sel: string) => container.querySelector<HTMLInputElement>(sel)!;
  setValue(q('#fname'), 'Ada');
  setValue(q('#email'), 'ada@example.com');
  setValue(q('#bdate'), '1990-01-02');
  setValue(q('#btime'), '10:30');

  const cityInput = q('[aria-label="Birth city"]');
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
  act(() => {
    setter.call(cityInput, 'Austin');
    cityInput.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await flush();
  act(() => {
    container
      .querySelector('[role="option"]')!
      .dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
  });
  if (beforeSubmit) act(beforeSubmit);

  act(() => {
    container.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  });
  await flush();
  await flush();
}

function bodyOf(url: string): Record<string, unknown> {
  const call = fetchMock.mock.calls.find((c) => c[0] === url)!;
  return JSON.parse((call[1] as { body: string }).body);
}

describe('ChartForm on a landing page', () => {
  beforeEach(() => {
    window.history.replaceState({}, '', '/design?src=LinkedIn');
  });

  it('shows the Austin checkbox, unticked', () => {
    act(() => root.render(<ChartForm page="design" />));
    expect(austinBox()).not.toBeNull();
    expect(austinBox()!.checked).toBe(false);
  });

  it('sends page, attribution and an unticked Austin box as false', async () => {
    stubFetch(false);
    await fillAndSubmit(<ChartForm page="design" />);
    expect(bodyOf('/api/subscribers').signup).toEqual({
      page: 'design',
      utm_source: 'linkedin',
      utm_medium: null,
      utm_campaign: null,
      austin_local: false,
    });
  });

  it('sends austin_local true when ticked', async () => {
    stubFetch(false);
    await fillAndSubmit(<ChartForm page="design" />, () => austinBox()!.click());
    expect((bodyOf('/api/subscribers').signup as { austin_local: boolean }).austin_local).toBe(true);
  });

  it('adds page and source to generate_lead', async () => {
    stubFetch(false);
    await fillAndSubmit(<ChartForm page="design" />);
    expect(track).toHaveBeenCalledWith(
      'generate_lead',
      expect.objectContaining({ page: 'design', utm_source: 'linkedin' }),
    );
  });

  it('still goes to the design page after saving', async () => {
    stubFetch(false);
    await fillAndSubmit(<ChartForm page="work" />);
    expect(push).toHaveBeenCalledWith(`/see-your-design/${SAVED_ID}?from=form`);
  });

  it('puts the given id on the form', () => {
    act(() => root.render(<ChartForm page="work" id="signup" />));
    expect(container.querySelector('form')!.id).toBe('signup');
  });
});

describe('ChartForm while saving', () => {
  it('says it is working out the design', async () => {
    stubFetch(false);
    window.history.replaceState({}, '', '/design');
    // Hold the save open so the button stays in its busy state
    const pending = new Promise(() => {});
    const base = fetchMock.getMockImplementation() as (input: string | URL | Request, init?: RequestInit) => unknown;
    fetchMock.mockImplementation((input: string | URL | Request, init?: RequestInit) =>
      String(input) === '/api/subscribers' ? pending : base(input, init),
    );
    await fillAndSubmit(<ChartForm page="design" />);
    expect(container.querySelector('button[type="submit"]')!.textContent).toBe('Working out your design…');
  });
});

describe('ChartForm on a purchase thank-you page', () => {
  it('has no Austin checkbox and sends no signup fields', async () => {
    stubFetch(false);
    await fillAndSubmit(<ChartForm purchase={{ sessionId: 'cs_test_abc' }} />);
    expect(austinBox()).toBeNull();
    expect(bodyOf('/api/subscribers')).not.toHaveProperty('signup');
    expect(track).toHaveBeenCalledWith('generate_lead', { type: 'Generator', time_unknown: false });
  });
});

describe('ChartForm on a lead magnet', () => {
  const leadMagnet = { slug: 'attract-clients', title: 'How you’re designed to attract clients' };
  const saved = { leadMagnet: true };

  beforeEach(() => {
    window.history.replaceState({}, '', '/attract-clients?utm_source=meetup');
    document.cookie.split(';').forEach((c) => {
      document.cookie = `${c.split('=')[0].trim()}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/`;
    });
  });

  it("labels the button with the lead magnet's own wording", () => {
    act(() => root.render(<ChartForm leadMagnet={{ ...leadMagnet, submitButton: 'Find more clients' }} />));
    expect(container.querySelector('button[type="submit"]')!.textContent).toBe('Find more clients');
  });

  it('keeps "See my design" for a lead magnet with no button wording of its own', () => {
    act(() => root.render(<ChartForm leadMagnet={leadMagnet} />));
    expect(container.querySelector('button[type="submit"]')!.textContent).toBe('See my design');
  });

  it('shows the Austin checkbox and sends the slug as the page', async () => {
    stubFetch(false, saved);
    act(() => root.render(<ChartForm leadMagnet={leadMagnet} />));
    expect(austinBox()).not.toBeNull();
    act(() => root.unmount());
    root = createRoot(container);
    await fillAndSubmit(<ChartForm leadMagnet={leadMagnet} />);
    expect(bodyOf('/api/subscribers').signup).toEqual({
      page: 'attract-clients',
      utm_source: 'meetup',
      utm_medium: null,
      utm_campaign: null,
      austin_local: false,
    });
  });

  it('shows check-your-inbox in place of the form, without routing or remembering the browser', async () => {
    stubFetch(false, saved);
    await fillAndSubmit(<ChartForm leadMagnet={leadMagnet} />);
    expect(container.querySelector('form')).toBeNull();
    expect(container.textContent).toContain('Check your inbox');
    expect(container.textContent).toContain(leadMagnet.title);
    // The browser is remembered only by pages a link opens (RememberSubscriber),
    // so not routing to the chart page is what keeps it unremembered; the
    // response carries no id to remember it by.
    expect(push).not.toHaveBeenCalled();
  });

  it('fires generate_lead and lead_magnet_check_inbox with the slug as page', async () => {
    stubFetch(false, saved);
    await fillAndSubmit(<ChartForm leadMagnet={leadMagnet} />);
    expect(track).toHaveBeenCalledWith('generate_lead', expect.objectContaining({ page: 'attract-clients' }));
    expect(track).toHaveBeenCalledWith('lead_magnet_check_inbox', { page: 'attract-clients' });
  });

  it('does not fire lead_magnet_check_inbox when the save fails', async () => {
    stubFetch(false, saved);
    const base = fetchMock.getMockImplementation() as (input: string | URL | Request, init?: RequestInit) => unknown;
    fetchMock.mockImplementation((input: string | URL | Request, init?: RequestInit) =>
      String(input) === '/api/subscribers' ? { ok: false, status: 500, json: async () => ({}) } : base(input, init),
    );
    vi.spyOn(console, 'error').mockImplementation(() => {});
    await fillAndSubmit(<ChartForm leadMagnet={leadMagnet} />);
    expect(track).not.toHaveBeenCalledWith('lead_magnet_check_inbox', expect.anything());
    expect(container.querySelector('form')).not.toBeNull();
  });

  it('goes to the design page as usual when the server did not treat it as a lead magnet', async () => {
    stubFetch(false, { id: SAVED_ID });
    await fillAndSubmit(<ChartForm leadMagnet={leadMagnet} />);
    expect(push).toHaveBeenCalledWith(`/see-your-design/${SAVED_ID}?from=form`);
    expect(track).not.toHaveBeenCalledWith('lead_magnet_check_inbox', expect.anything());
  });

  it('offers a duplicate email the one-step link to the lead magnet', async () => {
    stubFetch(true);
    vi.spyOn(console, 'error').mockImplementation(() => {});
    await fillAndSubmit(<ChartForm leadMagnet={leadMagnet} />);
    const button = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent === 'Email me my link',
    )!;
    expect(button).toBeDefined();
    act(() => button.click());
    await flush();
    expect(bodyOf('/api/subscribers/chart-link')).toEqual({
      email: 'ada@example.com',
      leadMagnetSlug: 'attract-clients',
    });
  });
});

describe('ChartForm sending a new sign-up back to the page that asked', () => {
  const returnTo = { slug: 'soulpreneur-speaker', path: '/thank-you/soulpreneur-speaker' };

  it('goes back to that page with their id once saved', async () => {
    stubFetch(false);
    await fillAndSubmit(<ChartForm returnTo={returnTo} />);
    expect(push).toHaveBeenCalledWith(`/thank-you/soulpreneur-speaker?s=${SAVED_ID}`);
  });

  it('says "Sign up", since it goes back to that page rather than their design', () => {
    act(() => root.render(<ChartForm returnTo={returnTo} />));
    expect(container.querySelector('button[type="submit"]')!.textContent).toBe('Sign up');
  });

  it('records no page: it is an ordinary sign-up', async () => {
    stubFetch(false);
    await fillAndSubmit(<ChartForm returnTo={returnTo} />);
    expect(bodyOf('/api/subscribers').signup).toBeUndefined();
  });

  it('emails a duplicate email the link back to that page, rather than opening it', async () => {
    stubFetch(true);
    vi.spyOn(console, 'error').mockImplementation(() => {});
    await fillAndSubmit(<ChartForm returnTo={returnTo} />);
    expect(push).not.toHaveBeenCalled();
    const button = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent === 'Email me my link',
    )!;
    act(() => button.click());
    await flush();
    expect(bodyOf('/api/subscribers/chart-link')).toEqual({
      email: 'ada@example.com',
      leadMagnetSlug: 'soulpreneur-speaker',
    });
  });
});
