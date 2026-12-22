'use client';

import { useState } from 'react';
import { track } from '@/lib/analytics';
import { AUSTIN_COPY } from './copy';
import { ADMIN_PREVIEW_COPY } from '@/lib/admin-marker';
import styles from './page.module.css';

type Status = 'idle' | 'saving' | 'error' | 'adminPreview';

/**
 * The reader's answer: the one already saved (`saved`, null when they haven't
 * answered), with "Change my answer" to show the buttons again, or the two
 * answer buttons. Nothing is saved until one is pressed: email link scanners
 * open every link, so opening the page can't count as an answer.
 */
export default function AustinAnswer({ subscriberId, saved }: { subscriberId: string; saved: boolean | null }) {
  const [status, setStatus] = useState<Status>('idle');
  // The answer shown: the saved one, then one just given
  const [answer, setAnswer] = useState<boolean | null>(saved);
  const [justAnswered, setJustAnswered] = useState(false);
  const [changing, setChanging] = useState(false);

  async function save(local: boolean) {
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
      setAnswer(local);
      setJustAnswered(true);
      setChanging(false);
      setStatus('idle');
    } catch (err) {
      console.error('Saving the Austin answer failed:', err);
      setStatus('error');
    }
  }

  if (status === 'adminPreview') {
    return <p className={styles.done}>{ADMIN_PREVIEW_COPY.notSaved}</p>;
  }

  if (answer !== null && !changing) {
    const text = justAnswered
      ? (answer ? AUSTIN_COPY.yesThanks : AUSTIN_COPY.noThanks)
      : (answer ? AUSTIN_COPY.answeredYes : AUSTIN_COPY.answeredNo);
    return (
      <div className={styles.answered} data-answer={answer ? 'yes' : 'no'}>
        <p className={styles.answeredText}>
          <span className={styles.answeredMark} aria-hidden="true">{answer ? '✓' : '–'}</span>
          {text}
        </p>
        <button type="button" className={styles.change} onClick={() => setChanging(true)}>
          {AUSTIN_COPY.change}
        </button>
      </div>
    );
  }

  return (
    <div>
      <div className={styles.buttons}>
        <button className="btn" type="button" disabled={status === 'saving'} onClick={() => void save(true)}>
          {AUSTIN_COPY.yes}
        </button>
        <button className={styles.secondary} type="button" disabled={status === 'saving'} onClick={() => void save(false)}>
          {AUSTIN_COPY.no}
        </button>
      </div>
      {status === 'error' && <p className={styles.error}>{AUSTIN_COPY.error}</p>}
    </div>
  );
}
