import { describe, it, expect, beforeEach, vi } from 'vitest';
import { NextRequest } from 'next/server';

vi.mock('../lib/admin-auth', () => ({
  checkAdminPassword: vi.fn((pwd: string) => pwd === 'secret'),
}));
vi.mock('../lib/db', () => ({
  getAllSubscribers: vi.fn(),
  getNewsletterDueSubscribers: vi.fn(),
  getNewsletterReceivedStats: vi.fn(),
  getNewsletterSchedules: vi.fn(),
  getNewsletterPublication: vi.fn(),
  getNewsletterSegments: vi.fn(),
  createNewsletterIssue: vi.fn(),
  getDbNewsletterIssueFull: vi.fn(),
  updateNewsletterIssue: vi.fn(),
  deleteNewsletterIssue: vi.fn(),
  swapNewsletterIssues: vi.fn(),
  setNewsletterIssueOneOff: vi.fn(),
}));
vi.mock('../lib/newsletter/loader', () => ({
  loadNewsletterIssue: vi.fn(),
  clearNewsletterIssueCache: vi.fn(),
}));
vi.mock('../lib/newsletter/finalize', () => ({
  finalizeDueSchedules: vi.fn(),
}));
vi.mock('../lib/newsletter/email-loader', () => ({
  getNewsletterIssueNumbers: vi.fn(),
  clearNewsletterIssueCache: vi.fn(),
}));

import {
  getNewsletterDueSubscribers,
  getNewsletterReceivedStats,
  getNewsletterSchedules,
  getNewsletterPublication,
  getNewsletterSegments,
  createNewsletterIssue,
  deleteNewsletterIssue,
  swapNewsletterIssues,
  getDbNewsletterIssueFull,
  updateNewsletterIssue,
  setNewsletterIssueOneOff,
} from '../lib/db';
import { clearNewsletterIssueCache as clearLoaderCache, loadNewsletterIssue } from '../lib/newsletter/loader';
import {
  clearNewsletterIssueCache as clearEmailLoaderCache,
  getNewsletterIssueNumbers,
} from '../lib/newsletter/email-loader';
import { GET as LIST, POST } from '../app/api/admin/newsletters/route';
import { DELETE, GET, PUT } from '../app/api/admin/newsletters/[number]/route';
import { POSTSCRIPT_CONDITION_ERROR } from '../lib/newsletter/postscripts';
import { POST as MOVE } from '../app/api/admin/newsletters/[number]/move/route';
import { POST as SET_ONE_OFF } from '../app/api/admin/newsletters/[number]/one-off/route';

function request(method: string, auth?: string): NextRequest {
  return new NextRequest('http://localhost/api/admin/newsletters', {
    method,
    headers: auth ? { authorization: `Bearer ${auth}` } : {},
  });
}

function moveRequest(body: unknown, auth?: string): NextRequest {
  return new NextRequest('http://localhost/api/admin/newsletters/10/move', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...(auth ? { authorization: `Bearer ${auth}` } : {}),
    },
    body: JSON.stringify(body),
  });
}

function jsonRequest(body: unknown, auth?: string): NextRequest {
  return new NextRequest('http://localhost/api/admin/newsletters', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...(auth ? { authorization: `Bearer ${auth}` } : {}),
    },
    body: JSON.stringify(body),
  });
}

function putRequest(body: unknown): NextRequest {
  return new NextRequest('http://localhost/api/admin/newsletters/11', {
    method: 'PUT',
    headers: { 'content-type': 'application/json', authorization: 'Bearer secret' },
    body: JSON.stringify(body),
  });
}

