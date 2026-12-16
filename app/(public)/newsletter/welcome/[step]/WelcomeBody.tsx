'use client';

import type { MouseEvent } from 'react';
import { track } from '@/lib/analytics';
import { STARTER } from '@/lib/offers';

interface WelcomeBodyProps {
  /** The welcome email's web HTML (renderWelcomeWebHtml). */
  html: string;
  /** The guide's buy link in this email, when it has one (Welcome 3). */
  guideHref?: string;
  className?: string;
}

/**
 * The welcome email's body. Its links are plain HTML, so they can't carry
 * React click handlers: one listener here fires `begin_checkout` for the
 * guide link, like every other link to Stripe on the site.
 */
export default function WelcomeBody({ html, guideHref, className }: WelcomeBodyProps) {
  const onClick = (event: MouseEvent<HTMLDivElement>) => {
    if (!guideHref) return;
    const link = (event.target as Element).closest('a');
    if (link?.getAttribute('href') !== guideHref) return;
    track('begin_checkout', {
      currency: 'USD',
      value: STARTER.price,
      items: [{ item_id: STARTER.id, item_name: STARTER.name, price: STARTER.price }],
      location: 'welcome_web',
    });
  };

  return <div className={className} onClick={onClick} dangerouslySetInnerHTML={{ __html: html }} />;
}
