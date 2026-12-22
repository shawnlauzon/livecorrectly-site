// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import * as React from 'react';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';

vi.mock('sonner', () => ({ toast: vi.fn() }));
// The page picker's lists (no network in a test)
vi.mock('@/app/admin/newsletters/[id]/[number]/issue-list', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/app/admin/newsletters/[id]/[number]/issue-list')>()),
  fetchNewsletterIssues: vi.fn(async () => []),
  getCachedNewsletterIssues: vi.fn(() => []),
}));
vi.mock('@/app/admin/newsletters/[id]/[number]/lead-magnet-list', () => ({
  fetchPlaceableLeadMagnets: vi.fn(async () => []),
}));

import { toast } from 'sonner';
import { LinkedTextBox } from '@/app/admin/newsletters/[id]/[number]/linked-text-box';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe('LinkedTextBox', () => {
  let container: HTMLDivElement;
  let root: Root;
  const onChange = vi.fn();

  beforeEach(async () => {
    vi.mocked(toast).mockReset();
    onChange.mockReset();
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => {
      root.render(
        <LinkedTextBox
          value={'Live in Austin? <a href="{{local_url}}">Let me know</a> so I can invite you.'}
          onChange={onChange}
          multiline
          currentNumber={null}
          ariaLabel="Note"
        />,
      );
    });
  });
  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  it('shows the link as linked words, not as its tag', () => {
    const box = container.querySelector('[aria-label="Note"]')!;
    expect(box.textContent).toBe('Live in Austin? Let me know so I can invite you.');
    const link = box.querySelector('a')!;
    expect(link.textContent).toBe('Let me know');
    expect(link.getAttribute('href')).toBe('{{local_url}}');
    expect(onChange).not.toHaveBeenCalled();
  });

  it('asks for words to link when nothing is selected', () => {
    const button = container.querySelector<HTMLButtonElement>('button[aria-label="Link selected words"]')!;
    act(() => button.click());
    expect(toast).toHaveBeenCalledWith('Select the words to link first.');
    expect(container.querySelector('input[aria-label="Link address"]')).toBeNull();
  });
});
