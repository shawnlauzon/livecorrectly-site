import { NextRequest, NextResponse } from 'next/server';
import { getSubscriberById } from '@/lib/db';
import { isSubscriberId } from '@/lib/subscriber-cookie';
import { isAdminRequest } from '@/lib/admin-marker';
import { YEAR_AHEAD_ADD_ON_PATH, createYearAheadCheckout } from '@/lib/year-ahead';

/**
 * The add-on page's buttons post here (guided=yes|no, plus s=<subscriber id>
 * when known). Creates the Stripe Checkout Session and sends the buyer to it.
 */
export async function POST(request: NextRequest) {
  const form = await request.formData();
  const guided = form.get('guided') === 'yes';
  const s = form.get('s');
  // The admin following a reader's link checks out as nobody: the reader's email
  // isn't filled in (Stripe Link would text them) or attached to the order
  const subscriberId = isSubscriberId(s) && !isAdminRequest(request) ? s : null;
  const origin = request.nextUrl.origin;

  try {
    const subscriber = subscriberId ? await getSubscriberById(subscriberId) : null;
    const url = await createYearAheadCheckout({
      guided,
      origin,
      subscriber: subscriber ? { id: subscriber.id, email: subscriber.email } : undefined,
    });
    return NextResponse.redirect(url, 303);
  } catch (error) {
    console.error('[year-ahead] Could not create checkout session:', error);
    const back = new URL(YEAR_AHEAD_ADD_ON_PATH, origin);
    if (subscriberId) back.searchParams.set('s', subscriberId);
    back.searchParams.set('error', 'checkout');
    return NextResponse.redirect(back, 303);
  }
}
