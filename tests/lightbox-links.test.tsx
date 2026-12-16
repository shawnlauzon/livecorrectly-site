// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import * as React from 'react';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';

vi.mock('@/lib/analytics', () => ({ track: vi.fn() }));

import { track } from '@/lib/analytics';
import LightboxLinks from '@/components/lightbox-links';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const IMAGE = 'https://www.livecorrectly.com/i/a.jpg';

describe('LightboxLinks', () => {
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

  const mount = (hosts = ['livecorrectly.com'], href = IMAGE) =>
    act(() =>
      root.render(
        <LightboxLinks imageHosts={hosts} analytics={{ slug: 'giving-thanks', issue: 7 }}>
          <p>
            See <a href={href}>the chart</a> or <a href="https://example.com/x">this</a>
          </p>
        </LightboxLinks>,
      ),
    );

  const link = (text: string) => [...container.querySelectorAll('a')].find((a) => a.textContent === text)!;
  const dialog = () => container.querySelector('[role="dialog"]');

  /** Click and report whether the browser's own navigation was prevented. */
  const click = (el: Element, init: MouseEventInit = {}) => {
    const event = new MouseEvent('click', { bubbles: true, cancelable: true, button: 0, ...init });
    act(() => {
      el.dispatchEvent(event);
    });
    return event.defaultPrevented;
  };

  it('opens the image in a lightbox instead of navigating', () => {
    mount();
    expect(click(link('the chart'))).toBe(true);
    const d = dialog();
    expect(d?.getAttribute('aria-modal')).toBe('true');
    const img = d?.querySelector('img');
    expect(img?.getAttribute('src')).toBe(IMAGE);
    expect(img?.getAttribute('alt')).toBe('the chart');
  });

  it('records lightbox_open', () => {
    mount();
    click(link('the chart'));
    expect(track).toHaveBeenCalledWith('lightbox_open', { slug: 'giving-thanks', issue: 7 });
  });

  it('focuses the close button, and returns focus to the link on Escape', () => {
    mount();
    click(link('the chart'));
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Close');
    act(() => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    expect(dialog()).toBeNull();
    expect(document.activeElement).toBe(link('the chart'));
  });

  it('closes on the backdrop and the close button, not on the image', () => {
    mount();
    click(link('the chart'));
    click(dialog()!.querySelector('img')!);
    expect(dialog()).not.toBeNull();
    click(dialog()!);
    expect(dialog()).toBeNull();

    click(link('the chart'));
    click(dialog()!.querySelector('[aria-label="Close"]')!);
    expect(dialog()).toBeNull();
  });

  it.each([
    ['cmd-click', { metaKey: true }],
    ['ctrl-click', { ctrlKey: true }],
    ['shift-click', { shiftKey: true }],
    ['middle click', { button: 1 }],
  ])('leaves a %s to the browser', (_name, init) => {
    mount();
    expect(click(link('the chart'), init)).toBe(false);
    expect(dialog()).toBeNull();
  });

  it('ignores links that are not uploaded images', () => {
    mount();
    expect(click(link('this'))).toBe(false);
    expect(dialog()).toBeNull();
    expect(track).not.toHaveBeenCalled();
  });

  it('recognizes uploads on another own host passed in, e.g. local development', () => {
    mount(['localhost:3000'], 'http://localhost:3000/i/b.png');
    expect(click(link('the chart'))).toBe(true);
    expect(dialog()).not.toBeNull();
  });

  it('opens without an analytics event when none is given (the admin preview)', () => {
    act(() =>
      root.render(
        <LightboxLinks imageHosts={['livecorrectly.com']}>
          <a href={IMAGE}>the chart</a>
        </LightboxLinks>,
      ),
    );
    act(() => container.querySelector('a')!.click());
    expect(container.querySelector('[role=dialog]')).not.toBeNull();
    expect(track).not.toHaveBeenCalled();
  });
});
