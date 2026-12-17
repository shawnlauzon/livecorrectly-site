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
