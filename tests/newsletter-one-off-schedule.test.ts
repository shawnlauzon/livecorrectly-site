import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { NextRequest } from 'next/server';
import type { RawNewsletterIssue } from '../lib/newsletter/loader';
import type { NewsletterSegment } from '../lib/db';

const broadcastsCreate = vi.fn();
const segmentsCreate = vi.fn();
const segmentsList = vi.fn();
const segmentsRemove = vi.fn();
const contactsUpdate = vi.fn();

vi.mock('../lib/admin-auth', () => ({
  checkAdminPassword: vi.fn((pwd: string) => pwd === 'secret'),
}));
vi.mock('../lib/db', () => ({
  getNewsletterDueSubscribers: vi.fn(),
  getNewsletterSubscribersByEmails: vi.fn(),
  getAllNewsletterSubscribers: vi.fn(),
  getSubscriberByEmail: vi.fn(),
  recordEmailSend: vi.fn(),
  insertNewsletterSchedule: vi.fn(),
  getScheduleForNewsletter: vi.fn(),
  updateNewsletterIssueLiquidMap: vi.fn(),
  getNewsletterPublication: vi.fn(),
  getNewsletterEngagementBatch: vi.fn(),
  getNewsletterSegments: vi.fn(),
  getNewsletterSegmentsForIssue: vi.fn(),
  insertNewsletterSegment: vi.fn(),
}));
vi.mock('../lib/newsletter/loader', () => ({
  loadNewsletterIssue: vi.fn(),
}));
vi.mock('../lib/resend/broadcasts', () => ({
  renderNewsletterForBroadcast: vi.fn(async () => ({ html: '<p>hi</p>', subject: 'Hello' })),
  renderNewsletterForBroadcastWithHtml: vi.fn(),
  syncContactProperties: vi.fn(),
  getBroadcastSender: () => ({ from: 'Shawn <shawn@example.com>', replyTo: undefined }),
}));
vi.mock('../lib/resend/contacts', () => ({
  getResendClient: () => ({
    broadcasts: { create: broadcastsCreate },
    segments: { create: segmentsCreate, list: segmentsList, remove: segmentsRemove },
    contacts: { update: contactsUpdate },
  }),
  createPropertyIfMissing: vi.fn(),
  deleteNewsletterProperties: vi.fn(),
}));
vi.mock('../lib/newsletter/segments', async importOriginal => ({
  ...(await importOriginal<typeof import('../lib/newsletter/segments')>()),
  addEmailsToSegment: vi.fn(),
  removeNewsletterSegment: vi.fn(),
  listSegmentContacts: vi.fn(),
}));
vi.mock('../lib/newsletter/notes', () => ({
  getNoteForSend: vi.fn(async () => null),
}));

import {
  getNewsletterSegments,
  getNewsletterSubscribersByEmails,
  getAllNewsletterSubscribers,
  getNewsletterDueSubscribers,
  getNewsletterSegmentsForIssue,
  getScheduleForNewsletter,
  getNewsletterPublication,
  recordEmailSend,
  insertNewsletterSchedule,
  insertNewsletterSegment,
} from '../lib/db';
import { loadNewsletterIssue } from '../lib/newsletter/loader';
import { addEmailsToSegment, listSegmentContacts } from '../lib/newsletter/segments';
import { POST } from '../app/api/admin/newsletters/schedule/route';
import { renderNewsletterForBroadcastWithHtml } from '../lib/resend/broadcasts';
import { nextRegularSendAt } from '../lib/newsletter/cadence';
import { getSubscriberByEmail, getNewsletterEngagementBatch } from '../lib/db';
import { createPropertyIfMissing } from '../lib/resend/contacts';
import shawnsChartData from './fixtures/shawns-chart.json';

function issue(overrides: Partial<RawNewsletterIssue>): RawNewsletterIssue {
  return {
    number: 10001,
    newsletterId: 1,
    subject: 'Hello',
    preview: '',
    slug: null,
    description: '',
    oldSlugs: [],
    rawPs: [],
    bodyJson: {},
    bodyHtml: '<p>hi</p>',
    liquidSectionMap: null,
    oneOff: true,
    updatedAt: '2026-10-20T00:00:00.000Z',
    createdAt: '2026-10-20T00:00:00.000Z',
    ...overrides,
  };
}