function params(number: string) {
  return { params: Promise.resolve({ number }) };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('GET /api/admin/newsletters', () => {
  const segment = { id: 7, newsletterId: 1, name: '2026-10-06 (from #4)', resendSegmentId: 'r7', nextIssue: 6, createdAt: '' };

  function scheduleRow(overrides: Record<string, unknown>) {
    return {
      id: 1, newsletter_num: 10001, kind: 'broadcast', broadcast_id: 'bc', segment_id: 'r7',
      newsletter_segment_id: 7, resend_email_ids: null, scheduled_at: '2026-10-21T15:00:00.000Z',
      subscriber_count: 12, status: 'sent', created_at: '2026-10-20T15:00:00.000Z', ...overrides,
    };
  }

  beforeEach(() => {
    vi.mocked(getNewsletterDueSubscribers).mockResolvedValue([]);
    vi.mocked(getNewsletterReceivedStats).mockResolvedValue(new Map());
    vi.mocked(getNewsletterPublication).mockResolvedValue(null);
    vi.mocked(getNewsletterSegments).mockResolvedValue([segment]);
    vi.mocked(getNewsletterIssueNumbers).mockResolvedValue([6, 10001]);
    vi.mocked(loadNewsletterIssue).mockImplementation(async (n: number) => (
      { number: n, subject: `S${n}`, slug: null, oneOff: n === 10001 } as never
    ));
  });

  type Listed = { number: number; segments: unknown[]; dueCount: number };
  async function listed(num: number): Promise<Listed> {
    const res = await LIST(request('GET', 'secret'));
    const { newsletters } = await res.json();
    return newsletters.find((n: Listed) => n.number === num);
  }

  it('lists a sent one-off with the segment it went to and how many it went to', async () => {
    vi.mocked(getNewsletterSchedules).mockResolvedValue([scheduleRow({})] as never);
    const nl = await listed(10001);
    expect(nl.segments).toEqual([{ id: 7, name: '2026-10-06 (from #4)', nextIssue: 6 }]);
    expect(nl.dueCount).toBe(12);
  });

  it("lists a scheduled one-off with the segment it's scheduled for", async () => {
    vi.mocked(getNewsletterSchedules).mockResolvedValue([scheduleRow({ status: 'scheduled' })] as never);
    expect((await listed(10001)).segments).toEqual([{ id: 7, name: '2026-10-06 (from #4)', nextIssue: 6 }]);
  });

  it('lists a one-off sent to several segments with all of them and the total it went to', async () => {
    const ogs = { id: 8, newsletterId: 1, name: 'OGs', resendSegmentId: 'r8', nextIssue: 9, createdAt: '' };
    vi.mocked(getNewsletterSegments).mockResolvedValue([segment, ogs]);
    vi.mocked(getNewsletterSchedules).mockResolvedValue([
      scheduleRow({ id: 2, segment_id: 'r8', newsletter_segment_id: 8, subscriber_count: 5, status: 'scheduled' }),
      scheduleRow({ id: 1, status: 'scheduled' }),
    ] as never);
    const nl = await listed(10001);
    expect(nl.segments).toEqual([
      { id: 7, name: '2026-10-06 (from #4)', nextIssue: 6 },
      { id: 8, name: 'OGs', nextIssue: 9 },
    ]);
    expect(nl.dueCount).toBe(17);
  });

  it('lists an unscheduled one-off with no segment', async () => {
    vi.mocked(getNewsletterSchedules).mockResolvedValue([] as never);
    const nl = await listed(10001);
    expect(nl.segments).toEqual([]);
    expect(nl.dueCount).toBe(0);
  });

  it("doesn't list a series segment under a one-off, or the one-off's segment under the series issue", async () => {
    vi.mocked(getNewsletterSchedules).mockResolvedValue([] as never);
    // segment.nextIssue is 6, so it belongs to #6 only
    expect((await listed(6)).segments).toEqual([{ id: 7, name: '2026-10-06 (from #4)', nextIssue: 6 }]);
    expect((await listed(10001)).segments).toEqual([]);
  });
});

describe('POST /api/admin/newsletters', () => {
  it('returns 401 without auth', async () => {
    const res = await POST(request('POST'));
    expect(res.status).toBe(401);
    expect(createNewsletterIssue).not.toHaveBeenCalled();
  });

  it('returns 401 with the wrong password', async () => {
    const res = await POST(request('POST', 'wrong'));
    expect(res.status).toBe(401);
  });

  it('creates an issue for publication 1 and clears the cache', async () => {
    vi.mocked(createNewsletterIssue).mockResolvedValue(9);
    const res = await POST(request('POST', 'secret'));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ number: 9 });
    expect(createNewsletterIssue).toHaveBeenCalledWith(1, { oneOff: false });
    expect(clearEmailLoaderCache).toHaveBeenCalled();
  });

  it('creates a one-off issue when asked', async () => {
    vi.mocked(createNewsletterIssue).mockResolvedValue(10001);
    const res = await POST(jsonRequest({ oneOff: true }, 'secret'));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ number: 10001 });
    expect(createNewsletterIssue).toHaveBeenCalledWith(1, { oneOff: true });
  });
});

