'use client';

import { useRef, useState } from 'react';
import { ImagePlus } from 'lucide-react';
import { toast } from 'sonner';
import { uploadNewsletterImage } from './upload-image-client';
import styles from './editor.module.css';

/** The P.S. and the words selected in it when the upload started. */
export interface PostscriptSelection {
  original: string;
  start: number;
  end: number;
}

interface PostscriptImageButtonProps {
  /** The P.S. text box whose selected words get linked. */
  getInput: () => HTMLInputElement | null;
  /** The upload finished and that P.S. is unchanged: link the words. */
  onLinked: (url: string, selection: PostscriptSelection) => void;
}

/**
 * Image button beside a P.S. box: links the selected words to an uploaded
 * image (a lightbox link on the web; the image itself in email).
 */
export function PostscriptImageButton({ getInput, onLinked }: PostscriptImageButtonProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const selection = useRef<PostscriptSelection | null>(null);
  const [busy, setBusy] = useState(false);

  const start = () => {
    if (busy) return;
    const el = getInput();
    const s = el?.selectionStart ?? 0;
    const e = el?.selectionEnd ?? 0;
    if (!el || s === e) {
      toast('Select the words to link first.');
      return;
    }
    selection.current = { original: el.value, start: s, end: e };
    fileRef.current?.click();
  };

  const onFile = async (file: File | undefined) => {
    const sel = selection.current;
    if (!file || !sel) return;
    setBusy(true);
    try {
      const url = await uploadNewsletterImage(file);
      if (getInput()?.value !== sel.original) {
        toast('The P.S. changed while the image uploaded, so nothing was linked. Select the words and try again.');
        return;
      }
      onLinked(url, sel);
    } catch {
      // uploadNewsletterImage() shows every failure in a toast and logs it;
      // the P.S. is left as it was.
    } finally {
      setBusy(false);
      selection.current = null;
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  return (
    <>
      <button
        type="button"
        className={styles.removeButton}
        title="Link selected words to an image"
        aria-label="Link selected words to an image"
        // aria-disabled, not disabled: see ImageLinkUpload
        aria-disabled={busy}
        // Keep the text box's selection: a mousedown on the button would clear it
        onMouseDown={(e) => e.preventDefault()}
        onClick={start}
      >
        <ImagePlus size={18} aria-hidden="true" />
      </button>
      <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => onFile(e.target.files?.[0])} />
    </>
  );
}