const segment: NewsletterSegment = {
  id: 7,
  newsletterId: 1,
  name: '2026-10-06 (from #4)',
  resendSegmentId: 'resend-seg-7',
  nextIssue: 6,
  createdAt: '2026-10-06T00:00:00.000Z',
};

const otherSegment: NewsletterSegment = {
  id: 8,
  newsletterId: 1,
  name: 'OGs',
  resendSegmentId: 'resend-seg-8',
  nextIssue: 9,
  createdAt: '2026-09-01T00:00:00.000Z',
};

const pat = { id: 'sub-1', email: 'pat@example.com', first_name: 'Pat', last_name: null, next_step: 6, chart: null };
const sam = { id: 'sub-2', email: 'sam@example.com', first_name: 'Sam', last_name: null, next_step: 6, chart: null };
const kim = { id: 'sub-3', email: 'kim@example.com', first_name: 'Kim', last_name: null, next_step: 9, chart: null };

function scheduleRequest(body: unknown): NextRequest {
  return new NextRequest('http://localhost/api/admin/newsletters/schedule', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: 'Bearer secret' },
    body: JSON.stringify(body),
  });
}

async function readEvents(res: Response): Promise<Record<string, unknown>[]> {
  const text = await res.text();
  return text.trim().split('\n').map(line => JSON.parse(line));
}

const sendAt = '2026-10-27T15:00:00.000Z';

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(getNewsletterPublication).mockResolvedValue(null);
  vi.mocked(getScheduleForNewsletter).mockResolvedValue(null);
  vi.mocked(getNewsletterSegments).mockResolvedValue([segment]);
  vi.mocked(listSegmentContacts).mockResolvedValue([
    { email: 'Pat@Example.com', firstName: 'Pat', lastName: null },
    { email: 'sam@example.com', firstName: 'Sam', lastName: null },
  ]);
  vi.mocked(getNewsletterSubscribersByEmails).mockResolvedValue([pat, sam] as never);
  vi.mocked(insertNewsletterSchedule).mockResolvedValue({ id: 31 } as never);
  broadcastsCreate.mockResolvedValue({ data: { id: 'bc-1' }, error: null });
  segmentsList.mockResolvedValue({ data: { data: [] }, error: null });
  segmentsRemove.mockResolvedValue({ data: {}, error: null });
  contactsUpdate.mockResolvedValue({ data: {}, error: null });
});

