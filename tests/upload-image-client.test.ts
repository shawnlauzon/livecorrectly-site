import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('sonner', () => ({ toast: { error: vi.fn() } }));
vi.mock('@/lib/admin-client-auth', () => ({ getAdminPassword: vi.fn(() => 'pw') }));
vi.mock('@/app/admin/newsletters/[id]/[number]/shrink-image', () => ({
  shrinkImage: vi.fn(async (f: File) => f),
  uploadErrorMessage: vi.fn(async () => 'Image too large'),
}));

import { toast } from 'sonner';
import { getAdminPassword } from '@/lib/admin-client-auth';
import { uploadNewsletterImage } from '@/app/admin/newsletters/[id]/[number]/upload-image-client';

const file = new File(['x'], 'a.png', { type: 'image/png' });

// The upload buttons rely on this: every failure is shown, exactly once.
describe('uploadNewsletterImage', () => {
  beforeEach(() => {
    vi.mocked(toast.error).mockReset();
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });
  afterEach(() => vi.unstubAllGlobals());

  it('returns the uploaded address', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ url: 'https://x/i/a.png' }))));
    expect(await uploadNewsletterImage(file)).toBe('https://x/i/a.png');
    expect(toast.error).not.toHaveBeenCalled();
  });

  it('shows the server reason once when the upload is refused', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 413 })));
    await expect(uploadNewsletterImage(file)).rejects.toThrow('Image too large');
    expect(toast.error).toHaveBeenCalledTimes(1);
    expect(toast.error).toHaveBeenCalledWith('Image too large');
  });

  it('shows and logs a network failure', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('Failed to fetch'); }));
    await expect(uploadNewsletterImage(file)).rejects.toThrow('Failed to fetch');
    expect(toast.error).toHaveBeenCalledWith('Image upload failed: Failed to fetch');
    expect(console.error).toHaveBeenCalled();
  });

  it('shows when not signed in', async () => {
    vi.mocked(getAdminPassword).mockReturnValueOnce(null);
    await expect(uploadNewsletterImage(file)).rejects.toThrow('Not authenticated');
    expect(toast.error).toHaveBeenCalledWith('Image upload failed: Not authenticated');
  });
});
