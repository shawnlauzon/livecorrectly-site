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

const press = (key: string, handled = false) => act(() => {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
  if (handled) event.preventDefault(); // e.g. the slash menu closed itself
  document.dispatchEvent(event);
});

// happy-dom has no Fullscreen or Keyboard Lock API: stand in for the browser
let fullscreenElement: Element | null = null;
const setFullscreen = (el: Element | null) => {
  fullscreenElement = el;
  document.dispatchEvent(new Event('fullscreenchange'));
};
const requestFullscreen = vi.fn(async function (this: Element) { setFullscreen(this); });
const exitFullscreen = vi.fn(async () => { setFullscreen(null); });
const keyboard = { lock: vi.fn(async () => {}), unlock: vi.fn() };

beforeEach(() => {
  fullscreenElement = null;
  vi.clearAllMocks();
  Object.defineProperty(document, 'fullscreenElement', { configurable: true, get: () => fullscreenElement });
  Object.defineProperty(document, 'exitFullscreen', { configurable: true, value: exitFullscreen });
  Object.defineProperty(document.documentElement, 'requestFullscreen', { configurable: true, value: requestFullscreen });
  Object.defineProperty(navigator, 'keyboard', { configurable: true, value: keyboard });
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

  it('keeps Esc for the page where the browser allows it (Chrome, Edge)', async () => {
    await act(async () => focus.enter());
    expect(keyboard.lock).toHaveBeenCalledWith(['Escape']);
  });

  it('Escape leaves the browser full screen too', async () => {
    await act(async () => focus.enter());
    press('Escape');
    await act(async () => {});
    expect(exitFullscreen).toHaveBeenCalledTimes(1);
    expect(fullscreenElement).toBeNull();
    expect(keyboard.unlock).toHaveBeenCalled();
  });

  it('leaving the browser full screen its own way (held Esc, Safari, Firefox) leaves the mode', async () => {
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

  it('Escape leaves it, and the page scrolls again', async () => {
    await act(async () => focus.enter());
    press('Escape');
    await act(async () => {});
    expect(focus.active).toBe(false);
    expect(document.body.style.overflow).toBe('');
  });

  it('Escape that closed a menu in the editor does not leave it', async () => {
    await act(async () => focus.enter());
    press('Escape', true);
    expect(focus.active).toBe(true);
  });

  it('other keys do nothing', async () => {
    await act(async () => focus.enter());
    press('a');
    expect(focus.active).toBe(true);
  });
});