describe('scheduling a one-off issue', () => {
  it('requires a segment', async () => {
    vi.mocked(loadNewsletterIssue).mockResolvedValue(issue({}));
    const res = await POST(scheduleRequest({ newsletterNumber: 10001, sendAt }));
    expect(res.status).toBe(400);
    expect(broadcastsCreate).not.toHaveBeenCalled();
  });

  it('requires at least one segment', async () => {
    vi.mocked(loadNewsletterIssue).mockResolvedValue(issue({}));
    const res = await POST(scheduleRequest({ newsletterNumber: 10001, sendAt, segmentIds: [] }));
    expect(res.status).toBe(400);
    expect(broadcastsCreate).not.toHaveBeenCalled();
  });

  it('refuses the same segment twice', async () => {
    vi.mocked(loadNewsletterIssue).mockResolvedValue(issue({}));
    const res = await POST(scheduleRequest({ newsletterNumber: 10001, sendAt, segmentIds: [7, 7] }));
    expect(res.status).toBe(400);
    expect(broadcastsCreate).not.toHaveBeenCalled();
  });

  it('returns 404 for an unknown segment', async () => {
    vi.mocked(loadNewsletterIssue).mockResolvedValue(issue({}));
    const res = await POST(scheduleRequest({ newsletterNumber: 10001, sendAt, segmentIds: [99] }));
    expect(res.status).toBe(404);
    expect(broadcastsCreate).not.toHaveBeenCalled();
  });

  it('returns 422 when no one in the segment can receive it', async () => {
    vi.mocked(loadNewsletterIssue).mockResolvedValue(issue({}));
    vi.mocked(getNewsletterSubscribersByEmails).mockResolvedValue([]);
    const res = await POST(scheduleRequest({ newsletterNumber: 10001, sendAt, segmentIds: [7] }));
    expect(res.status).toBe(422);
  });

  it('returns 422 naming a chosen segment no one in which can receive it', async () => {
    vi.mocked(loadNewsletterIssue).mockResolvedValue(issue({}));
    vi.mocked(getNewsletterSegments).mockResolvedValue([segment, otherSegment]);
    vi.mocked(getNewsletterSubscribersByEmails)
      .mockResolvedValueOnce([pat, sam] as never)
      .mockResolvedValueOnce([]);
    const res = await POST(scheduleRequest({ newsletterNumber: 10001, sendAt, segmentIds: [7, 8] }));
    expect(res.status).toBe(422);
    expect((await res.json()).error).toContain('OGs');
    expect(broadcastsCreate).not.toHaveBeenCalled();
  });

  it("broadcasts to the chosen segment's contacts, without touching the series audience", async () => {
    vi.mocked(loadNewsletterIssue).mockResolvedValue(issue({}));
    const res = await POST(scheduleRequest({ newsletterNumber: 10001, sendAt, segmentIds: [7] }));
    const events = await readEvents(res);

    expect(events.find(e => e.step === 'error')).toBeUndefined();
    expect(listSegmentContacts).toHaveBeenCalledWith('resend-seg-7');
    expect(getNewsletterSubscribersByEmails).toHaveBeenCalledWith(['Pat@Example.com', 'sam@example.com']);

    // The series audience is never consulted, and no segment is created or added to
    expect(getNewsletterDueSubscribers).not.toHaveBeenCalled();
    expect(getNewsletterSegmentsForIssue).not.toHaveBeenCalled();
    expect(segmentsCreate).not.toHaveBeenCalled();
    expect(insertNewsletterSegment).not.toHaveBeenCalled();
    expect(addEmailsToSegment).not.toHaveBeenCalled();

    expect(broadcastsCreate).toHaveBeenCalledWith(expect.objectContaining({
      segmentId: 'resend-seg-7',
      scheduledAt: sendAt,
      name: expect.stringMatching(/^One-off 1 — /),
    }));
    expect(recordEmailSend).toHaveBeenCalledTimes(2);
    expect(recordEmailSend).toHaveBeenCalledWith(expect.objectContaining({
      subscriberId: 'sub-1',
      emailType: 'newsletter_10001',
      resendBroadcastId: 'bc-1',
    }));
    expect(insertNewsletterSchedule).toHaveBeenCalledWith(expect.objectContaining({
      newsletterNum: 10001,
      kind: 'broadcast',
      segmentId: 'resend-seg-7',
      newsletterSegmentId: 7,
      subscriberCount: 2,
    }));
    expect(events.at(-1)).toMatchObject({ step: 'complete', result: { contactCount: 2, broadcastIds: ['bc-1'] } });
  });

  it('schedules a separate broadcast to each chosen segment, at the same time', async () => {
    vi.mocked(loadNewsletterIssue).mockResolvedValue(issue({}));
    vi.mocked(getNewsletterSegments).mockResolvedValue([segment, otherSegment]);
    vi.mocked(listSegmentContacts).mockImplementation(async (id: string) => (
      id === 'resend-seg-7'
        ? [
            { email: 'pat@example.com', firstName: 'Pat', lastName: null },
            { email: 'sam@example.com', firstName: 'Sam', lastName: null },
          ]
        : [{ email: 'kim@example.com', firstName: 'Kim', lastName: null }]
    ));
    vi.mocked(getNewsletterSubscribersByEmails).mockImplementation(async (emails: string[]) => (
      [pat, sam, kim].filter(s => emails.includes(s.email)) as never
    ));
    broadcastsCreate
      .mockResolvedValueOnce({ data: { id: 'bc-7' }, error: null })
      .mockResolvedValueOnce({ data: { id: 'bc-8' }, error: null });
    vi.mocked(insertNewsletterSchedule)
      .mockResolvedValueOnce({ id: 31 } as never)
      .mockResolvedValueOnce({ id: 32 } as never);

    const res = await POST(scheduleRequest({ newsletterNumber: 10001, sendAt, segmentIds: [7, 8] }));
    const events = await readEvents(res);

    expect(events.find(e => e.step === 'error')).toBeUndefined();
    expect(segmentsCreate).not.toHaveBeenCalled();
    expect(addEmailsToSegment).not.toHaveBeenCalled();

    expect(broadcastsCreate).toHaveBeenCalledTimes(2);
    expect(broadcastsCreate).toHaveBeenCalledWith(expect.objectContaining({ segmentId: 'resend-seg-7', scheduledAt: sendAt }));
    expect(broadcastsCreate).toHaveBeenCalledWith(expect.objectContaining({ segmentId: 'resend-seg-8', scheduledAt: sendAt }));

    // Each recipient's send is recorded against the broadcast that reaches them
    expect(recordEmailSend).toHaveBeenCalledTimes(3);
    expect(recordEmailSend).toHaveBeenCalledWith(expect.objectContaining({ subscriberId: 'sub-1', resendBroadcastId: 'bc-7' }));
    expect(recordEmailSend).toHaveBeenCalledWith(expect.objectContaining({ subscriberId: 'sub-2', resendBroadcastId: 'bc-7' }));
    expect(recordEmailSend).toHaveBeenCalledWith(expect.objectContaining({ subscriberId: 'sub-3', resendBroadcastId: 'bc-8' }));

    expect(insertNewsletterSchedule).toHaveBeenCalledTimes(2);
    expect(insertNewsletterSchedule).toHaveBeenCalledWith(expect.objectContaining({
      broadcastId: 'bc-7', segmentId: 'resend-seg-7', newsletterSegmentId: 7, subscriberCount: 2,
    }));
    expect(insertNewsletterSchedule).toHaveBeenCalledWith(expect.objectContaining({
      broadcastId: 'bc-8', segmentId: 'resend-seg-8', newsletterSegmentId: 8, subscriberCount: 1,
    }));
    expect(events.at(-1)).toMatchObject({
      step: 'complete',
      result: { contactCount: 3, broadcastIds: ['bc-7', 'bc-8'] },
    });
  });
});