describe('POST /api/admin/newsletters/[number]/one-off', () => {
  it('returns 401 without auth', async () => {
    const res = await SET_ONE_OFF(jsonRequest({ oneOff: true }), params('10'));
    expect(res.status).toBe(401);
    expect(setNewsletterIssueOneOff).not.toHaveBeenCalled();
  });

  it('returns 400 for an invalid number', async () => {
    const res = await SET_ONE_OFF(jsonRequest({ oneOff: true }, 'secret'), params('abc'));
    expect(res.status).toBe(400);
    expect(setNewsletterIssueOneOff).not.toHaveBeenCalled();
  });

  it('returns 400 when oneOff is not a boolean', async () => {
    const res = await SET_ONE_OFF(jsonRequest({ oneOff: 'yes' }, 'secret'), params('10'));
    expect(res.status).toBe(400);
    expect(setNewsletterIssueOneOff).not.toHaveBeenCalled();
  });

  it('returns 404 when the issue does not exist', async () => {
    vi.mocked(setNewsletterIssueOneOff).mockResolvedValue('not_found');
    const res = await SET_ONE_OFF(jsonRequest({ oneOff: true }, 'secret'), params('42'));
    expect(res.status).toBe(404);
    expect(clearLoaderCache).not.toHaveBeenCalled();
  });

  it('returns 409 with the reason when the change is blocked', async () => {
    vi.mocked(setNewsletterIssueOneOff).mockResolvedValue({ blocked: 'Newsletter #10 has been sent' });
    const res = await SET_ONE_OFF(jsonRequest({ oneOff: true }, 'secret'), params('10'));
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: 'Newsletter #10 has been sent' });
    expect(clearLoaderCache).not.toHaveBeenCalled();
  });

  it('returns the issue\'s new number and clears the cache', async () => {
    vi.mocked(setNewsletterIssueOneOff).mockResolvedValue({ number: 10002 });
    const res = await SET_ONE_OFF(jsonRequest({ oneOff: true }, 'secret'), params('10'));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, number: 10002 });
    expect(setNewsletterIssueOneOff).toHaveBeenCalledWith(10, true);
    expect(clearLoaderCache).toHaveBeenCalled();
  });
});

describe('DELETE /api/admin/newsletters/[number]', () => {
  it('returns 401 without auth', async () => {
    const res = await DELETE(request('DELETE'), params('10'));
    expect(res.status).toBe(401);
    expect(deleteNewsletterIssue).not.toHaveBeenCalled();
  });

  it('returns 400 for an invalid number', async () => {
    const res = await DELETE(request('DELETE', 'secret'), params('abc'));
    expect(res.status).toBe(400);
    expect(deleteNewsletterIssue).not.toHaveBeenCalled();
  });

  it('returns 404 when the issue does not exist', async () => {
    vi.mocked(deleteNewsletterIssue).mockResolvedValue('not_found');
    const res = await DELETE(request('DELETE', 'secret'), params('42'));
    expect(res.status).toBe(404);
    expect(clearLoaderCache).not.toHaveBeenCalled();
  });

  it('returns 409 with the reason when the issue is blocked', async () => {
    vi.mocked(deleteNewsletterIssue).mockResolvedValue({ blocked: 'Newsletter #8 has schedule history' });
    const res = await DELETE(request('DELETE', 'secret'), params('8'));
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: 'Newsletter #8 has schedule history' });
    expect(clearLoaderCache).not.toHaveBeenCalled();
  });

  it('deletes the issue and clears the cache', async () => {
    vi.mocked(deleteNewsletterIssue).mockResolvedValue('deleted');
    const res = await DELETE(request('DELETE', 'secret'), params('10'));
    expect(res.status).toBe(200);
    expect(deleteNewsletterIssue).toHaveBeenCalledWith(10);
    expect(clearLoaderCache).toHaveBeenCalled();
  });
});

