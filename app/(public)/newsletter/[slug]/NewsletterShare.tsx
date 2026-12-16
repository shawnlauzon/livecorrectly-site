'use client';

import { useState } from 'react';
import { Share } from 'lucide-react';
import { track } from '@/lib/analytics';
import styles from './page.module.css';

interface NewsletterShareProps {
  url: string;
  title: string;
  slug: string;
}

export default function NewsletterShare({ url, title, slug }: NewsletterShareProps) {
  const [copied, setCopied] = useState(false);

  async function handleClick() {
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({ url, title });
        track('share_click', { slug, method: 'native' });
      } catch {
        // User cancelled native share — not an error
      }
      return;
    }

    try {
      await navigator.clipboard.writeText(url);
      track('share_click', { slug, method: 'clipboard' });
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API unavailable — silent fail, analytics should never break UI
    }
  }

  return (
    <button
      type="button"
      className={styles.shareBtn}
      onClick={handleClick}
      aria-label="Share this newsletter"
      title="Share this newsletter"
    >
      {copied ? (
        <span className={styles.shareCopied}>Copied!</span>
      ) : (
        <Share size={18} className={styles.shareIcon} aria-hidden="true" />
      )}
    </button>
  );
}
