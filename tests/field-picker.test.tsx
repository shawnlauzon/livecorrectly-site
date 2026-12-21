// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { FieldPicker } from '@/app/admin/newsletters/[id]/[number]/field-picker';
import { EMAIL_FIELDS } from '@/lib/newsletter/email-fields';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const fields = EMAIL_FIELDS.map(f => ({ key: f.key, label: f.label }));
let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

const input = () => container.querySelector<HTMLInputElement>('input[type="search"]');
const type = async (text: string) => {
  const el = input()!;
  // React tracks the input's value; set it through the native setter so onChange fires
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
  await act(async () => {
    setter.call(el, text);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
};
const press = async (key: string) => {
  await act(async () => {
    input()!.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
  });
};
const highlighted = () => container.querySelector('[aria-selected="true"]')?.textContent;

describe('FieldPicker', () => {
  it('opens with the search focused when asked to', async () => {
    await act(async () => root.render(<FieldPicker fields={fields} value="" onPick={() => {}} autoFocus />));
    expect(document.activeElement).toBe(input());
  });

  it('picks Type from "t" and Enter', async () => {
    const onPick = vi.fn();
    await act(async () => root.render(<FieldPicker fields={fields} value="" onPick={onPick} autoFocus />));
    await type('t');
    expect(highlighted()).toBe('Type');
    await press('Enter');
    expect(onPick).toHaveBeenCalledWith('type', 'keyboard');
  });

  it('moves with the arrows and picks with Tab', async () => {
    const onPick = vi.fn();
    await act(async () => root.render(<FieldPicker fields={fields} value="" onPick={onPick} autoFocus />));
    await type('to');
    await press('ArrowDown');
    expect(highlighted()).toBe('Top Shadows');
    await press('ArrowUp');
    await press('Tab');
    expect(onPick).toHaveBeenCalledWith('top_shadow', 'keyboard');
  });

  it('calls onCancel on Escape', async () => {
    const onCancel = vi.fn();
    await act(async () => root.render(<FieldPicker fields={fields} value="" onPick={() => {}} onCancel={onCancel} autoFocus />));
    await press('Escape');
    expect(onCancel).toHaveBeenCalled();
  });

  it('shows the groups when nothing is typed, and picks on click', async () => {
    const onPick = vi.fn();
    await act(async () => root.render(<FieldPicker fields={fields} value="" onPick={onPick} autoFocus />));
    const headings = [...container.querySelectorAll('[role="presentation"]')].map(h => h.textContent);
    expect(headings.slice(0, 2)).toEqual(['Person', 'Type and decisions']);
    const option = [...container.querySelectorAll('[role="option"]')].find(o => o.textContent === 'Email')!;
    await act(async () => option.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true })));
    expect(onPick).toHaveBeenCalledWith('email', 'mouse');
  });

  it('shows the current field, or its key when it isn’t in the list', async () => {
    await act(async () => root.render(<FieldPicker fields={fields} value="career_type" onPick={() => {}} />));
    expect(container.querySelector('button')!.textContent).toBe('Career Type');
    await act(async () => root.render(<FieldPicker fields={fields} value="hand_written" onPick={() => {}} />));
    expect(container.querySelector('button')!.textContent).toBe('hand_written');
  });

  it('keeps its keys away from the editor around it', async () => {
    const outside = vi.fn();
    document.body.addEventListener('keydown', outside);
    await act(async () => root.render(<FieldPicker fields={fields} value="" onPick={() => {}} autoFocus />));
    await press('ArrowDown');
    document.body.removeEventListener('keydown', outside);
    expect(outside).not.toHaveBeenCalled();
  });
  it('stays open and focused when the list itself (its scrollbar) is pressed', async () => {
    await act(async () => root.render(<FieldPicker fields={fields} value="" onPick={() => {}} autoFocus />));
    const list = container.querySelector('[role="listbox"]')!;
    const down = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
    await act(async () => { list.dispatchEvent(down); });
    // Default prevented: the search line keeps focus, so its blur doesn't close the list
    expect(down.defaultPrevented).toBe(true);
    expect(container.querySelector('[role="listbox"]')).not.toBeNull();
  });

  it('shows a drop-down arrow, closed and open', async () => {
    await act(async () => root.render(<FieldPicker fields={fields} value="type" onPick={() => {}} />));
    expect(container.querySelector('[data-picker-chevron]')).not.toBeNull();
    await act(async () => { container.querySelector('button')!.click(); });
    expect(input()).not.toBeNull();
    expect(container.querySelector('[data-picker-chevron]')).not.toBeNull();
  });
  it('focuses its search once it is attached, when it opened detached (a bubble menu not yet shown)', async () => {
    const detached = document.createElement('div');
    const detachedRoot = createRoot(detached);
    await act(async () => detachedRoot.render(<FieldPicker fields={fields} value="" onPick={() => {}} autoFocus />));
    const search = detached.querySelector<HTMLInputElement>('input[type="search"]')!;
    expect(document.activeElement).not.toBe(search);

    await act(async () => { document.body.appendChild(detached); });
    // MutationObserver callbacks run as a microtask
    await act(async () => { await Promise.resolve(); });
    expect(document.activeElement).toBe(search);

    act(() => detachedRoot.unmount());
    detached.remove();
  });
});
