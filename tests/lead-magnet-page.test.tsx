// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import * as React from 'react';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import fakeResponse from '@/public/fake-mmi-response.json';
import type { RawNewsletterIssue } from '@/lib/newsletter/loader';
import type { Subscriber } from '@/lib/types/subscriber';
import type { ChartRecord } from '@/lib/types/chart';

vi.mock('@/lib/db', () => ({
  getLeadMagnetBySlug: vi.fn(),
  getLeadMagnetByOldSlug: vi.fn(),
  getSubscriberById: vi.fn(),
  getNewsletterEngagement: vi.fn(),
  getNewsletterSendDates: vi.fn(),
}));
vi.mock('@/lib/subscriber-cookie-server', () => ({ getRememberedSubscriberId: vi.fn() }));
vi.mock('next/navigation', () => ({
  notFound: vi.fn(() => {
    throw new Error('NEXT_NOT_FOUND');
  }),
  redirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT ${url}`);
  }),
  permanentRedirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT ${url}`);
  }),
}));
vi.mock('@/lib/analytics', () => ({ track: vi.fn() }));
// SiteNav is an async server component that reads cookies; renderToStaticMarkup can't render it.
vi.mock('@/components/site-nav', () => ({ default: () => <header data-testid="nav" /> }));
vi.mock('@/components/chart-form', () => ({
  default: ({ leadMagnet }: { leadMagnet?: { slug: string; title: string; submitButton?: string } }) => (
    <form data-testid="chart-form" data-lead-magnet={leadMagnet?.slug} data-title={leadMagnet?.title} data-submit={leadMagnet?.submitButton} />
  ),
}));

import {
  getLeadMagnetBySlug,
  getLeadMagnetByOldSlug,
  getSubscriberById,
  getNewsletterEngagement,
} from '@/lib/db';
import { getRememberedSubscriberId } from '@/lib/subscriber-cookie-server';
import { notFound, redirect, permanentRedirect } from 'next/navigation';
import { track } from '@/lib/analytics';
import LeadMagnetPage, { generateMetadata } from '@/app/(public)/[leadMagnet]/page';
import LeadMagnetTracker from '@/components/lead-magnet/lead-magnet-tracker';
import LeadMagnetView from '@/components/lead-magnet/lead-magnet-view';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const ID = '11111111-1111-4111-8111-111111111111';

const leadMagnet: RawNewsletterIssue = {
  number: 2001,
  newsletterId: 1,
  subject: 'How you’re designed to attract clients',
  preview: '',
  slug: 'attract-clients',
  description: 'Your own way to attract clients.',
  oldSlugs: ['clients'],
  rawPs: ['Never shown'],
  bodyJson: {},
  bodyHtml: "<p>Hello {{ first_name | default: 'there' }}, here is the secret body.</p>",
  liquidSectionMap: null,
  oneOff: false,
  leadMagnet: true,
  metadata: {
    landingPitch: 'First pitch paragraph.\n\nSecond pitch paragraph.',
    landingOnlyPitch: 'Sign-up-only paragraph.',
    submitButton: 'Find more clients',
  },
  updatedAt: '2026-12-20T00:00:00.000Z',
  createdAt: '2026-12-20T00:00:00.000Z',
};

function subscriber(overrides: Partial<Subscriber> = {}): Subscriber {
  return {
    id: ID,
    first_name: 'Jane',
    last_name: 'Doe',
    email_status: 'active',
    chart: fakeResponse as unknown as ChartRecord,
    ...overrides,
  } as Subscriber;
}

function props(slug: string, query: Record<string, string> = {}) {
  return { params: Promise.resolve({ leadMagnet: slug }), searchParams: Promise.resolve(query) };
}

async function render(slug: string, query: Record<string, string> = {}) {
  const div = document.createElement('div');
  div.innerHTML = renderToStaticMarkup(await LeadMagnetPage(props(slug, query)));
  return div;
}

