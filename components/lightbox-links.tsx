'use client';

import { useEffect, useMemo, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { track } from '@/lib/analytics';
import { isUploadedImageUrl } from '@/lib/newsletter/image-link';
import styles from './lightbox-links.module.css';

interface LightboxLinksProps {
  children: ReactNode;
  /** The site's own hosts (ownHosts() on the server): APP_URL isn't readable here. */
  imageHosts: string[];
  /**
   * For the lightbox_open event; leave out where nothing is tracked (the admin
   * preview). `issue` is the issue's number; a lead magnet has none to report.
   */
  analytics?: { slug: string; issue?: number };
}

interface Open {
  src: string;
  alt: string;
  link: HTMLAnchorElement;
}

/**
 * Opens links to uploaded images (lightbox links, see lib/newsletter/image-link.ts)
 * in a lightbox, on the web issue page and in the editor's preview. The body and P.S. are injected HTML, so one listener here
 * catches their clicks. Modified clicks are left to the browser.
 */
export default function LightboxLinks({ children, imageHosts, analytics }: LightboxLinksProps) {
  const hosts = useMemo(() => new Set(imageHosts), [imageHosts]);
  const [open, setOpen] = useState<Open | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  const close = () => {
    open?.link.focus();
    setOpen(null);
  };

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      open.link.focus();
      setOpen(null);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  const onClick = (event: MouseEvent<HTMLDivElement>) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = (event.target as Element).closest('a');
    const href = link?.getAttribute('href');
    if (!link || !href || !isUploadedImageUrl(href, hosts)) return;
    event.preventDefault();
    setOpen({ src: href, alt: link.textContent?.trim() ?? '', link });
    if (analytics) track('lightbox_open', analytics);
  };

  return (
    <div onClick={onClick}>
      {children}
      {open && (
        <div
          className={styles.backdrop}
          role="dialog"
          aria-modal="true"
          aria-label={open.alt || 'Image'}
          onClick={(e) => {
            if (e.target === e.currentTarget) close();
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- an uploaded image of unknown size, shown as-is */}
          <img className={styles.image} src={open.src} alt={open.alt} />
          <button ref={closeRef} type="button" className={styles.close} aria-label="Close" onClick={close}>
            <X size={24} aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