describe('scheduling a series issue', () => {
  it('refuses a chosen segment', async () => {
    vi.mocked(loadNewsletterIssue).mockResolvedValue(issue({ number: 6, oneOff: false }));
    const res = await POST(scheduleRequest({ newsletterNumber: 6, sendAt, segmentIds: [7] }));
    expect(res.status).toBe(400);
    expect(broadcastsCreate).not.toHaveBeenCalled();
  });
});

describe('scheduling a one-off issue to everyone', () => {
  beforeEach(() => {
    vi.mocked(loadNewsletterIssue).mockResolvedValue(issue({}));
    vi.mocked(getAllNewsletterSubscribers).mockResolvedValue([pat, sam, kim] as never);
    vi.mocked(addEmailsToSegment).mockResolvedValue(3);
    segmentsCreate.mockResolvedValue({ data: { id: 'resend-everyone' }, error: null });
  });

  it('broadcasts once to a temporary segment holding every subscriber who can receive newsletters', async () => {
    const res = await POST(scheduleRequest({ newsletterNumber: 10001, sendAt, everyone: true }));
    const events = await readEvents(res);
    expect(events.at(-1)).toMatchObject({ step: 'complete', result: { kind: 'everyone', contactCount: 3 } });

    expect(segmentsCreate).toHaveBeenCalledTimes(1);
    expect(segmentsCreate.mock.calls[0][0].name).toMatch(/^everyone_10001_/);
    expect(addEmailsToSegment).toHaveBeenCalledWith(
      'resend-everyone',
      ['pat@example.com', 'sam@example.com', 'kim@example.com'],
      expect.any(Function),
    );
    expect(broadcastsCreate).toHaveBeenCalledTimes(1);
    expect(broadcastsCreate.mock.calls[0][0]).toMatchObject({ segmentId: 'resend-everyone', scheduledAt: sendAt });
  });

  it('records the schedule as an everyone send with no persistent segment', async () => {
    await readEvents(await POST(scheduleRequest({ newsletterNumber: 10001, sendAt, everyone: true })));
    expect(insertNewsletterSchedule).toHaveBeenCalledTimes(1);
    expect(insertNewsletterSchedule).toHaveBeenCalledWith(expect.objectContaining({
      kind: 'everyone',
      broadcastId: 'bc-1',
      segmentId: 'resend-everyone',
      newsletterSegmentId: null,
      subscriberCount: 3,
    }));
    expect(recordEmailSend).toHaveBeenCalledTimes(3);
    expect(insertNewsletterSegment).not.toHaveBeenCalled();
  });

  it('does not look at the persistent segments', async () => {
    await readEvents(await POST(scheduleRequest({ newsletterNumber: 10001, sendAt, everyone: true })));
    expect(listSegmentContacts).not.toHaveBeenCalled();
  });

  it('clears leftover test segments first so the temporary segment fits the Resend limit', async () => {
    segmentsList.mockResolvedValue({
      data: { data: [{ id: 'old-test', name: 'newsletter_10_test_1' }, { id: 'ogs', name: 'segment_OGs' }] },
      error: null,
    });
    await readEvents(await POST(scheduleRequest({ newsletterNumber: 10001, sendAt, everyone: true })));
    expect(segmentsRemove).toHaveBeenCalledWith('old-test');
    expect(segmentsRemove).not.toHaveBeenCalledWith('ogs');
    expect(segmentsRemove.mock.invocationCallOrder[0]).toBeLessThan(segmentsCreate.mock.invocationCallOrder[0]);
  });

  it('removes the temporary segment again if the broadcast cannot be created', async () => {
    broadcastsCreate.mockResolvedValue({ data: null, error: { message: 'nope' } });
    const events = await readEvents(await POST(scheduleRequest({ newsletterNumber: 10001, sendAt, everyone: true })));
    expect(events.at(-1)).toMatchObject({ step: 'error' });
    expect(segmentsRemove).toHaveBeenCalledWith('resend-everyone');
    expect(insertNewsletterSchedule).not.toHaveBeenCalled();
  });

  it('refuses everyone combined with chosen segments', async () => {
    const res = await POST(scheduleRequest({ newsletterNumber: 10001, sendAt, everyone: true, segmentIds: [7] }));
    expect(res.status).toBe(400);
    expect(broadcastsCreate).not.toHaveBeenCalled();
  });

  it('refuses everyone for a series issue', async () => {
    vi.mocked(loadNewsletterIssue).mockResolvedValue(issue({ number: 6, oneOff: false }));
    const res = await POST(scheduleRequest({ newsletterNumber: 6, sendAt, everyone: true }));
    expect(res.status).toBe(400);
    expect(broadcastsCreate).not.toHaveBeenCalled();
  });

  it('returns 422 when no one can receive newsletters', async () => {
    vi.mocked(getAllNewsletterSubscribers).mockResolvedValue([]);
    const res = await POST(scheduleRequest({ newsletterNumber: 10001, sendAt, everyone: true }));
    expect(res.status).toBe(422);
    expect(segmentsCreate).not.toHaveBeenCalled();
  });
});