describe('POST /api/admin/newsletters/[number]/move', () => {
  it('returns 401 without auth', async () => {
    const res = await MOVE(moveRequest({ direction: 'down' }), params('10'));
    expect(res.status).toBe(401);
    expect(swapNewsletterIssues).not.toHaveBeenCalled();
  });

  it('returns 401 with the wrong password', async () => {
    const res = await MOVE(moveRequest({ direction: 'down' }, 'wrong'), params('10'));
    expect(res.status).toBe(401);
    expect(swapNewsletterIssues).not.toHaveBeenCalled();
  });

  it('returns 400 for an invalid number', async () => {
    const res = await MOVE(moveRequest({ direction: 'down' }, 'secret'), params('abc'));
    expect(res.status).toBe(400);
    expect(swapNewsletterIssues).not.toHaveBeenCalled();
  });

  it('returns 400 for an invalid direction', async () => {
    const res = await MOVE(moveRequest({ direction: 'sideways' }, 'secret'), params('10'));
    expect(res.status).toBe(400);
    expect(swapNewsletterIssues).not.toHaveBeenCalled();
  });

  it('returns 400 when moving up into the welcome series', async () => {
    const res = await MOVE(moveRequest({ direction: 'up' }, 'secret'), params('4'));
    expect(res.status).toBe(400);
    expect(swapNewsletterIssues).not.toHaveBeenCalled();
  });

  it('returns 404 when an issue does not exist', async () => {
    vi.mocked(swapNewsletterIssues).mockResolvedValue('not_found');
    const res = await MOVE(moveRequest({ direction: 'down' }, 'secret'), params('42'));
    expect(res.status).toBe(404);
    expect(clearLoaderCache).not.toHaveBeenCalled();
  });

  it('returns 409 with the reason when the move is blocked', async () => {
    vi.mocked(swapNewsletterIssues).mockResolvedValue({ blocked: 'Newsletter #9 has been sent' });
    const res = await MOVE(moveRequest({ direction: 'up' }, 'secret'), params('10'));
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: 'Newsletter #9 has been sent' });
    expect(clearLoaderCache).not.toHaveBeenCalled();
  });

  it('moves up by swapping with the previous issue', async () => {
    vi.mocked(swapNewsletterIssues).mockResolvedValue('swapped');
    const res = await MOVE(moveRequest({ direction: 'up' }, 'secret'), params('11'));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, number: 10 });
    expect(swapNewsletterIssues).toHaveBeenCalledWith(11, 10);
    expect(clearLoaderCache).toHaveBeenCalled();
  });

  it('moves down by swapping with the next issue', async () => {
    vi.mocked(swapNewsletterIssues).mockResolvedValue('swapped');
    const res = await MOVE(moveRequest({ direction: 'down' }, 'secret'), params('10'));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, number: 11 });
    expect(swapNewsletterIssues).toHaveBeenCalledWith(10, 11);
    expect(clearLoaderCache).toHaveBeenCalled();
  });
});