beforeEach(() => {
  vi.mocked(getLeadMagnetBySlug).mockReset().mockImplementation(async (slug) => (slug === 'attract-clients' ? leadMagnet : null));
  vi.mocked(getLeadMagnetByOldSlug).mockReset().mockImplementation(async (slug) => (slug === 'clients' ? leadMagnet : null));
  vi.mocked(getSubscriberById).mockReset().mockResolvedValue(subscriber());
  vi.mocked(getNewsletterEngagement).mockReset().mockResolvedValue(new Map());
  vi.mocked(getRememberedSubscriberId).mockReset().mockResolvedValue(null);
  vi.mocked(notFound).mockClear();
  vi.mocked(redirect).mockClear();
  vi.mocked(permanentRedirect).mockClear();
  vi.mocked(track).mockReset();
});

describe('lead magnet page', () => {
  it('is not found when the slug is no lead magnet, current or old', async () => {
    await expect(render('nothing-here')).rejects.toThrow('NEXT_NOT_FOUND');
    expect(notFound).toHaveBeenCalled();
  });

  it('redirects an old slug to the current one, keeping the query', async () => {
    await expect(render('clients', { s: ID, utm_source: 'livecorrectly' })).rejects.toThrow('NEXT_REDIRECT');
    expect(redirect).toHaveBeenCalledWith(`/attract-clients?s=${ID}&utm_source=livecorrectly`);
  });

  it('redirects temporarily, since a lead magnet may be renamed back to an old slug', async () => {
    await expect(render('clients')).rejects.toThrow('NEXT_REDIRECT');
    expect(redirect).toHaveBeenCalled();
    expect(permanentRedirect).not.toHaveBeenCalled();
  });

  it('shows a reader from an emailed link their lead magnet, not the form', async () => {
    const div = await render('attract-clients', { s: ID });
    const text = div.textContent!;
    expect(div.querySelector('h1')!.textContent).toBe(leadMagnet.subject);
    expect(text).toContain('for Jane Doe');
    expect(text).toContain('Hello Jane, here is the secret body.');
    expect(text).toContain('Not you?');
    expect(div.querySelector(`a[href="/see-your-design/${ID}"]`)).not.toBeNull();
    expect(div.querySelector('[data-testid="chart-form"]')).toBeNull();
    expect(getSubscriberById).toHaveBeenCalledWith(ID);
  });

  it('shows a reader the landing pitch above their guide', async () => {
    const div = await render('attract-clients', { s: ID });
    const paragraphs = [...div.querySelectorAll('article p')].map(p => p.textContent);
    expect(paragraphs).toEqual(expect.arrayContaining(['First pitch paragraph.', 'Second pitch paragraph.']));
    const text = div.textContent!;
    expect(text.indexOf('First pitch paragraph.')).toBeGreaterThan(text.indexOf('for Jane Doe'));
    expect(text.indexOf('First pitch paragraph.')).toBeLessThan(text.indexOf('Hello Jane, here is the secret body.'));
    // The landing page's own pitch is for visitors only
    expect(text).not.toContain('Sign-up-only paragraph.');
  });

  it('leaves out the P.S. and the share line', async () => {
    const text = (await render('attract-clients', { s: ID })).textContent!;
    expect(text).not.toContain('Never shown');
    expect(text).not.toMatch(/share/i);
  });

  it('uses the first name alone when there is no last name', async () => {
    vi.mocked(getSubscriberById).mockResolvedValue(subscriber({ last_name: null }));
    const text = (await render('attract-clients', { s: ID })).textContent!;
    expect(text).toContain('for Jane');
    expect(text).not.toContain('for Jane null');
  });

  it('shows a remembered browser the lead magnet', async () => {
    vi.mocked(getRememberedSubscriberId).mockResolvedValue(ID);
    const text = (await render('attract-clients')).textContent!;
    expect(text).toContain('Hello Jane, here is the secret body.');
  });

  it('ignores a malformed ?s= and falls back to the remembered browser', async () => {
    vi.mocked(getRememberedSubscriberId).mockResolvedValue(ID);
    const div = await render('attract-clients', { s: 'not-an-id' });
    expect(getSubscriberById).toHaveBeenCalledWith(ID);
    expect(getSubscriberById).not.toHaveBeenCalledWith('not-an-id');
    expect(div.textContent).toContain('Hello Jane, here is the secret body.');
    expect(div.querySelector('[data-testid="chart-form"]')).toBeNull();
  });

  it('shows the form for a malformed ?s= in a browser nobody is remembered in', async () => {
    const div = await render('attract-clients', { s: 'not-an-id' });
    expect(getSubscriberById).not.toHaveBeenCalled();
    expect(div.querySelector('[data-testid="chart-form"]')).not.toBeNull();
  });

  it('shows an unknown visitor the pitch and the form, not the body', async () => {
    const div = await render('attract-clients');
    const text = div.textContent!;
    expect(div.querySelector('h1')!.textContent).toBe(leadMagnet.subject);
    const paragraphs = [...div.querySelectorAll('p')].map((p) => p.textContent);
    expect(paragraphs).toContain('First pitch paragraph.');
    expect(paragraphs).toContain('Second pitch paragraph.');
    // Then the landing page's own pitch
    expect(paragraphs.indexOf('Sign-up-only paragraph.')).toBeGreaterThan(paragraphs.indexOf('Second pitch paragraph.'));
    const form = div.querySelector('[data-testid="chart-form"]')!;
    expect(form.getAttribute('data-lead-magnet')).toBe('attract-clients');
    expect(form.getAttribute('data-title')).toBe(leadMagnet.subject);
    expect(form.getAttribute('data-submit')).toBe('Find more clients');
    expect(text).toContain('Already signed up?');
    expect(text).not.toContain('secret body');
    expect(text).not.toContain('Not you?');
  });

  it('shows an unknown visitor the image beside the pitch, with its caption', async () => {
    vi.mocked(getLeadMagnetBySlug).mockResolvedValue({
      ...leadMagnet,
      metadata: { ...leadMagnet.metadata, image: 'https://www.livecorrectly.com/i/newsletter/cover.jpg', imageCaption: 'Photo by Ana on Unsplash' },
    });
    const div = await render('attract-clients');
    const figure = div.querySelector('figure')!;
    expect(figure.querySelector('img')!.getAttribute('src')).toContain(encodeURIComponent('/i/newsletter/cover.jpg'));
    expect(figure.querySelector('figcaption')!.textContent).toBe('Photo by Ana on Unsplash');
  });

  it("shows a known reader the image under their name, with its caption", async () => {
    vi.mocked(getLeadMagnetBySlug).mockResolvedValue({
      ...leadMagnet,
      metadata: { ...leadMagnet.metadata, image: 'https://www.livecorrectly.com/i/newsletter/cover.jpg', imageCaption: 'Photo by Ana on Unsplash' },
    });
    const div = await render('attract-clients', { s: ID });
    expect(div.textContent).toContain('secret body');
    const figure = div.querySelector('figure')!;
    expect(figure.querySelector('img')!.getAttribute('src')).toContain(encodeURIComponent('/i/newsletter/cover.jpg'));
    expect(figure.querySelector('figcaption')!.textContent).toBe('Photo by Ana on Unsplash');
    // After the title and the name line, like the landing view's after the title
    const name = div.querySelector('h1')!.nextElementSibling!;
    expect(name.compareDocumentPosition(figure) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("shows a known reader no image from another site", async () => {
    vi.mocked(getLeadMagnetBySlug).mockResolvedValue({ ...leadMagnet, metadata: { image: 'https://example.com/i/cover.jpg' } });
    const div = await render('attract-clients', { s: ID });
    expect(div.querySelector('figure')).toBeNull();
  });

  it('shows no image, and no empty caption, without one', async () => {
    const div = await render('attract-clients');
    expect(div.querySelector('figure')).toBeNull();
    expect(div.querySelector('img')).toBeNull();
  });

  it('shows no image from another site', async () => {
    vi.mocked(getLeadMagnetBySlug).mockResolvedValue({ ...leadMagnet, metadata: { image: 'https://example.com/i/cover.jpg' } });
    const div = await render('attract-clients');
    expect(div.querySelector('img')).toBeNull();
  });

  it('treats a reader whose stored chart is malformed as unknown, and logs it', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.mocked(getSubscriberById).mockResolvedValue(subscriber({ chart: {} as ChartRecord }));
    const div = await render('attract-clients', { s: ID });
    expect(div.querySelector('[data-testid="chart-form"]')).not.toBeNull();
    expect(div.textContent).not.toContain('secret body');
    expect(error).toHaveBeenCalled();
    error.mockRestore();
  });
});

describe('lead magnet metadata', () => {
  it('titles the page, describes it and points the canonical at its address', async () => {
    const meta = await generateMetadata(props('attract-clients'));
    expect(meta.title).toBe(`${leadMagnet.subject} — Live Correctly`);
    expect(meta.description).toBe(leadMagnet.description);
    expect(meta.alternates?.canonical).toBe('https://www.livecorrectly.com/attract-clients');
  });

  it("points the link preview at the image naming the reader of a personal link", async () => {
    const plain = await generateMetadata(props('attract-clients'));
    expect(plain.openGraph?.images).toEqual([
      { url: '/api/lead-magnet-image/attract-clients', width: 1200, height: 627 },
    ]);
    const personal = await generateMetadata(props('attract-clients', { s: ID }));
    expect(personal.openGraph?.images).toEqual([
      { url: `/api/lead-magnet-image/attract-clients?s=${ID}`, width: 1200, height: 627 },
    ]);
    expect(personal.twitter?.images).toEqual(personal.openGraph?.images);
    // A malformed id is left off
    const malformed = await generateMetadata(props('attract-clients', { s: 'nope' }));
    expect(malformed.openGraph?.images).toEqual(plain.openGraph?.images);
  });

  it('redirects an old slug like the page does', async () => {
    await expect(generateMetadata(props('clients', { s: ID }))).rejects.toThrow('NEXT_REDIRECT');
    expect(redirect).toHaveBeenCalledWith(`/attract-clients?s=${ID}`);
  });
});

describe('LeadMagnetTracker', () => {
  let container: HTMLDivElement;
  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
  });
  afterEach(() => container.remove());

  it('fires lead_magnet_view once, with the page and where the reader came from', () => {
    const root = createRoot(container);
    act(() => root.render(<LeadMagnetTracker page="attract-clients" fromLink={false} />));
    expect(track).toHaveBeenCalledTimes(1);
    expect(track).toHaveBeenCalledWith('lead_magnet_view', { page: 'attract-clients', source: 'remembered' });
    act(() => root.unmount());
  });
});

describe('LeadMagnetView', () => {
  let container: HTMLDivElement;
  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
  });
  afterEach(() => container.remove());

  it('reports lightbox_open with the slug and no issue number: a lead magnet is no issue', () => {
    const root = createRoot(container);
    act(() =>
      root.render(
        <LeadMagnetView
          slug="attract-clients"
          title={leadMagnet.subject}
          name="Jane"
          landingPitch={leadMagnet.metadata.landingPitch ?? ''}
          bodyHtml='<p><a href="https://www.livecorrectly.com/i/photo.png">the photo</a></p>'
          subscriberId={ID}
          fromLink={false}
        />,
      ),
    );
    act(() => container.querySelector('a[href$="/i/photo.png"]')!.dispatchEvent(new MouseEvent('click', { bubbles: true, button: 0 })));
    const params = vi.mocked(track).mock.calls.find(([name]) => name === 'lightbox_open')![1];
    expect(params).toStrictEqual({ slug: 'attract-clients' });
    act(() => root.unmount());
  });
});
