// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import * as React from 'react';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';

vi.mock('@/lib/analytics', () => ({ track: vi.fn() }));

import { track } from '@/lib/analytics';
import { STARTER } from '@/lib/offers';
import WelcomeBody from '@/app/(public)/newsletter/welcome/[step]/WelcomeBody';

const GUIDE = '/guide/buy?s=11111111-2222-3333-4444-555555555555';
const HTML = `<p>Get it: <a href="${GUIDE}">Get your guide</a>. Or <a href="mailto:x@y.z">Email me</a>.</p>`;

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe('WelcomeBody', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.mocked(track).mockReset();
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });
  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  const click = (text: string) => {
    const link = [...container.querySelectorAll('a')].find((a) => a.textContent === text)!;
    // Stop happy-dom from navigating
    link.addEventListener('click', (e) => e.preventDefault());
    act(() => link.click());
  };

  it('renders the email HTML', () => {
    act(() => root.render(<WelcomeBody html={HTML} guideHref={GUIDE} className="b" />));
    expect(container.querySelector('.b')?.innerHTML).toBe(HTML);
  });

  it('fires begin_checkout when the guide link is clicked, like other guide links', () => {
    act(() => root.render(<WelcomeBody html={HTML} guideHref={GUIDE} />));
    click('Get your guide');
    expect(track).toHaveBeenCalledWith('begin_checkout', {
      currency: 'USD',
      value: STARTER.price,
      items: [{ item_id: STARTER.id, item_name: STARTER.name, price: STARTER.price }],
      location: 'welcome_web',
    });
  });

  it('tracks nothing for other links', () => {
    act(() => root.render(<WelcomeBody html={HTML} guideHref={GUIDE} />));
    click('Email me');
    expect(track).not.toHaveBeenCalled();
  });

  it('tracks nothing when there is no guide link', () => {
    act(() => root.render(<WelcomeBody html={HTML} />));
    click('Get your guide');
    expect(track).not.toHaveBeenCalled();
  });
});
