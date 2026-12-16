// @vitest-environment happy-dom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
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

beforeEach(() => {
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

  it('covers the page: the page behind stops scrolling', () => {
    act(() => focus.enter());
    expect(focus.active).toBe(true);
    expect(document.body.style.overflow).toBe('hidden');
  });

  it('Escape leaves it, and the page scrolls again', () => {
    act(() => focus.enter());
    press('Escape');
    expect(focus.active).toBe(false);
    expect(document.body.style.overflow).toBe('');
  });

  it('Escape that closed a menu in the editor does not leave it', () => {
    act(() => focus.enter());
    press('Escape', true);
    expect(focus.active).toBe(true);
  });

  it('other keys do nothing', () => {
    act(() => focus.enter());
    press('a');
    expect(focus.active).toBe(true);
  });
});
