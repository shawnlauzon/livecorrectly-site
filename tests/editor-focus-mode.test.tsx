// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, useEffect } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { useFocusMode } from '@/app/admin/newsletters/[id]/[number]/focus-mode';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;
let focus: ReturnType<typeof useFocusMode>;

function Probe({ report }: { report: (f: ReturnType<typeof useFocusMode>) => void }) {
  const f = useFocusMode();
  useEffect(() => report(f));
  return null;
}

const press = (key: string) => act(() => {
  document.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
});

// happy-dom has no Fullscreen API: stand in for the browser
let fullscreenElement: Element | null = null;
const setFullscreen = (el: Element | null) => {
  fullscreenElement = el;
  document.dispatchEvent(new Event('fullscreenchange'));
};
const requestFullscreen = vi.fn(async function (this: Element) { setFullscreen(this); });
const exitFullscreen = vi.fn(async () => { setFullscreen(null); });

beforeEach(() => {
  fullscreenElement = null;
  vi.clearAllMocks();
  Object.defineProperty(document, 'fullscreenElement', { configurable: true, get: () => fullscreenElement });
  Object.defineProperty(document, 'exitFullscreen', { configurable: true, value: exitFullscreen });
  Object.defineProperty(document.documentElement, 'requestFullscreen', { configurable: true, value: requestFullscreen });
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => root.render(<Probe report={(f) => { focus = f; }} />));
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe('full-screen editor mode', () => {
  it('starts off, and the page scrolls normally', () => {
    expect(focus.active).toBe(false);
    expect(document.body.style.overflow).toBe('');
  });

  it('covers the page: the page behind stops scrolling', async () => {
    await act(async () => focus.enter());
    expect(focus.active).toBe(true);
    expect(document.body.style.overflow).toBe('hidden');
  });

  it('puts the browser in full screen, hiding its tabs and toolbar', async () => {
    await act(async () => focus.enter());
    expect(requestFullscreen).toHaveBeenCalledTimes(1);
    expect(fullscreenElement).toBe(document.documentElement);
  });

  it('leaving takes the browser out of full screen, and the page scrolls again', async () => {
    await act(async () => focus.enter());
    await act(async () => focus.exit());
    expect(focus.active).toBe(false);
    expect(exitFullscreen).toHaveBeenCalledTimes(1);
    expect(fullscreenElement).toBeNull();
    expect(document.body.style.overflow).toBe('');
  });

  it('Escape is left to the browser', async () => {
    await act(async () => focus.enter());
    press('Escape');
    expect(focus.active).toBe(true);
    expect(exitFullscreen).not.toHaveBeenCalled();
  });

  it('when the browser leaves full screen by itself, the mode leaves too', async () => {
    await act(async () => focus.enter());
    act(() => setFullscreen(null));
    expect(focus.active).toBe(false);
    expect(document.body.style.overflow).toBe('');
  });

  it('still covers the page when the browser refuses full screen', async () => {
    requestFullscreen.mockImplementationOnce(async () => { throw new Error('not allowed'); });
    await act(async () => focus.enter());
    expect(focus.active).toBe(true);
  });
});
