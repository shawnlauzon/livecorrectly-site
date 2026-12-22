import { NextRequest, NextResponse } from 'next/server';
import { checkAdminPassword } from '@/lib/admin-auth';
import { ADMIN_SESSION_COOKIE, ADMIN_SESSION_MAX_AGE, adminSessionToken } from '@/lib/admin-session';

/**
 * POST /api/admin/session: with the admin password (Authorization: Bearer),
 * sets the admin session cookie (lib/admin-session.ts).
 * DELETE /api/admin/session: removes it (sign-out; needs no password).
 */
export async function POST(request: NextRequest) {
  const password = request.headers.get('authorization')?.replace('Bearer ', '');
  if (!password || !checkAdminPassword(password)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const response = NextResponse.json({ ok: true });
  response.cookies.set(ADMIN_SESSION_COOKIE, adminSessionToken(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: ADMIN_SESSION_MAX_AGE,
  });
  return response;
}

export async function DELETE() {
  const response = NextResponse.json({ ok: true });
  response.cookies.set(ADMIN_SESSION_COOKIE, '', { path: '/', maxAge: 0 });
  return response;
}
