// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import * as React from 'react';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';

vi.mock('sonner', () => ({ toast: vi.fn() }));

import { toast } from 'sonner';
import { PostscriptLinkButton } from '@/app/admin/newsletters/[id]/[number]/postscript-link-button';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// Sets an input's value so React's onChange sees it
function typeInto(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
  setter.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

describe('PostscriptLinkButton', () => {
  let container: HTMLDivElement;
  let root: Root;
  let psInput: HTMLInputElement;
  const onLinked = vi.fn();

  beforeEach(() => {
    vi.mocked(toast).mockReset();
    onLinked.mockReset();
    psInput = document.createElement('input');
    psInput.value = 'Are you in Austin?';
    document.body.appendChild(psInput);
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    act(() => root.render(<PostscriptLinkButton getInput={() => psInput} onLinked={onLinked} />));
  });
  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    psInput.remove();
  });

  const button = () => container.querySelector<HTMLButtonElement>('button[aria-label="Link selected words"]')!;
  const addressBox = () => container.querySelector<HTMLInputElement>('input[aria-label="Link address"]');
  const form = () => container.querySelector('form')!;

  function openFor(start: number, end: number) {
    psInput.setSelectionRange(start, end);
    act(() => button().click());
  }

  it('asks for a selection first', () => {
    openFor(3, 3);
    expect(toast).toHaveBeenCalledWith('Select the words to link first.');
    expect(addressBox()).toBeNull();
  });

  it('links the selected words to {{local_url}}', () => {
    openFor(8, 17); // "in Austin"
    act(() => typeInto(addressBox()!, ' {{ local_url }} '));
    act(() => form().requestSubmit());
    expect(onLinked).toHaveBeenCalledWith('{{local_url}}', { original: 'Are you in Austin?', start: 8, end: 17 });
    expect(addressBox()).toBeNull();
  });

  it('adds https:// to a bare web address', () => {
    openFor(8, 17);
    act(() => typeInto(addressBox()!, 'luma.com/soulpreneurs'));
    act(() => form().requestSubmit());
    expect(onLinked).toHaveBeenCalledWith('https://luma.com/soulpreneurs', expect.anything());
  });

  it('refuses an address that is not one, and keeps the box open', () => {
    openFor(8, 17);
    act(() => typeInto(addressBox()!, 'not an address'));
    act(() => form().requestSubmit());
    expect(onLinked).not.toHaveBeenCalled();
    expect(container.textContent).toContain('Enter a web address');
    expect(addressBox()).not.toBeNull();
  });

  it('Cancel closes the box without linking', () => {
    openFor(8, 17);
    const cancel = [...container.querySelectorAll('button')].find((b) => b.textContent === 'Cancel')!;
    act(() => cancel.click());
    expect(addressBox()).toBeNull();
    expect(onLinked).not.toHaveBeenCalled();
  });

  it('links nothing, and says why, when the P.S. changed while the box was open', () => {
    openFor(8, 17);
    psInput.value = 'Are you really in Austin?';
    act(() => typeInto(addressBox()!, '{{local_url}}'));
    act(() => form().requestSubmit());
    expect(onLinked).not.toHaveBeenCalled();
    expect(toast).toHaveBeenCalledWith('The P.S. changed, so nothing was linked. Select the words and try again.');
    expect(addressBox()).toBeNull();
  });
});
