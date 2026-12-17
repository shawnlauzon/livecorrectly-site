import type Stripe from 'stripe';
import { getStripe } from '@/lib/stripe';

/**
 * The Your year ahead funnel: offer page (/year-ahead) → Guided add-on page
 * (/year-ahead/add-on) → Stripe Checkout created here → /work-with-me/thanks.
 * Amounts live in Stripe; these ids name the prices sold.
 */
export const YEAR_AHEAD_OFFER_ID = 'year-ahead';
/** 90-minute Your year ahead session, with the Starter guide and a Your year ahead guide, at its discounted funnel price (the amount lives in Stripe). */
export const YEAR_AHEAD_PRICE_ID = 'price_1UnhTxFky1h4gzbymsJB1hv0';
/** Guided session sold as an add-on to Your year ahead, at its discounted price. */
export const GUIDED_ADDON_PRICE_ID = 'price_1UngiLFky1h4gzbyIW09GKSf';

export const YEAR_AHEAD_ADD_ON_PATH = '/year-ahead/add-on';

type Buyer = { id: string; email: string };

/**
 * The Checkout Session for a Your year ahead order, with the Guided add-on
 * when chosen. A known subscriber's email is prefilled and their id rides
 * along (client_reference_id, metadata, and ?s= on the way back), so the thanks
 * page knows them without asking for birth details again.
 */
export function yearAheadCheckoutParams({
  guided,
  origin,
  subscriber,
}: {
  guided: boolean;
  origin: string;
  subscriber?: Buyer;
}): Stripe.Checkout.SessionCreateParams {
  const back = subscriber ? `?s=${subscriber.id}` : '';
  return {
    mode: 'payment',
    line_items: [
      { price: YEAR_AHEAD_PRICE_ID, quantity: 1 },
      ...(guided ? [{ price: GUIDED_ADDON_PRICE_ID, quantity: 1 }] : []),
    ],
    allow_promotion_codes: true,
    // A customer record for every purchase, so purchases can be tied to a Stripe customer
    customer_creation: 'always',
    ...(subscriber && { customer_email: subscriber.email, client_reference_id: subscriber.id }),
    metadata: {
      offer: YEAR_AHEAD_OFFER_ID,
      guided_addon: guided ? 'yes' : 'no',
      ...(subscriber && { subscriber_id: subscriber.id }),
    },
    // {CHECKOUT_SESSION_ID} is filled in by Stripe
    success_url:
      `${origin}/work-with-me/thanks?offer=${YEAR_AHEAD_OFFER_ID}&session_id={CHECKOUT_SESSION_ID}` +
      (subscriber ? `&s=${subscriber.id}` : ''),
    cancel_url: `${origin}${YEAR_AHEAD_ADD_ON_PATH}${back}`,
  };
}

/** Creates the Checkout Session and returns the Stripe page to send the buyer to. */
export async function createYearAheadCheckout(args: Parameters<typeof yearAheadCheckoutParams>[0]): Promise<string> {
  const session = await getStripe().checkout.sessions.create(yearAheadCheckoutParams(args));
  if (!session.url) throw new Error(`Stripe returned checkout session ${session.id} without a url`);
  return session.url;
}

export type YearAheadPurchase = {
  /** Paid (or fully discounted) and really a Your year ahead order */
  paid: boolean;
  /** The Guided add-on is in the order */
  guided: boolean;
  /** What was charged, in dollars */
  amountTotal: number | null;
};

/** What a Checkout Session (with line_items expanded) says was bought. */
export function summarizeYearAheadSession(session: Stripe.Checkout.Session): YearAheadPurchase {
  const priceIds = (session.line_items?.data ?? []).map((item) => item.price?.id);
  const settled = session.payment_status === 'paid' || session.payment_status === 'no_payment_required';
  return {
    paid: settled && priceIds.includes(YEAR_AHEAD_PRICE_ID),
    guided: priceIds.includes(GUIDED_ADDON_PRICE_ID),
    amountTotal: session.amount_total === null || session.amount_total === undefined ? null : session.amount_total / 100,
  };
}

/**
 * Looks up a Your year ahead order. Null when Stripe can't be reached or the
 * session doesn't exist: logged, and the thanks page then still shows the
 * year-ahead booking link and says Shawn will email.
 */
export async function getYearAheadPurchase(sessionId: string): Promise<YearAheadPurchase | null> {
  try {
    const session = await getStripe().checkout.sessions.retrieve(sessionId, { expand: ['line_items'] });
    return summarizeYearAheadSession(session);
  } catch (error) {
    console.error(`[year-ahead] Could not retrieve checkout session ${sessionId}:`, error);
    return null;
  }
}

export type YearAheadPrices = { yearAhead: number; guided: number };

const PRICE_TTL_MS = 10 * 60 * 1000;
let priceCache: { at: number; prices: YearAheadPrices } | null = null;

/** Dollars charged for each price, read from Stripe (kept for ten minutes). */
export async function getYearAheadPrices(): Promise<YearAheadPrices> {
  if (priceCache && Date.now() - priceCache.at < PRICE_TTL_MS) return priceCache.prices;
  const stripe = getStripe();
  const [yearAhead, guided] = await Promise.all([
    stripe.prices.retrieve(YEAR_AHEAD_PRICE_ID),
    stripe.prices.retrieve(GUIDED_ADDON_PRICE_ID),
  ]);
  const dollars = (price: Stripe.Price) => {
    if (price.unit_amount === null) throw new Error(`Stripe price ${price.id} has no fixed amount`);
    return price.unit_amount / 100;
  };
  const prices = { yearAhead: dollars(yearAhead), guided: dollars(guided) };
  priceCache = { at: Date.now(), prices };
  return prices;
}
