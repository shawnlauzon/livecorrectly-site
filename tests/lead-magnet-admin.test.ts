import { describe, it, expect, beforeEach, vi } from 'vitest';
import { NextRequest } from 'next/server';

vi.mock('../lib/admin-auth', () => ({
  checkAdminPassword: vi.fn((pwd: string) => pwd === 'secret'),
}));
vi.mock('../lib/db', () => ({
  createLeadMagnet: vi.fn(),
  getLeadMagnets: vi.fn(),
  getAllLeadMagnets: vi.fn(),
  getDbNewsletterIssueFull: vi.fn(),
  getDbNewsletterIssues: vi.fn(),
  updateNewsletterIssue: vi.fn(),
  deleteNewsletterIssue: vi.fn(),
  getSubscriberById: vi.fn(),
  getNewsletterEngagement: vi.fn(),
  getNewsletterPublication: vi.fn(),
  getNewsletterSendDates: vi.fn(),
  getNewsletterNotes: vi.fn(),
}));
vi.mock('../lib/newsletter/loader', () => ({
  loadAllNewsletterIssues: vi.fn(),
}));

import {
  createLeadMagnet,
  getLeadMagnets,
  getAllLeadMagnets,
  getDbNewsletterIssueFull,
  getDbNewsletterIssues,
  updateNewsletterIssue,
  getSubscriberById,
  getNewsletterEngagement,
} from '../lib/db';
import type { RawNewsletterIssue } from '../lib/newsletter/loader';
import { LEAD_MAGNET_NUMBER_BASE } from '../lib/newsletter/lead-magnet';
import { GET as LIST, POST as CREATE } from '../app/api/admin/lead-magnets/route';
import { GET, PUT } from '../app/api/admin/newsletters/[number]/route';
import { POST as PREVIEW } from '../app/api/admin/newsletters/preview/route';
import type { Subscriber } from '../lib/types/subscriber';

const NUM = LEAD_MAGNET_NUMBER_BASE + 1;

function issue(overrides: Partial<RawNewsletterIssue>): RawNewsletterIssue {
  return {
    number: NUM,
    newsletterId: 1,
    subject: 'How you\'re designed to attract clients',
    preview: '',
    slug: 'clients',
    description: '',
    oldSlugs: [],
    rawPs: [],
    bodyJson: null,
    bodyHtml: '<p>Hi {{ first_name }}</p>',
    liquidSectionMap: null,
    oneOff: false,
    leadMagnet: true,
    metadata: { landingPitch: 'Find out how', submitButton: 'Find more clients' },
    updatedAt: '2026-12-20T10:00:00.000Z',
    createdAt: '2026-12-19T10:00:00.000Z',
    ...overrides,
  };
}

