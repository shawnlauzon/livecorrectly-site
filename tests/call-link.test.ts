import { describe, it, expect } from 'vitest';
import { GET } from '@/app/(public)/call/route';
import { FREE_CALL_URL } from '@/lib/offers';

describe('/call', () => {
  it('forwards to the free 15-minute call booking page, temporarily so it can change later', async () => {
    const res = await GET();
    expect(res.status).toBe(307);
    expect(res.headers.get('location')).toBe(FREE_CALL_URL);
  });
});
