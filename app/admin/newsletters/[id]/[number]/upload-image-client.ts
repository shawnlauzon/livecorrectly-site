'use client';

import { toast } from 'sonner';
import { getAdminPassword } from '@/lib/admin-client-auth';
import { shrinkImage, uploadErrorMessage } from './shrink-image';

/** A refusal from the upload route, whose reason has already been shown. */
class UploadRefused extends Error {}

/**
 * Upload an image for an issue (shrunk first) and return its address. Used
 * by the editor's image command, the link pop-ups' "Upload image" and the
 * P.S. image buttons. Every failure is shown in a toast (once) and thrown,
 * so callers only need to stop.
 */
export async function uploadNewsletterImage(file: File): Promise<string> {
  try {
    return await upload(file);
  } catch (err) {
    if (!(err instanceof UploadRefused)) {
      const reason = err instanceof Error ? err.message : String(err);
      console.error('Image upload failed', err);
      toast.error(`Image upload failed: ${reason}`);
    }
    throw err;
  }
}

async function upload(file: File): Promise<string> {
  const pwd = getAdminPassword();
  if (!pwd) throw new Error('Not authenticated');

  const form = new FormData();
  form.append('file', await shrinkImage(file));

  const res = await fetch('/api/admin/upload-image', {
    method: 'POST',
    headers: { Authorization: `Bearer ${pwd}` },
    body: form,
  });

  if (!res.ok) {
    const message = await uploadErrorMessage(res);
    toast.error(message);
    throw new UploadRefused(message);
  }

  const { url } = await res.json();
  return url;
}