describe('time-dependent values (yearly cycle, milestone) are as of the send time', () => {
  // Shawn: Design date Jan 10, birthday Apr 7. Scheduled on Jan 20 (Design to
  // birthday) for May 1 (the month after the birthday).
  const scheduledOn = new Date('2027-01-20T17:00:00Z');
  const sendsOn = '2027-05-01T17:00:00.000Z';
  const shawn = {
    id: 'sub-9',
    email: 'shawn@example.com',
    first_name: 'Shawn',
    last_name: null,
    next_step: 6,
    chart: (shawnsChartData[0] as unknown as { chart: unknown }).chart,
  };
  const yearlyCycleIssue = issue({
    bodyHtml: '<p>Hi</p><p>{% if yearly_cycle == "Month after birthday" %}AFTER{% else %}BEFORE{% endif %}</p><p>{{ days_from_birthday }} days</p>',
  });

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(scheduledOn);
    vi.mocked(loadNewsletterIssue).mockResolvedValue(yearlyCycleIssue);
    vi.mocked(getNewsletterSubscribersByEmails).mockResolvedValue([shawn] as never);
    vi.mocked(renderNewsletterForBroadcastWithHtml).mockResolvedValue({ html: '<p>hi</p>', subject: 'Hello' } as never);
    vi.mocked(getNewsletterEngagementBatch).mockResolvedValue(new Map());
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  const sectionValues = () =>
    contactsUpdate.mock.calls.flatMap(([arg]) => Object.values((arg as { properties: Record<string, string> }).properties));

  it('sets values shown as text as properties of the issue, as of the send time', async () => {
    await readEvents(await POST(scheduleRequest({ newsletterNumber: 10001, sendAt: sendsOn, segmentIds: [7] })));
    expect(contactsUpdate).toHaveBeenCalledWith(expect.objectContaining({
      email: 'shawn@example.com',
      properties: expect.objectContaining({ n1_10001_days_from_birthday: '24' }),
    }));
  });

  it('renders personalized sections as of the send time', async () => {
    const events = await readEvents(await POST(scheduleRequest({ newsletterNumber: 10001, sendAt: sendsOn, segmentIds: [7] })));
    expect(events.find(e => e.step === 'error')).toBeUndefined();
    const values = sectionValues();
    expect(values.some(v => v.includes('AFTER'))).toBe(true);
    expect(values.some(v => v.includes('BEFORE'))).toBe(false);
  });

  it('renders postscripts with variables per reader, as of the send time, even with a plain body', async () => {
    vi.mocked(loadNewsletterIssue).mockResolvedValue(issue({
      bodyHtml: '<p>Hi</p>',
      rawPs: ['Plain', "{{ first_name }}, it's been {{ days_from_birthday }} days"],
    }));
    const events = await readEvents(await POST(scheduleRequest({ newsletterNumber: 10001, sendAt: sendsOn, segmentIds: [7] })));
    expect(events.find(e => e.step === 'error')).toBeUndefined();
    expect(createPropertyIfMissing).toHaveBeenCalledWith('n1_10001_ps2');
    expect(contactsUpdate).toHaveBeenCalledWith(expect.objectContaining({
      email: 'shawn@example.com',
      properties: expect.objectContaining({ n1_10001_ps2: "Shawn, it's been 24 days" }),
    }));
    expect(renderNewsletterForBroadcastWithHtml).toHaveBeenCalled();
  });

  it('uses the next regular send time for a test send', async () => {
    const publication = { id: 1, name: 'Permission Slip', sendWeekday: 3, sendTime: '09:00', timezone: 'America/Chicago' };
    vi.mocked(getNewsletterPublication).mockResolvedValue(publication);
    vi.mocked(getSubscriberByEmail).mockResolvedValue(shawn as never);
    await readEvents(await POST(scheduleRequest({ newsletterNumber: 10001, test: true })));
    const nextSend = nextRegularSendAt(publication, scheduledOn)!;
    const birthday = new Date('2027-04-07T00:00:00Z'); // Apr 7, before the next send (Jan 20 + up to a week)
    const daysUntil = Math.round((birthday.getTime() - Date.UTC(nextSend.getUTCFullYear(), nextSend.getUTCMonth(), nextSend.getUTCDate())) / 86_400_000);
    expect(contactsUpdate).toHaveBeenCalledWith(expect.objectContaining({
      properties: expect.objectContaining({ n1_10001_days_from_birthday: String(daysUntil) }),
    }));
  });
});
