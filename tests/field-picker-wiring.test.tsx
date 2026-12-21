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

const colors = { border: '#ccc' };
const typeAndEnter = async (text: string) => {
  const input = container.querySelector<HTMLInputElement>('input[type="search"]')!;
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
  await act(async () => {
    setter.call(input, text);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await act(async () => {
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
  });
};

describe('the if-then field picker', () => {
  it('shows the field of an existing condition without changing it', async () => {
    const onUpdate = vi.fn();
    await act(async () => root.render(
      <ChartConditionSelectors field="career_type" op="==" value="Advisor" colors={colors} onUpdate={onUpdate} />,
    ));
    expect(container.querySelector('button')!.textContent).toBe('Career Type');
    expect(onUpdate).not.toHaveBeenCalled();
  });

  it('shows a hand-written field by its key', async () => {
    await act(async () => root.render(
      <ChartConditionSelectors field="hand_written" op="==" value="x" colors={colors} onUpdate={() => {}} />,
    ));
    expect(container.querySelector('button')!.textContent).toBe('hand_written');
  });

  it('picking a field keeps the operator when it fits and starts at the first value', async () => {
    const onUpdate = vi.fn();
    await act(async () => root.render(
      <ChartConditionSelectors field="career_type" op="!=" value="Advisor" colors={colors} onUpdate={onUpdate} autoFocus />,
    ));
    await typeAndEnter('ty');
    expect(onUpdate).toHaveBeenCalledWith('type', '!=', 'Generator (any)');
  });

  it('picking a list field switches to its own operators', async () => {
    const onUpdate = vi.fn();
    await act(async () => root.render(
      <ChartConditionSelectors field="career_type" op="==" value="Advisor" colors={colors} onUpdate={onUpdate} autoFocus />,
    ));
    await typeAndEnter('other circ');
    expect(onUpdate).toHaveBeenCalledWith('other_circuit', 'has', 'Logical Sharing');
  });
});
