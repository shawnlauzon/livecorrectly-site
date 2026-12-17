import { NextRequest, NextResponse } from 'next/server';
import { isSubscriberId } from '@/lib/subscriber-cookie';
import { setAustinLocal } from '@/lib/db';
import { isAdminRequest } from '@/lib/admin-marker';

/**
 * A reader's answer on the "Are you in Austin?" page: `{ local: boolean }`.
 * The id comes from their own newsletter link or remembered cookie, the same
 * credential that shows them their personalized pages. Their latest answer
 * replaces any earlier one (including the sign-up checkbox).
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isSubscriberId(id)) {
    return NextResponse.json({ error: 'Invalid ID format' }, { status: 400 });
  }

  const body: unknown = await request.json().catch(() => null);
  const local = (body as { local?: unknown } | null)?.local;
  if (typeof local !== 'boolean') {
    return NextResponse.json({ error: 'local must be true or false' }, { status: 400 });
  }
  // The admin following a reader's link (see lib/admin-marker.ts): change nothing for the reader
  if (isAdminRequest(request)) return NextResponse.json({ ok: true, adminPreview: true });

  try {
    const found = await setAustinLocal(id, local);
    if (!found) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('[austin] Failed to save answer:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
