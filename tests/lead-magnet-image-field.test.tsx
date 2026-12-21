// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';

vi.mock('@/app/admin/newsletters/[id]/[number]/upload-image-client', () => ({
  uploadNewsletterImage: vi.fn(async () => 'https://www.livecorrectly.com/i/newsletter-images/new.jpg'),
}));
import { LeadMagnetImageField } from '@/app/admin/newsletters/[id]/[number]/lead-magnet-image-field';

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

const buttons = () => [...container.querySelectorAll('button')].map((b) => b.textContent);

describe("the editor's lead magnet image field", () => {
  it('offers to choose an image when there is none', async () => {
    await act(async () => root.render(<LeadMagnetImageField image={undefined} onChange={() => {}} />));
    expect(container.querySelector('img')).toBeNull();
    expect(buttons()).toEqual(['Choose image']);
  });

  it('shows the chosen image, with Replace and Remove', async () => {
    const onChange = vi.fn();
    const image = 'https://www.livecorrectly.com/i/newsletter-images/cover.jpg';
    await act(async () => root.render(<LeadMagnetImageField image={image} onChange={onChange} />));
    expect(container.querySelector('img')!.getAttribute('src')).toBe(image);
    expect(buttons()).toEqual(['Replace', 'Remove']);
    await act(async () => { [...container.querySelectorAll('button')][1].click(); });
    expect(onChange).toHaveBeenCalledWith(undefined);
  });

  it('sets the uploaded image', async () => {
    const onChange = vi.fn();
    await act(async () => root.render(<LeadMagnetImageField image={undefined} onChange={onChange} />));
    const input = container.querySelector<HTMLInputElement>('input[type="file"]')!;
    const file = new File(['x'], 'cover.jpg', { type: 'image/jpeg' });
    Object.defineProperty(input, 'files', { value: [file] });
    await act(async () => { input.dispatchEvent(new Event('change', { bubbles: true })); });
    expect(onChange).toHaveBeenCalledWith('https://www.livecorrectly.com/i/newsletter-images/new.jpg');
  });
});
