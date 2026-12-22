import { describe, it, expect, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import { ADMIN_SESSION_COOKIE, adminSessionToken, isAdminSessionToken } from '@/lib/admin-session';
import { POST, DELETE } from '@/app/api/admin/session/route';

beforeEach(() => {
  process.env.ADMIN_PASSWORD = 'secret';
});

const post = (password?: string) => POST(new NextRequest('http://localhost/api/admin/session', {
  method: 'POST',
  headers: password ? { authorization: `Bearer ${password}` } : {},
}));

describe('the admin session cookie', () => {
  it('is set, httpOnly, only with the admin password', async () => {
    expect((await post('wrong')).status).toBe(401);
    expect((await post()).status).toBe(401);
    const res = await post('secret');
    expect(res.status).toBe(200);
    const cookie = res.cookies.get(ADMIN_SESSION_COOKIE);
    expect(cookie?.value).toBe(adminSessionToken());
    expect(cookie?.httpOnly).toBe(true);
  });

  it('is not the password, and a changed password ends every session', () => {
    const token = adminSessionToken();
    expect(token).not.toContain('secret');
    expect(isAdminSessionToken(token)).toBe(true);
    expect(isAdminSessionToken('1')).toBe(false);
    expect(isAdminSessionToken(undefined)).toBe(false);
    process.env.ADMIN_PASSWORD = 'changed';
    expect(isAdminSessionToken(token)).toBe(false);
  });

  it('is removed on sign-out', async () => {
    const res = await DELETE();
    expect(res.cookies.get(ADMIN_SESSION_COOKIE)?.value).toBe('');
  });
});
