// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import * as React from 'react';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';

vi.mock('@/lib/analytics', () => ({ track: vi.fn() }));
const { cookieGet } = vi.hoisted(() => ({ cookieGet: vi.fn() }));
vi.mock('next/headers', () => ({ cookies: async () => ({ get: cookieGet }) }));

import RememberSubscriber from '@/components/remember-subscriber';
import AustinAnswer from '@/app/(public)/austin/AustinAnswer';
import ResubscribePrompt from '@/components/resubscribe-prompt';
import { AUSTIN_COPY } from '@/app/(public)/austin/copy';
import { ADMIN_MARKER_COOKIE, ADMIN_PREVIEW_COPY, markAdminBrowser, unmarkAdminBrowser } from '@/lib/admin-marker';
import { SUBSCRIBER_COOKIE } from '@/lib/subscriber-cookie';
import { getRememberedSubscriberId } from '@/lib/subscriber-cookie-server';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const ID = '11111111-1111-4111-8111-111111111111';
let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  unmarkAdminBrowser();
  document.cookie = `${SUBSCRIBER_COOKIE}=; Path=/; Max-Age=0`;
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

// An emptied cookie counts as forgotten (this test environment keeps it with no value)
const remembered = () =>
  document.cookie.split('; ').find((c) => c.startsWith(`${SUBSCRIBER_COOKIE}=`) && c !== `${SUBSCRIBER_COOKIE}=`);
const press = async (text: string) => {
  const button = [...container.querySelectorAll('button')].find((b) => b.textContent === text)!;
  await act(async () => button.click());
};

describe('in the admin browser', () => {
  it('a reader\'s link is not remembered', () => {
    markAdminBrowser();
    act(() => root.render(<RememberSubscriber id={ID} />));
    expect(remembered()).toBeUndefined();
  });

  it('becoming the admin browser forgets any reader remembered earlier', () => {
    document.cookie = `${SUBSCRIBER_COOKIE}=${ID}; Path=/`;
    markAdminBrowser();
    expect(remembered()).toBeUndefined();
  });

  it('pages ignore a remembered reader', async () => {
    cookieGet.mockImplementation((name: string) =>
      name === ADMIN_MARKER_COOKIE ? { value: '1' } : name === SUBSCRIBER_COOKIE ? { value: ID } : undefined,
    );
    expect(await getRememberedSubscriberId()).toBeNull();
    cookieGet.mockImplementation((name: string) => (name === SUBSCRIBER_COOKIE ? { value: ID } : undefined));
    expect(await getRememberedSubscriberId()).toBe(ID);
  });

  it('the Austin page says nothing was saved', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ ok: true, adminPreview: true })));
    act(() => root.render(<AustinAnswer subscriberId={ID} saved={null} />));
    await press(AUSTIN_COPY.yes);
    expect(container.textContent).toContain(ADMIN_PREVIEW_COPY.notSaved);
    expect(container.textContent).not.toContain(AUSTIN_COPY.yesThanks);
  });

  it('Resubscribe says nothing was saved', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ ok: true, adminPreview: true })));
    act(() => root.render(<ResubscribePrompt subscriberId={ID} sendDay="Thursday" location="test" />));
    await press('Resubscribe');
    expect(container.textContent).toContain(ADMIN_PREVIEW_COPY.notSaved);
    expect(container.textContent).not.toContain('Welcome back');
  });
});

describe('for a real reader', () => {
  it('their link is remembered, and their answer thanks them', async () => {
    act(() => root.render(<RememberSubscriber id={ID} />));
    expect(remembered()).toBe(`${SUBSCRIBER_COOKIE}=${ID}`);
    act(() => root.unmount());
    root = createRoot(container);
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ ok: true })));
    act(() => root.render(<AustinAnswer subscriberId={ID} saved={null} />));
    await press(AUSTIN_COPY.yes);
    expect(container.textContent).toContain(AUSTIN_COPY.yesThanks);
  });
});
