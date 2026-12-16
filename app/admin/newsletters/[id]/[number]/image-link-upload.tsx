'use client';

import { useRef, useState } from 'react';
import { uploadNewsletterImage } from './upload-image-client';
import styles from './editor.module.css';

interface ImageLinkUploadProps<T> {
  /** Called on click, before the file picker: note what to link (the selection). */
  prepare: () => T;
  /** The upload finished: link what `prepare` noted to `url`. */
  onUploaded: (url: string, prepared: T) => void;
}

/**
 * "Upload image" in a link pop-up: uploads a picture and hands back its
 * address, which becomes the link. A link to an uploaded image opens in a
 * lightbox on the web issue page and opens the image itself in email.
 */
export function ImageLinkUpload<T>({ prepare, onUploaded }: ImageLinkUploadProps<T>) {
  const inputRef = useRef<HTMLInputElement>(null);
  const prepared = useRef<{ value: T } | null>(null);
  const [busy, setBusy] = useState(false);

  const onClick = () => {
    if (busy) return;
    prepared.current = { value: prepare() };
    inputRef.current?.click();
  };

  const onFile = async (file: File | undefined) => {
    const noted = prepared.current;
    if (!file || !noted) return;
    setBusy(true);
    try {
      onUploaded(await uploadNewsletterImage(file), noted.value);
    } catch {
      // uploadNewsletterImage() shows every failure in a toast and logs it;
      // the link is simply left as it was.
    } finally {
      setBusy(false);
      prepared.current = null;
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <div className={styles.issueLinkRow}>
      {/* aria-disabled, not disabled: disabling the focused button would move
          focus to the page and clear the editor's selection */}
      <button type="button" className={styles.imageLinkButton} aria-disabled={busy} onClick={onClick}>
        {busy ? 'Uploading…' : 'Upload image'}
      </button>
      <input ref={inputRef} type="file" accept="image/*" hidden onChange={(e) => onFile(e.target.files?.[0])} />
    </div>
  );
}
