import Stripe from 'stripe';

let client: Stripe | null = null;

/**
 * The server-side Stripe client. Needs STRIPE_PAYMENT_SECRET_KEY: a restricted key that
 * can create and read Checkout Sessions and read Prices. Throws when it's unset,
 * so a missing key fails loudly instead of quietly selling nothing.
 */
export function getStripe(): Stripe {
  if (client) return client;
  const key = process.env.STRIPE_PAYMENT_SECRET_KEY;
  if (!key) throw new Error('STRIPE_PAYMENT_SECRET_KEY is not set: the site cannot create or read Stripe checkouts.');
  client = new Stripe(key);
  return client;
}

/** What a Checkout Session says about the order. */
export type CheckoutSummary = {
  /** Charged, in dollars: 0 for a fully discounted order (a 100%-off code) */
  amount: number | null;
  /** The email typed at checkout: not proven to be the buyer's */
  email: string | null;
};

/**
 * Reads back a Checkout Session. Null when Stripe can't be reached or the
 * session doesn't exist; logged, so the caller reports no revenue rather than
 * a guess and treats the buyer as unknown.
 */
export async function getCheckout(sessionId: string): Promise<CheckoutSummary | null> {
  try {
    const session = await getStripe().checkout.sessions.retrieve(sessionId);
    return {
      amount: session.amount_total === null ? null : session.amount_total / 100,
      email: session.customer_details?.email ?? null,
    };
  } catch (error) {
    console.error(`[stripe] Could not retrieve checkout session ${sessionId}:`, error);
    return null;
  }
}
