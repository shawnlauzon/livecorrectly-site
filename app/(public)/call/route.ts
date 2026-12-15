import { NextResponse } from 'next/server';
import { FREE_CALL_URL } from '@/lib/offers';

/**
 * livecorrectly.com/call: a short, lasting address for the free 15-minute
 * call, for emails. Forwards to the booking page set in
 * NEXT_PUBLIC_BOOKING_URL, so changing that changes every link already sent.
 * Temporary (307), since browsers remember a permanent redirect.
 */
export function GET() {
  return NextResponse.redirect(FREE_CALL_URL, 307);
}