describe('GET /api/admin/newsletters/[number]', () => {
  it('returns createdAt so the editor can tell if the issue moves', async () => {
    vi.mocked(getDbNewsletterIssueFull).mockResolvedValue({
      number: 11,
      newsletterId: 1,
      subject: 'S',
      preview: '',
      slug: null,
      description: '',
      oldSlugs: [],
      rawPs: [],
      bodyJson: null,
      bodyHtml: '',
      liquidSectionMap: null,
      oneOff: false,
      leadMagnet: false,
      landingPitch: '',
      updatedAt: '2026-10-06T21:00:00.000Z',
      createdAt: '2026-10-01T22:20:56.646Z',
    });
    const res = await GET(request('GET', 'secret'), params('11'));
    expect(res.status).toBe(200);
    expect((await res.json()).createdAt).toBe('2026-10-01T22:20:56.646Z');
  });

  it('returns whether the issue is a one-off', async () => {
    vi.mocked(getDbNewsletterIssueFull).mockResolvedValue({
      number: 10001,
      newsletterId: 1,
      subject: 'S',
      preview: '',
      slug: null,
      description: '',
      oldSlugs: [],
      rawPs: [],
      bodyJson: null,
      bodyHtml: '',
      liquidSectionMap: null,
      oneOff: true,
      leadMagnet: false,
      landingPitch: '',
      updatedAt: '2026-10-06T21:00:00.000Z',
      createdAt: '2026-10-01T22:20:56.646Z',
    });
    const res = await GET(request('GET', 'secret'), params('10001'));
    expect((await res.json()).oneOff).toBe(true);
  });
});

describe('PUT /api/admin/newsletters/[number]', () => {
  const save = {
    bodyJson: { type: 'doc' },
    bodyHtml: '<p>x</p>',
    expectedUpdatedAt: '2026-10-06T21:00:00.000Z',
    expectedCreatedAt: '2026-10-01T22:20:56.646Z',
  };

  it('passes the expected version and identity to the update', async () => {
    vi.mocked(updateNewsletterIssue).mockResolvedValue({ updatedAt: '2026-10-06T21:01:00.000Z' });
    const res = await PUT(putRequest(save), params('11'));
    expect(res.status).toBe(200);
    expect(updateNewsletterIssue).toHaveBeenCalledWith(
      11,
      expect.objectContaining({ bodyHtml: '<p>x</p>' }),
      { updatedAt: save.expectedUpdatedAt, createdAt: save.expectedCreatedAt },
    );
  });

  it('returns 409 with movedTo when the issue now has a different number', async () => {
    vi.mocked(updateNewsletterIssue).mockResolvedValue({ movedTo: 10 });
    const res = await PUT(putRequest(save), params('11'));
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: 'This newsletter is now #10', movedTo: 10 });
  });

  it('returns 409 with movedTo null when the issue was deleted', async () => {
    vi.mocked(updateNewsletterIssue).mockResolvedValue({ movedTo: null });
    const res = await PUT(putRequest(save), params('11'));
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: 'This newsletter was deleted', movedTo: null });
  });

  it('refuses a postscript with a condition', async () => {
    const res = await PUT(putRequest({
      ...save,
      postscripts: ['Hi {{ first_name }}', '{% if type == "Projector" %}For you{% endif %}'],
    }), params('11'));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe(POSTSCRIPT_CONDITION_ERROR);
    expect(updateNewsletterIssue).not.toHaveBeenCalled();
  });

  it('saves a postscript with variables', async () => {
    vi.mocked(updateNewsletterIssue).mockResolvedValue({ updatedAt: '2026-10-06T21:01:00.000Z' });
    const res = await PUT(putRequest({ ...save, postscripts: ['Hi {{ first_name }}'] }), params('11'));
    expect(res.status).toBe(200);
  });

  it('returns a plain 409 on a version conflict', async () => {
    vi.mocked(updateNewsletterIssue).mockResolvedValue('conflict');
    const res = await PUT(putRequest(save), params('11'));
    expect(res.status).toBe(409);
    expect(await res.json()).not.toHaveProperty('movedTo');
  });
});