function request(method: string, path: string, body?: unknown, auth: string | null = 'secret'): NextRequest {
  return new NextRequest(`http://localhost${path}`, {
    method,
    headers: {
      ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
      ...(auth ? { authorization: `Bearer ${auth}` } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
}

function params(num: number) {
  return { params: Promise.resolve({ number: String(num) }) };
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(getLeadMagnets).mockResolvedValue([]);
  vi.mocked(getAllLeadMagnets).mockResolvedValue([]);
  vi.mocked(getDbNewsletterIssues).mockResolvedValue(new Map());
  vi.mocked(updateNewsletterIssue).mockResolvedValue({ updatedAt: '2026-12-20T10:01:00.000Z' });
});

describe('GET /api/admin/lead-magnets', () => {
  it('returns 401 without auth', async () => {
    const res = await LIST(request('GET', '/api/admin/lead-magnets', undefined, null));
    expect(res.status).toBe(401);
  });

  it('returns 401 with the wrong password', async () => {
    const res = await LIST(request('GET', '/api/admin/lead-magnets', undefined, 'wrong'));
    expect(res.status).toBe(401);
  });

  it("lists publication 1's lead magnets", async () => {
    vi.mocked(getLeadMagnets).mockResolvedValue([issue({})]);
    const res = await LIST(request('GET', '/api/admin/lead-magnets'));
    expect(res.status).toBe(200);
    expect(getLeadMagnets).toHaveBeenCalledWith(1);
    expect(await res.json()).toEqual({
      leadMagnets: [{
        number: NUM,
        title: 'How you\'re designed to attract clients',
        slug: 'clients',
        updatedAt: '2026-12-20T10:00:00.000Z',
      }],
    });
  });
});

describe('POST /api/admin/lead-magnets', () => {
  it('returns 401 without auth', async () => {
    const res = await CREATE(request('POST', '/api/admin/lead-magnets', undefined, null));
    expect(res.status).toBe(401);
    expect(createLeadMagnet).not.toHaveBeenCalled();
  });

  it('creates a lead magnet for publication 1 and returns its number', async () => {
    vi.mocked(createLeadMagnet).mockResolvedValue(NUM);
    const res = await CREATE(request('POST', '/api/admin/lead-magnets'));
    expect(res.status).toBe(200);
    expect(createLeadMagnet).toHaveBeenCalledWith(1);
    expect(await res.json()).toEqual({ number: NUM });
  });
});

describe('GET /api/admin/newsletters/[number] for a lead magnet', () => {
  it('returns leadMagnet and its metadata', async () => {
    vi.mocked(getDbNewsletterIssueFull).mockResolvedValue(issue({}));
    const res = await GET(request('GET', `/api/admin/newsletters/${NUM}`), params(NUM));
    const json = await res.json();
    expect(json.leadMagnet).toBe(true);
    expect(json.metadata).toEqual({ landingPitch: 'Find out how', submitButton: 'Find more clients' });
    expect(json).not.toHaveProperty('landingPitch');
  });
});

describe('PUT /api/admin/newsletters/[number] for a lead magnet', () => {
  const save = {
    bodyJson: { type: 'doc' },
    bodyHtml: '<p>x</p>',
    expectedUpdatedAt: '2026-12-20T10:00:00.000Z',
    expectedCreatedAt: '2026-12-19T10:00:00.000Z',
  };

  beforeEach(() => {
    vi.mocked(getDbNewsletterIssueFull).mockResolvedValue(issue({}));
  });

  it('saves the landing pitch in its metadata', async () => {
    const res = await PUT(request('PUT', `/api/admin/newsletters/${NUM}`, { ...save, metadata: { landingPitch: 'New pitch' } }), params(NUM));
    expect(res.status).toBe(200);
    expect(updateNewsletterIssue).toHaveBeenCalledWith(
      NUM,
      expect.objectContaining({ metadata: { landingPitch: 'New pitch' } }),
      { updatedAt: save.expectedUpdatedAt, createdAt: save.expectedCreatedAt },
    );
  });

  it('saves its metadata, cleaned', async () => {
    const res = await PUT(request('PUT', `/api/admin/newsletters/${NUM}`, { ...save, metadata: { submitButton: ' Go ', junk: 1 } }), params(NUM));
    expect(res.status).toBe(200);
    expect(vi.mocked(updateNewsletterIssue).mock.calls[0][1].metadata).toEqual({ submitButton: 'Go' });
  });

  it('saves an image uploaded in the editor, with its caption', async () => {
    const image = 'https://www.livecorrectly.com/i/newsletter/cover.jpg';
    const res = await PUT(request('PUT', `/api/admin/newsletters/${NUM}`, { ...save, metadata: { image, imageCaption: 'Photo by Ana' } }), params(NUM));
    expect(res.status).toBe(200);
    expect(vi.mocked(updateNewsletterIssue).mock.calls[0][1].metadata).toEqual({ image, imageCaption: 'Photo by Ana' });
  });

  it('refuses an image from anywhere else', async () => {
    const res = await PUT(request('PUT', `/api/admin/newsletters/${NUM}`, { ...save, metadata: { image: 'https://example.com/i/cover.jpg' } }), params(NUM));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(/upload/i);
    expect(updateNewsletterIssue).not.toHaveBeenCalled();
  });

  it('leaves the metadata alone when the save sends none', async () => {
    await PUT(request('PUT', `/api/admin/newsletters/${NUM}`, save), params(NUM));
    expect(vi.mocked(updateNewsletterIssue).mock.calls[0][1].metadata).toBeUndefined();
  });

  it('refuses a reserved slug with the message', async () => {
    const res = await PUT(request('PUT', `/api/admin/newsletters/${NUM}`, { ...save, slug: 'admin' }), params(NUM));
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: 'That address is reserved for a page on the site.' });
    expect(updateNewsletterIssue).not.toHaveBeenCalled();
  });

  it('refuses an empty slug', async () => {
    const res = await PUT(request('PUT', `/api/admin/newsletters/${NUM}`, { ...save, slug: '' }), params(NUM));
    expect(res.status).toBe(400);
    expect(updateNewsletterIssue).not.toHaveBeenCalled();
  });

  it("refuses another lead magnet's old slug", async () => {
    vi.mocked(getAllLeadMagnets).mockResolvedValue([
      issue({}),
      issue({ number: NUM + 1, slug: 'other', oldSlugs: ['taken'] }),
    ]);
    const res = await PUT(request('PUT', `/api/admin/newsletters/${NUM}`, { ...save, slug: 'taken' }), params(NUM));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe('That address is already used by another lead magnet or issue.');
  });

  it("refuses another publication's lead magnet's slug: addresses are site-wide", async () => {
    vi.mocked(getAllLeadMagnets).mockResolvedValue([
      issue({}),
      issue({ number: NUM + 1, newsletterId: 2, slug: 'elsewhere' }),
    ]);
    const res = await PUT(request('PUT', `/api/admin/newsletters/${NUM}`, { ...save, slug: 'elsewhere' }), params(NUM));
    expect(res.status).toBe(400);
    expect(updateNewsletterIssue).not.toHaveBeenCalled();
  });

  it("refuses an issue's current or old slug", async () => {
    vi.mocked(getDbNewsletterIssues).mockResolvedValue(new Map([
      [12, issue({ number: 12, leadMagnet: false, slug: 'issue-slug', oldSlugs: ['issue-old'] })],
    ]));
    for (const slug of ['issue-slug', 'issue-old']) {
      const res = await PUT(request('PUT', `/api/admin/newsletters/${NUM}`, { ...save, slug }), params(NUM));
      expect(res.status).toBe(400);
    }
    expect(updateNewsletterIssue).not.toHaveBeenCalled();
  });

  it('may go back to one of its own old slugs', async () => {
    vi.mocked(getDbNewsletterIssueFull).mockResolvedValue(issue({ oldSlugs: ['earlier'] }));
    vi.mocked(getAllLeadMagnets).mockResolvedValue([issue({ oldSlugs: ['earlier'] })]);
    const res = await PUT(request('PUT', `/api/admin/newsletters/${NUM}`, { ...save, slug: 'earlier' }), params(NUM));
    expect(res.status).toBe(200);
    expect(updateNewsletterIssue).toHaveBeenCalledWith(NUM, expect.objectContaining({ slug: 'earlier' }), expect.anything());
  });

  it('saves without a slug when none is given', async () => {
    const res = await PUT(request('PUT', `/api/admin/newsletters/${NUM}`, { ...save, slug: null }), params(NUM));
    expect(res.status).toBe(200);
  });

  it('ignores postscripts', async () => {
    const res = await PUT(request('PUT', `/api/admin/newsletters/${NUM}`, {
      ...save,
      postscripts: ['{% if type == "Projector" %}x{% endif %}'],
    }), params(NUM));
    expect(res.status).toBe(200);
    expect(vi.mocked(updateNewsletterIssue).mock.calls[0][1].postscripts).toBeUndefined();
  });
});

describe('PUT /api/admin/newsletters/[number] for a newsletter issue', () => {
  it("doesn't save a landing pitch or check the slug as an address", async () => {
    vi.mocked(getDbNewsletterIssueFull).mockResolvedValue(issue({ number: 11, leadMagnet: false }));
    const res = await PUT(request('PUT', '/api/admin/newsletters/11', {
      bodyJson: { type: 'doc' },
      bodyHtml: '<p>x</p>',
      slug: 'admin',
      metadata: { landingPitch: 'nope', submitButton: 'nope' },
    }), params(11));
    expect(res.status).toBe(200);
    const data = vi.mocked(updateNewsletterIssue).mock.calls[0][1];
    expect(data.metadata).toBeUndefined();
    expect(data.slug).toBe('admin');
  });
});

describe('POST /api/admin/newsletters/preview for a lead magnet', () => {
  it("returns the reader's web rendering, without email chrome", async () => {
    vi.mocked(getDbNewsletterIssueFull).mockResolvedValue(issue({}));
    vi.mocked(getSubscriberById).mockResolvedValue({
      id: 'sub-1',
      email: 'ada@example.com',
      first_name: 'Ada',
      last_name: null,
      chart: null,
    } as unknown as Subscriber);
    vi.mocked(getNewsletterEngagement).mockResolvedValue(new Map());

    const res = await PREVIEW(request('POST', '/api/admin/newsletters/preview', {
      html: '<html><body><p>Hi {{ first_name }}</p></body></html>',
      subscriberId: 'sub-1',
      newsletterNumber: NUM,
      slug: 'clients',
      leadMagnet: true,
    }));

    expect(res.status).toBe(200);
    const { html, noteDate } = await res.json();
    expect(html).toContain('Hi Ada');
    expect(html).not.toContain('<html');
    expect(html.toLowerCase()).not.toContain('unsubscribe');
    expect(noteDate).toBeNull();
  });

  it('is 404 when the number is not a lead magnet', async () => {
    vi.mocked(getDbNewsletterIssueFull).mockResolvedValue(issue({ number: 11, leadMagnet: false }));
    vi.mocked(getSubscriberById).mockResolvedValue({ id: 'sub-1', first_name: 'Ada', chart: null } as unknown as Subscriber);
    const res = await PREVIEW(request('POST', '/api/admin/newsletters/preview', {
      html: '<p>x</p>',
      subscriberId: 'sub-1',
      newsletterNumber: 11,
      leadMagnet: true,
    }));
    expect(res.status).toBe(404);
  });
});

describe('POST /api/admin/newsletters/preview with no reader (web version)', () => {
  it('renders the body and P.S.s as an unknown visitor sees them, with no subscriber', async () => {
    vi.mocked(getDbNewsletterIssueFull).mockResolvedValue(issue({ number: 11, leadMagnet: false, slug: 'eleven' }));
    vi.mocked(getSubscriberById).mockClear();

    const res = await PREVIEW(request('POST', '/api/admin/newsletters/preview', {
      html: '<p>{% if personalized == "yes" %}Yours{% else %}Example{% endif %} for {{ career_type }}</p>',
      noReader: true,
      newsletterNumber: 11,
      postscripts: ['<p>{% if personalized == "no" %}Sign up{% endif %}</p>', ''],
      slug: 'eleven',
    }));

    expect(res.status).toBe(200);
    const { html, ps, noteDate } = await res.json();
    expect(html).toContain('Example');
    expect(html).not.toContain('Yours');
    expect(html).toContain('sample-value'); // the sample chart's values, marked as on the page
    expect(html.toLowerCase()).not.toContain('unsubscribe');
    expect(ps).toHaveLength(1);
    expect(ps[0]).toContain('Sign up');
    expect(noteDate).toBeNull();
    expect(getSubscriberById).not.toHaveBeenCalled();
  });

  it('is 404 for a lead magnet (its no-reader view is the landing page)', async () => {
    vi.mocked(getDbNewsletterIssueFull).mockResolvedValue(issue({}));
    const res = await PREVIEW(request('POST', '/api/admin/newsletters/preview', {
      html: '<p>x</p>',
      noReader: true,
      newsletterNumber: NUM,
    }));
    expect(res.status).toBe(404);
  });
});
