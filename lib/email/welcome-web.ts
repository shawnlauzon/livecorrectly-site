/**
 * The welcome emails on the web: each one has a permanent, personalized page
 * at /newsletter/welcome/<step>, listed under "Start here" in the library.
 * Their text lives only in the templates (emails/welcome1-3.tsx, web mode).
 */
import * as React from 'react';
import { Welcome1 } from '@/emails/welcome1';
import { Welcome2 } from '@/emails/welcome2';
import { Welcome3 } from '@/emails/welcome3';
import { getSubscriberById } from '@/lib/db';
import { guideBuyPath } from '@/lib/offers';
import { renderEmail } from './send';
import { parseChartRecordForEmail, type EmailChartData } from '@/lib/hd-chart/parse-for-email';
import type { Subscriber } from '@/lib/types/subscriber';
import { getWelcomeSubject } from './subjects';
import { WELCOME_SERIES_LENGTH } from './welcome';
import { welcomeWebPath } from './welcome-web-path';

export { welcomeWebPath };

export const WELCOME_WEB_COPY = { heading: 'Start here' } as const;

/** What each email gives the reader, shown in the library and to visitors without a chart. */
const DESCRIPTIONS: Record<number, string> = {
  1: "The pattern in your design you'll recognize right away, and why it isn't a flaw.",
  2: 'Why good advice so often fails you, and the decision-making strategy that works for your design.',
  3: "A ten-second check that tells you whether you're working with your design or against it.",
};

export interface WelcomeWebEntry {
  step: number;
  title: string;
  description: string;
  path: string;
}

export function getWelcomeWebEntries(): WelcomeWebEntry[] {
  return Array.from({ length: WELCOME_SERIES_LENGTH }, (_, i) => {
    const step = i + 1;
    return {
      step,
      title: getWelcomeSubject(step),
      description: DESCRIPTIONS[step],
      path: welcomeWebPath(step),
    };
  });
}

/** The step in a page address, or null unless it's a whole number naming a welcome email. */
export function parseWelcomeStep(raw: string): number | null {
  if (!/^[1-9]\d*$/.test(raw)) return null;
  const step = Number(raw);
  return step <= WELCOME_SERIES_LENGTH ? step : null;
}

export type WelcomeReader =
  | { kind: 'locked' }
  | { kind: 'personal'; subscriber: Subscriber; chart: EmailChartData; unsubscribed: boolean };

/**
 * Who is reading: a subscriber with a chart sees their own emails; anyone else
 * (no id, an unknown id, or no chart yet) gets the locked view.
 */
export async function resolveWelcomeReader(id: string | null): Promise<WelcomeReader> {
  if (!id) return { kind: 'locked' };
  const subscriber = await getSubscriberById(id);
  if (!subscriber?.chart) return { kind: 'locked' };
  return {
    kind: 'personal',
    subscriber,
    chart: parseChartRecordForEmail(subscriber.chart),
    unsubscribed: subscriber.email_status === 'unsubscribed',
  };
}

/** The welcome email for `step` in web mode, with the reader's chart and on-site links. */
function welcomeWebElement(
  step: number,
  { subscriber, chart }: Extract<WelcomeReader, { kind: 'personal' }>,
): React.ReactElement {
  const common = { firstName: subscriber.first_name, chart, web: true };
  switch (step) {
    case 1:
      return React.createElement(Welcome1, { ...common, chartUrl: `/see-your-design/${subscriber.id}` });
    case 2:
      return React.createElement(Welcome2, common);
    default:
      return React.createElement(Welcome3, { ...common, guideUrl: guideBuyPath(subscriber.id) });
  }
}

/**
 * The welcome email's web version as an HTML fragment for the page. It goes
 * through renderEmail(), like every email, because Next's compiler drops the
 * space after an inline element (`<em>avoid</em> doing` → `avoiddoing`) and
 * renderEmail() restores it.
 */
export async function renderWelcomeWebHtml(
  step: number,
  reader: Extract<WelcomeReader, { kind: 'personal' }>,
): Promise<string> {
  const html = await renderEmail(welcomeWebElement(step, reader));
  return html.replace(/^<!DOCTYPE[^>]*>/i, '');
}
