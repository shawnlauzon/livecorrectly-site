// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { ChartConditionSelectors } from '@/app/admin/newsletters/[id]/[number]/conditional-node';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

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

function render(field: string, op: string, value: string, onUpdate = vi.fn()) {
  act(() => {
    root.render(<ChartConditionSelectors field={field} op={op} value={value} colors={{ border: '#ccc' }} onUpdate={onUpdate} />);
  });
  return onUpdate;
}

// The field is a search picker, not a select: the selects are the operator, then the unit
const selects = () => [...container.querySelectorAll('select')];

/** Open the field picker, search, and take the best match. */
function pickField(search: string) {
  act(() => container.querySelector('button')!.click());
  const input = container.querySelector<HTMLInputElement>('input[type="search"]')!;
  change(input, search);
  act(() => {
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
  });
}

function change(el: HTMLInputElement | HTMLSelectElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value')!.set!;
  act(() => {
    setter.call(el, value);
    el.dispatchEvent(new Event(el instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }));
  });
}

describe('Time to Nearest Milestone in the condition editor', () => {
  it('offers < and >, an amount and a unit', () => {
    render('time_to_nearest_milestone', '<', '6 months');
    const [ops, units] = selects();
    expect([...ops.options].map(o => o.value)).toEqual(['<', '>']);
    expect((container.querySelector('input[type="number"]') as HTMLInputElement).value).toBe('6');
    expect([...units.options].map(o => o.value)).toEqual(['days', 'months', 'years']);
    expect(units.value).toBe('months');
  });

  it('updates the amount and the unit', () => {
    const onUpdate = render('time_to_nearest_milestone', '<', '6 months');
    change(container.querySelector('input[type="number"]') as HTMLInputElement, '9');
    expect(onUpdate).toHaveBeenLastCalledWith('time_to_nearest_milestone', '<', '9 months');
    change(selects()[1], 'years');
    expect(onUpdate).toHaveBeenLastCalledWith('time_to_nearest_milestone', '<', '6 years');
  });

  it('starts at < 6 months when the field is picked', () => {
    const onUpdate = render('career_type', '==', 'Initiator');
    pickField('time to nearest');
    expect(onUpdate).toHaveBeenLastCalledWith('time_to_nearest_milestone', '<', '6 months');
  });
});
