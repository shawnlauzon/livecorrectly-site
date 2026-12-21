import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

vi.mock('@/lib/email/chart-link', () => ({ requestChartLink: vi.fn() }));

import { requestChartLink } from '@/lib/email/chart-link';
import { POST } from '@/app/api/subscribers/chart-link/route';

function post(body: unknown) {
  return POST(new NextRequest('http://localhost/api/subscribers/chart-link', { method: 'POST', body: JSON.stringify(body) }));
}

describe('POST /api/subscribers/chart-link', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(requestChartLink).mockResolvedValue('sent');
  });

  it('passes a slug-shaped leadMagnetSlug through and answers { ok: true }', async () => {
    const res = await post({ email: 'pat@example.com', leadMagnetSlug: 'attract-clients' });
    expect(await res.json()).toEqual({ ok: true });
    expect(requestChartLink).toHaveBeenCalledWith({ email: 'pat@example.com', slug: undefined, leadMagnetSlug: 'attract-clients' });
  });

  it('ignores a malformed leadMagnetSlug', async () => {
    await post({ email: 'pat@example.com', leadMagnetSlug: '../admin' });
    expect(requestChartLink).toHaveBeenCalledWith({ email: 'pat@example.com', slug: undefined, leadMagnetSlug: undefined });
  });

  it('still answers { ok: true } when nobody is subscribed', async () => {
    vi.mocked(requestChartLink).mockResolvedValue('not_found');
    const res = await post({ email: 'nobody@example.com', leadMagnetSlug: 'attract-clients' });
    expect(await res.json()).toEqual({ ok: true });
  });
});
