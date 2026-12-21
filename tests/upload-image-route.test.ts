// @vitest-environment node
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { NextRequest } from 'next/server';

vi.mock('@vercel/blob', () => ({ put: vi.fn(async () => ({})) }));
vi.mock('@/lib/admin-auth', () => ({ checkAdminPassword: vi.fn(() => true) }));

import { POST } from '@/app/api/admin/upload-image/route';
import { PRODUCTION_URL } from '@/lib/site-url';

const upload = () => {
  const form = new FormData();
  form.append('file', new File(['x'], 'cover.jpg', { type: 'image/jpeg' }));
  return POST(new NextRequest('http://localhost:3000/api/admin/upload-image', {
    method: 'POST', headers: { authorization: 'Bearer pw' }, body: form,
  }));
};

describe('POST /api/admin/upload-image', () => {
  beforeEach(() => {
    vi.stubEnv('BLOB_READ_WRITE_TOKEN', 'token');
    vi.stubEnv('APP_URL', 'http://localhost:3000');
  });
  afterEach(() => vi.unstubAllEnvs());

  it("gives the live site's address even when uploaded locally: every environment shares the database", async () => {
    const { url } = await (await upload()).json();
    expect(url).toMatch(new RegExp(`^${PRODUCTION_URL}/i/newsletter-images/\\d+\\.jpg$`));
  });
});
