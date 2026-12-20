import { describe, it, expect, beforeEach, vi } from 'vitest';
import { NextRequest } from 'next/server';

// A lead magnet is a newsletter_issues row the issue queries filter out, so
// the db functions behind these routes answer 'not_found' (or the loader
// null) for its number. These tests pin that each route turns that into a 404
// rather than acting on the row.

vi.mock('../lib/admin-auth', () => ({
  checkAdminPassword: vi.fn((pwd: string) => pwd === 'secret'),
}));
vi.mock('../lib/db', () => ({
  swapNewsletterIssues: vi.fn(),
  setNewsletterIssueOneOff: vi.fn(),
  getNewsletterPublication: vi.fn(),
}));
vi.mock('../lib/newsletter/loader', () => ({
  loadNewsletterIssue: vi.fn(),
  clearNewsletterIssueCache: vi.fn(),
}));

import { swapNewsletterIssues, setNewsletterIssueOneOff, getNewsletterPublication } from '../lib/db';
import { clearNewsletterIssueCache, loadNewsletterIssue } from '../lib/newsletter/loader';
import { LEAD_MAGNET_NUMBER_BASE } from '../lib/newsletter/lead-magnet';
import { POST as MOVE } from '../app/api/admin/newsletters/[number]/move/route';
import { POST as SET_ONE_OFF } from '../app/api/admin/newsletters/[number]/one-off/route';
import { POST as SCHEDULE } from '../app/api/admin/newsletters/schedule/route';

const LEAD_MAGNET = LEAD_MAGNET_NUMBER_BASE + 1;

function post(path: string, body: unknown): NextRequest {
  return new NextRequest(`http://localhost${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: 'Bearer secret' },
    body: JSON.stringify(body),
  });
}

function params(num: number) {
  return { params: Promise.resolve({ number: String(num) }) };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('lead magnets are not newsletter issues to the admin routes', () => {
  it('making a lead magnet a one-off is 404', async () => {
    vi.mocked(setNewsletterIssueOneOff).mockResolvedValue('not_found');

    const res = await SET_ONE_OFF(
      post(`/api/admin/newsletters/${LEAD_MAGNET}/one-off`, { oneOff: true }),
      params(LEAD_MAGNET),
    );

    expect(res.status).toBe(404);
    expect(setNewsletterIssueOneOff).toHaveBeenCalledWith(LEAD_MAGNET, true);
    expect(clearNewsletterIssueCache).not.toHaveBeenCalled();
  });

  it('making a lead magnet a series issue is 404', async () => {
    vi.mocked(setNewsletterIssueOneOff).mockResolvedValue('not_found');

    const res = await SET_ONE_OFF(
      post(`/api/admin/newsletters/${LEAD_MAGNET}/one-off`, { oneOff: false }),
      params(LEAD_MAGNET),
    );

    expect(res.status).toBe(404);
    expect(clearNewsletterIssueCache).not.toHaveBeenCalled();
  });

  it('moving a lead magnet is 404', async () => {
    vi.mocked(swapNewsletterIssues).mockResolvedValue('not_found');

    const res = await MOVE(
      post(`/api/admin/newsletters/${LEAD_MAGNET}/move`, { direction: 'up' }),
      params(LEAD_MAGNET),
    );

    expect(res.status).toBe(404);
    expect(swapNewsletterIssues).toHaveBeenCalledWith(LEAD_MAGNET, LEAD_MAGNET - 1);
    expect(clearNewsletterIssueCache).not.toHaveBeenCalled();
  });

  it('scheduling a number the loader does not return is 404', async () => {
    vi.mocked(getNewsletterPublication).mockResolvedValue(null);
    vi.mocked(loadNewsletterIssue).mockResolvedValue(null);

    const res = await SCHEDULE(
      post('/api/admin/newsletters/schedule', {
        newsletterNumber: LEAD_MAGNET,
        sendAt: '2026-12-27T15:00:00.000Z',
      }),
    );

    expect(res.status).toBe(404);
    expect(loadNewsletterIssue).toHaveBeenCalledWith(LEAD_MAGNET);
  });
});
