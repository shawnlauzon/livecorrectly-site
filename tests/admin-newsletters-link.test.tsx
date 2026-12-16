// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

import AdminPage from '@/app/admin/page';
import { setAdminPassword } from '@/lib/admin-client-auth';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  setAdminPassword('test');
  vi.stubGlobal('fetch', vi.fn(async (url: string) => new Response(JSON.stringify(
    url === '/api/admin/subscribers' ? { subscribers: [], engagement: {}, unsubFrom: {} } : {},
  ))));
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe('admin subscribers page', () => {
  it('links to the newsletters page from the top', async () => {
    await act(async () => root.render(<AdminPage />));
    await act(async () => {});
    const header = container.querySelector('h1')?.parentElement;
    expect(header?.textContent).toContain('Registrations');
    const link = header?.querySelector('a[href="/admin/newsletters"]');
    expect(link?.textContent).toBe('Newsletters');
  });
});
