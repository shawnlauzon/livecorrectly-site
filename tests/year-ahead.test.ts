import { describe, it, expect } from 'vitest';
import type Stripe from 'stripe';
import {
  YEAR_AHEAD_PRICE_ID,
  GUIDED_ADDON_PRICE_ID,
  yearAheadCheckoutParams,
  summarizeYearAheadSession,
} from '@/lib/year-ahead';

const ID = '123e4567-e89b-42d3-a456-426614174000';
const ORIGIN = 'https://www.livecorrectly.com';

describe('yearAheadCheckoutParams', () => {
  it('sells the year-ahead price alone when the add-on was declined', () => {
    const p = yearAheadCheckoutParams({ guided: false, origin: ORIGIN });
    expect(p.mode).toBe('payment');
    expect(p.line_items).toEqual([{ price: YEAR_AHEAD_PRICE_ID, quantity: 1 }]);
  });

  it('adds the Guided add-on price when chosen', () => {
    const p = yearAheadCheckoutParams({ guided: true, origin: ORIGIN });
    expect(p.line_items).toEqual([
      { price: YEAR_AHEAD_PRICE_ID, quantity: 1 },
      { price: GUIDED_ADDON_PRICE_ID, quantity: 1 },
    ]);
  });

  it('allows promotion codes and always creates a Stripe customer', () => {
    const p = yearAheadCheckoutParams({ guided: false, origin: ORIGIN });
    expect(p.allow_promotion_codes).toBe(true);
    expect(p.customer_creation).toBe('always');
  });

  it('returns to the thanks page with the session id placeholder', () => {
    const p = yearAheadCheckoutParams({ guided: false, origin: ORIGIN });
    expect(p.success_url).toBe(`${ORIGIN}/work-with-me/thanks?offer=year-ahead&session_id={CHECKOUT_SESSION_ID}`);
    expect(p.cancel_url).toBe(`${ORIGIN}/year-ahead/add-on`);
    expect(p.customer_email).toBeUndefined();
    expect(p.client_reference_id).toBeUndefined();
  });

  it('for a known subscriber: prefills the email, names them, and keeps them known after paying', () => {
    const p = yearAheadCheckoutParams({ guided: true, origin: ORIGIN, subscriber: { id: ID, email: 'a@b.co' } });
    expect(p.customer_email).toBe('a@b.co');
    expect(p.client_reference_id).toBe(ID);
    expect(p.success_url).toBe(`${ORIGIN}/work-with-me/thanks?offer=year-ahead&session_id={CHECKOUT_SESSION_ID}&s=${ID}`);
    expect(p.cancel_url).toBe(`${ORIGIN}/year-ahead/add-on?s=${ID}`);
    expect(p.metadata).toEqual({ offer: 'year-ahead', guided_addon: 'yes', subscriber_id: ID });
  });
});

function session(over: Partial<Stripe.Checkout.Session>, prices: string[]): Stripe.Checkout.Session {
  return {
    payment_status: 'paid',
    amount_total: 24700,
    line_items: { data: prices.map((id) => ({ price: { id } })) },
    ...over,
  } as unknown as Stripe.Checkout.Session;
}

describe('summarizeYearAheadSession', () => {
  it('a paid year-ahead order without the add-on', () => {
    expect(summarizeYearAheadSession(session({}, [YEAR_AHEAD_PRICE_ID]))).toEqual({
      paid: true, guided: false, amountTotal: 247,
    });
  });

  it('notices the Guided add-on in the line items', () => {
    expect(
      summarizeYearAheadSession(session({ amount_total: 29400 }, [YEAR_AHEAD_PRICE_ID, GUIDED_ADDON_PRICE_ID])),
    ).toEqual({ paid: true, guided: true, amountTotal: 294 });
  });

  it('a 100% promotion code counts as paid', () => {
    expect(
      summarizeYearAheadSession(session({ payment_status: 'no_payment_required', amount_total: 0 }, [YEAR_AHEAD_PRICE_ID])).paid,
    ).toBe(true);
  });

  it('an unpaid session is not paid', () => {
    expect(summarizeYearAheadSession(session({ payment_status: 'unpaid' }, [YEAR_AHEAD_PRICE_ID])).paid).toBe(false);
  });

  it('a session that is not a year-ahead order is not paid', () => {
    expect(summarizeYearAheadSession(session({}, ['price_other'])).paid).toBe(false);
  });
});
