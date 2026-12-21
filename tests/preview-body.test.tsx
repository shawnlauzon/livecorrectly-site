// @vitest-environment happy-dom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { PreviewBody } from '@/app/admin/newsletters/[id]/[number]/preview-body';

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

describe('the editor preview body', () => {
  it('shows a lead magnet in the web page’s reading layout', async () => {
    await act(async () => root.render(<PreviewBody html="<ul><li>One</li></ul>" leadMagnet />));
    const web = container.querySelector('[data-preview="web"]');
    expect(web?.innerHTML).toContain('<li>One</li>');
  });

  it('shows an issue as the finished email', async () => {
    await act(async () => root.render(<PreviewBody html="<table><tr><td>Mail</td></tr></table>" leadMagnet={false} />));
    expect(container.querySelector('[data-preview="web"]')).toBeNull();
    expect(container.textContent).toBe('Mail');
  });
});
