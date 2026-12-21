'use client';

import { useRef, useState } from 'react';
import { uploadNewsletterImage } from './upload-image-client';
import styles from './editor.module.css';

/**
 * A lead magnet's image: the chosen one, shown at a size you can judge, a button to choose
 * (or replace) it and one to remove it. Uploaded like the issue's images.
 */
export function LeadMagnetImageField({
  image,
  onChange,
}: {
  image: string | undefined;
  onChange: (image: string | undefined) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    try {
      onChange(await uploadNewsletterImage(file));
    } catch {
      // uploadNewsletterImage() shows every failure in a toast and logs it;
      // the image stays as it was.
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  return (
    <div className={styles.fieldLabel}>
      Image
      <div className={styles.imageField}>
        {image && (
          // eslint-disable-next-line @next/next/no-img-element -- an admin view of the uploaded image, not a page image
          <img src={image} alt="" className={styles.imageFieldThumb} />
        )}
        <div className={styles.imageFieldButtons}>
          <button type="button" className={styles.imageFieldButton} aria-disabled={busy} onClick={() => !busy && fileRef.current?.click()}>
            {busy ? 'Uploading…' : image ? 'Replace' : 'Choose image'}
          </button>
          {image && !busy && (
            <button type="button" className={styles.imageFieldButton} onClick={() => onChange(undefined)}>
              Remove
            </button>
          )}
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => void onFile(e.target.files?.[0])}
        />
      </div>
    </div>
  );
}
