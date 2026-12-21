// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';

const { push } = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push, replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

import LeadMagnetsPage from '@/app/admin/lead-magnets/page';
import AdminPage from '@/app/admin/page';
import { setAdminPassword } from '@/lib/admin-client-auth';
import { adminEditorRedirect, leadMagnetAdminHref } from '@/lib/newsletter/lead-magnet';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  setAdminPassword('test');
  push.mockClear();
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    if (url === '/api/admin/lead-magnets' && init?.method === 'POST') return Response.json({ number: 20002 });
    if (url === '/api/admin/lead-magnets') {
      return Response.json({ leadMagnets: [{ number: 20001, title: 'Attract', slug: 'attract-clients', updatedAt: '2026-12-20T00:00:00Z' }] });
    }
    if (url === '/api/admin/subscribers') return Response.json({ subscribers: [], engagement: {}, unsubFrom: {} });
    return new Response('{}', { status: 500 });
  }));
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

const render = async (element: React.ReactElement) => {
  await act(async () => root.render(element));
  await act(async () => {});
};

describe('lead magnets in admin', () => {
  it('have their own page, linked from the top of /admin', async () => {
    await render(<AdminPage />);
    const link = container.querySelector('h1')?.parentElement?.querySelector('a[href="/admin/lead-magnets"]');
    expect(link?.textContent).toBe('Lead magnets');
  });

  it('list each one, opening at its own admin address', async () => {
    await render(<LeadMagnetsPage />);
    expect(container.querySelector('h1')?.textContent).toBe('Lead magnets');
    expect(container.querySelector('a[href="/admin/lead-magnets/20001"]')?.textContent).toBe('Attract');
    expect(container.textContent).not.toMatch(/newsletter/i);
  });

  it('open a new one in its editor', async () => {
    await render(<LeadMagnetsPage />);
    const button = [...container.querySelectorAll('button')].find(b => b.textContent === 'New lead magnet')!;
    await act(async () => button.click());
    expect(push).toHaveBeenCalledWith('/admin/lead-magnets/20002');
  });

  it('are edited at /admin/lead-magnets/<number>, and issues at their newsletter', () => {
    expect(leadMagnetAdminHref(20001)).toBe('/admin/lead-magnets/20001');
    // A lead magnet opened at an old newsletter address moves to its own
    expect(adminEditorRedirect({ leadMagnet: true, newsletterId: '1', number: 20001 })).toBe('/admin/lead-magnets/20001');
    expect(adminEditorRedirect({ leadMagnet: true, newsletterId: undefined, number: 20001 })).toBeNull();
    // An issue opened at a lead-magnet address goes back to the newsletters
    expect(adminEditorRedirect({ leadMagnet: false, newsletterId: undefined, number: 7 })).toBe('/admin/newsletters');
    expect(adminEditorRedirect({ leadMagnet: false, newsletterId: '1', number: 7 })).toBeNull();
  });
});
