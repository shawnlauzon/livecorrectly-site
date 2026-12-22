'use client';

import { EmailNewsletter } from '@/components/admin/email-newsletter';
import issueStyles from '@/app/(public)/newsletter/[slug]/page.module.css';
import leadMagnetStyles from '@/app/(public)/[leadMagnet]/page.module.css';
import { getPostscriptPrefix } from '@/lib/newsletter/chrome-fragments';
import styles from './editor.module.css';

/**
 * The preview's rendered body. An issue is shown as the finished email (its
 * HTML carries the email's own frame), or, with `webPs` (the "No reader"
 * choice), as its web page shows it: the body, then the P.S.s. A lead magnet
 * is a web page, so it gets the web reading layout its page uses (lists
 * indented, headings set).
 */
export function PreviewBody({
  html,
  leadMagnet,
  webPs = null,
}: {
  html: string;
  leadMagnet: boolean;
  /** The web version's P.S.s; null shows an issue as the email */
  webPs?: string[] | null;
}) {
  if (!leadMagnet && webPs === null) return <EmailNewsletter html={html} />;
  return (
    <div className={styles.webPreview} data-preview="web">
      <div
        className={leadMagnet ? `${issueStyles.body} ${leadMagnetStyles.leadMagnetBody}` : issueStyles.body}
        dangerouslySetInnerHTML={{ __html: html }}
      />
      {webPs?.map((ps, i) => (
        <div key={i} className={issueStyles.ps}>
          <strong>{getPostscriptPrefix(i)}</strong>{' '}
          <span dangerouslySetInnerHTML={{ __html: ps }} />
        </div>
      ))}
    </div>
  );
}
