/**
 * Signing in or out (lib/admin-client-auth.ts) asks /api/admin/session for the
 * admin session cookie. In a test that would be a real request (happy-dom's
 * fetch reaches whatever answers on localhost), so answer it here. A test that
 * stubs fetch itself replaces this and sees the request.
 */
const realFetch = globalThis.fetch;

globalThis.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  if (new URL(url, 'http://localhost').pathname === '/api/admin/session') {
    return Promise.resolve(new Response(JSON.stringify({ ok: true }), { status: 200 }));
  }
  return realFetch(input, init);
}) as typeof fetch;
