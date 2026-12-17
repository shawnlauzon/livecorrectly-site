'use client';

import { useState, type FormEvent } from 'react';
import { Link as LinkIcon } from 'lucide-react';
import { toast } from 'sonner';
import { validateLinkHref } from './link-href';
import type { PostscriptSelection } from './postscript-image-button';
import styles from './editor.module.css';

interface PostscriptLinkButtonProps {
  /** The P.S. text box whose selected words get linked. */
  getInput: () => HTMLInputElement | null;
  /** Link the words to `href` (the P.S. must still match `selection.original`). */
  onLinked: (href: string, selection: PostscriptSelection) => void;
}

/**
 * Link button beside a P.S. box: links the selected words to an address,
 * including {{local_url}}, {{library_url}} and {{share_url}}, which are filled
 * in for each reader as in the body.
 */
export function PostscriptLinkButton({ getInput, onLinked }: PostscriptLinkButtonProps) {
  const [selection, setSelection] = useState<PostscriptSelection | null>(null);
  const [address, setAddress] = useState('');
  const [error, setError] = useState(false);

  const start = () => {
    const el = getInput();
    const s = el?.selectionStart ?? 0;
    const e = el?.selectionEnd ?? 0;
    if (!el || s === e) {
      toast('Select the words to link first.');
      return;
    }
    setSelection({ original: el.value, start: s, end: e });
    setAddress('');
    setError(false);
  };

  const close = () => setSelection(null);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const href = validateLinkHref(address, false);
    if (!href || !selection) {
      setError(true);
      return;
    }
    if (getInput()?.value !== selection.original) {
      toast('The P.S. changed, so nothing was linked. Select the words and try again.');
    } else {
      onLinked(href, selection);
    }
    close();
  };

  return (
    <span className={styles.postscriptLinkWrap}>
      <button
        type="button"
        className={styles.removeButton}
        title="Link selected words"
        aria-label="Link selected words"
        // Keep the text box's selection: a mousedown on the button would clear it
        onMouseDown={(e) => e.preventDefault()}
        onClick={start}
      >
        <LinkIcon size={18} aria-hidden="true" />
      </button>
      {selection && (
        <form className={styles.postscriptLinkForm} onSubmit={submit}>
          <input
            className={styles.fieldInput}
            aria-label="Link address"
            placeholder="https://… or {{local_url}}"
            value={address}
            autoFocus
            onChange={(e) => {
              setAddress(e.target.value);
              setError(false);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') close();
            }}
          />
          <div className={styles.postscriptLinkActions}>
            <button type="submit" className={styles.textButton}>Link</button>
            <button type="button" className={styles.textButton} onClick={close}>Cancel</button>
          </div>
          {error && <p className={styles.postscriptLinkError}>Enter a web address, or {'{{local_url}}'}, {'{{year_ahead_url}}'}, {'{{library_url}}'} or {'{{share_url}}'}.</p>}
        </form>
      )}
    </span>
  );
}
