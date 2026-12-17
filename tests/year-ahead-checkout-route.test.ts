import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

const { getSubscriberById, createYearAheadCheckout } = vi.hoisted(() => ({
  getSubscriberById: vi.fn(),
  createYearAheadCheckout: vi.fn(),
}));
vi.mock('@/lib/db', () => ({ getSubscriberById }));
vi.mock('@/lib/year-ahead', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/year-ahead')>()),
  createYearAheadCheckout,
}));

import { POST } from '@/app/api/year-ahead/checkout/route';

const ID = '123e4567-e89b-42d3-a456-426614174000';
const ORIGIN = 'https://www.livecorrectly.com';

function post(fields: Record<string, string>) {
  return POST(new NextRequest(`${ORIGIN}/api/year-ahead/checkout`, {
    method: 'POST',
    body: new URLSearchParams(fields),
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  }));
}

beforeEach(() => {
  getSubscriberById.mockReset();
  createYearAheadCheckout.mockReset();
  createYearAheadCheckout.mockResolvedValue('https://checkout.stripe.com/c/pay/cs_test_1');
});

describe('POST /api/year-ahead/checkout', () => {
  it('sends a known subscriber to Stripe with the add-on and their details', async () => {
    getSubscriberById.mockResolvedValue({ id: ID, email: 'a@b.co' });
    const res = await post({ guided: 'yes', s: ID });
    expect(res.status).toBe(303);
    expect(res.headers.get('location')).toBe('https://checkout.stripe.com/c/pay/cs_test_1');
    expect(createYearAheadCheckout).toHaveBeenCalledWith({
      guided: true, origin: ORIGIN, subscriber: { id: ID, email: 'a@b.co' },
    });
  });

  it('without a known subscriber, checks out anonymously and without the add-on', async () => {
    const res = await post({ guided: 'no' });
    expect(res.status).toBe(303);
    expect(createYearAheadCheckout).toHaveBeenCalledWith({ guided: false, origin: ORIGIN, subscriber: undefined });
    expect(getSubscriberById).not.toHaveBeenCalled();
  });

  it('ignores an id that is not a subscriber', async () => {
    getSubscriberById.mockResolvedValue(null);
    await post({ guided: 'no', s: ID });
    expect(createYearAheadCheckout).toHaveBeenCalledWith({ guided: false, origin: ORIGIN, subscriber: undefined });
  });

  it('when Stripe fails, returns to the add-on page with an error (and logs it)', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    getSubscriberById.mockResolvedValue({ id: ID, email: 'a@b.co' });
    createYearAheadCheckout.mockRejectedValue(new Error('stripe down'));
    const res = await post({ guided: 'yes', s: ID });
    expect(res.status).toBe(303);
    expect(res.headers.get('location')).toBe(`${ORIGIN}/year-ahead/add-on?s=${ID}&error=checkout`);
    expect(error).toHaveBeenCalled();
    error.mockRestore();
  });
});
