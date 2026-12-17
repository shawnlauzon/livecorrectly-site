'use client';

import { useState } from 'react';
import { track } from '@/lib/analytics';
import { AUSTIN_COPY } from './copy';
import { ADMIN_PREVIEW_COPY } from '@/lib/admin-marker';
import styles from './page.module.css';

type Status = 'idle' | 'saving' | 'yes' | 'no' | 'error' | 'adminPreview';

/**
 * The two answer buttons. Nothing is saved until one is pressed: email link
 * scanners open every link, so opening the page can't count as an answer.
 */
export default function AustinAnswer({ subscriberId }: { subscriberId: string }) {
  const [status, setStatus] = useState<Status>('idle');

  async function answer(local: boolean) {
    setStatus('saving');
    try {
      const res = await fetch(`/api/subscribers/${subscriberId}/austin`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ local }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      // The admin browser following a reader's link: the server saved nothing
      if (((await res.json().catch(() => null)) as { adminPreview?: boolean } | null)?.adminPreview) {
        setStatus('adminPreview');
        return;
      }
      track('austin_local_answer', { local });
      setStatus(local ? 'yes' : 'no');
    } catch (err) {
      console.error('Saving the Austin answer failed:', err);
      setStatus('error');
    }
  }

  if (status === 'adminPreview') {
    return <p className={styles.done}>{ADMIN_PREVIEW_COPY.notSaved}</p>;
  }
  if (status === 'yes') {
    return <p className={styles.done}>{AUSTIN_COPY.yesThanks}</p>;
  }
  if (status === 'no') {
    return <p className={styles.done}>{AUSTIN_COPY.noThanks}</p>;
  }

  return (
    <div>
      <div className={styles.buttons}>
        <button className="btn" type="button" disabled={status === 'saving'} onClick={() => void answer(true)}>
          {AUSTIN_COPY.yes}
        </button>
        <button className={styles.secondary} type="button" disabled={status === 'saving'} onClick={() => void answer(false)}>
          {AUSTIN_COPY.no}
        </button>
      </div>
      {status === 'error' && <p className={styles.error}>{AUSTIN_COPY.error}</p>}
    </div>
  );
}
