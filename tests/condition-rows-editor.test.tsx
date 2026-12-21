// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { ConditionRowsEditor } from '@/app/admin/newsletters/[id]/[number]/conditional-node';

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

function render(condition: string, onChange = vi.fn()) {
  act(() => root.render(<ConditionRowsEditor condition={condition} colors={{ border: '#ccc', text: '#333' }} onChange={onChange} />));
  return onChange;
}
const rows = () => [...container.querySelectorAll('[data-condition-row]')];
const joinSelect = () => container.querySelector<HTMLSelectElement>('select[aria-label="Join"]');
const button = (label: string) => [...container.querySelectorAll('button')].find(b => b.textContent === label || b.getAttribute('aria-label') === label)!;
function change(el: HTMLSelectElement | HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value')!.set!;
  act(() => {
    setter.call(el, value);
    el.dispatchEvent(new Event(el instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }));
  });
}

const TWO = 'career_type != "Initiator" and career_type != "Evaluator"';

describe('several conditions in one if-then', () => {
  it('shows one row per condition, with all of / any of only when there are several', () => {
    render('career_type == "Advisor"');
    expect(rows()).toHaveLength(1);
    expect(joinSelect()).toBeNull();
    render(TWO);
    expect(rows()).toHaveLength(2);
    expect(joinSelect()!.value).toBe('and');
    expect([...joinSelect()!.options].map(o => o.textContent)).toEqual(['all of', 'any of']);
  });

  it('switches all of to any of', () => {
    const onChange = render(TWO);
    change(joinSelect()!, 'or');
    expect(onChange).toHaveBeenCalledWith('career_type != "Initiator" or career_type != "Evaluator"');
  });

  it('adds a row and removes one', () => {
    const onChange = render('career_type == "Advisor"');
    act(() => button('+ condition').click());
    expect(onChange.mock.calls.at(-1)![0]).toMatch(/^career_type == "Advisor" and \S/);
    render(TWO, onChange);
    act(() => button('Remove condition 2').click());
    expect(onChange).toHaveBeenLastCalledWith('career_type != "Initiator"');
  });

  it('changes one row, keeping the others', () => {
    const onChange = render(TWO);
    const op = rows()[1].querySelectorAll('select')[1] as HTMLSelectElement; // [type, operator, value]
    change(op, '==');
    expect(onChange).toHaveBeenLastCalledWith('career_type != "Initiator" and career_type == "Evaluator"');
  });

  it('offers an (any) value only where it fits the join', () => {
    render(TWO);
    const values = [...(rows()[0].querySelectorAll('select')[2] as HTMLSelectElement).options].map(o => o.value);
    expect(values).toContain('Builder (any)'); // != (any) is an `and`
    render('career_type == "Advisor" and type == "Projector"');
    const eqValues = [...(rows()[0].querySelectorAll('select')[2] as HTMLSelectElement).options].map(o => o.value);
    expect(eqValues).not.toContain('Builder (any)'); // == (any) is an `or`
  });

  it('shows a condition it can’t read as text to edit', () => {
    const onChange = render('type == "Projector" and career_type == "Advisor" or type == "Reflector"');
    const input = container.querySelector<HTMLInputElement>('input[aria-label="Condition"]')!;
    expect(input.value).toBe('type == "Projector" and career_type == "Advisor" or type == "Reflector"');
    change(input, 'type == "Projector"');
    act(() => input.dispatchEvent(new FocusEvent('focusout', { bubbles: true })));
    expect(onChange).toHaveBeenLastCalledWith('type == "Projector"');
  });
});
