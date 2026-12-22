import type { Metadata } from 'next';
import type { LandingPage } from '@/lib/attribution';

/**
 * The words on the landing pages (/work, /design). Shawn's copy: change it
 * only with his say-so. The pages and their link-preview images both read
 * from here.
 */

export interface Quote {
  text: string;
  name: string;
  role: string;
}

export interface LandingContent {
  page: LandingPage;
  heading: string;
  opening: string;
  outcomes: [string, string, string];
  quote: Quote;
}

export const LANDING: Record<LandingPage, LandingContent> = {
  work: {
    page: 'work',
    heading: 'Find out what you’re built for at work',
    opening:
      'If work keeps wearing you out, it’s usually not a lack of discipline. It’s work that doesn’t use what you’re best at. Enter your birth details and in a couple of minutes you’ll see how you’re built to work.',
    outcomes: [
      'You’ll understand why some work drains you, and stop blaming yourself for it',
      'You’ll know what kind of work uses what you’re best at, so your next step is a choice instead of a guess',
      'You’ll have a way of making decisions you can trust, based on how you actually decide best',
    ],
    quote: {
      text: 'In the last three months of my time there, I’ve connected with more people than I ever did in the last 10 years.',
      name: 'Bi',
      role: 'engineering manager',
    },
  },
  design: {
    page: 'design',
    heading: 'Stop forcing yourself into someone else’s way',
    opening:
      'Most advice is written for someone built differently from you. If it never worked for you, that’s not a flaw. Enter your birth details and in a couple of minutes you’ll see how you’re built.',
    outcomes: [
      'You’ll know what gives you energy and what wears you out, and feel less guilty about needing rest',
      'You’ll have a way of making decisions you can trust, instead of second-guessing yourself',
      'You’ll understand why some conversations with the people closest to you keep going wrong',
    ],
    quote: {
      text: 'It felt like a permission slip, not only to retreat but to do things in my business my way.',
      name: 'Korynn',
      role: 'Creative Director',
    },
  },
};

export const SECTION_HEADINGS = {
  outcomes: 'What you’ll get out of it',
  how: 'How it works',
  about: 'Who I am',
  faq: 'Questions',
} as const;

export const BACK_TO_FORM_LABEL = 'See how you’re designed';

/** `sendDay` is the newsletter's weekday name (e.g. "Wednesday"), from the DB. */
export function howItWorks(sendDay: string | null): string {
  return (
    'You’ll see your design straight away. Over the next few days I’ll send a few short emails explaining what it means for you, then my weekly letter' +
    (sendDay ? ` on ${sendDay}s` : '') +
    '. It’s free, there’s no card, and you can unsubscribe anytime.'
  );
}

export const BIO =
  'I’m Shawn Lauzon, based in Austin. I spent most of my career as a software developer, on small teams and at bigger companies like IBM, and now I help individuals and teams make the most of what they’re best at. I’m a certified Human Design and BG5 consultant, with about ten years of Authentic Relating behind me.';

export const FAQS: { q: string; a: string }[] = [
  {
    q: 'Do I need my exact birth time?',
    a: 'The closer the better, but most of your design doesn’t depend on it. Tick “I’m not sure of my exact time” if you don’t know.',
  },
  {
    q: 'What is this based on?',
    a: 'Human Design, a system that uses your birth date, time and place. You don’t need to know anything about it; the emails explain what you need.',
  },
  {
    q: 'What will you do with my details?',
    a: 'I use them to make your design and to send you emails, including offers timed to your design. I don’t share or sell them.',
  },
  {
    q: 'Does it cost anything?',
    a: 'No. It’s free, with no card.',
  },
];

/** The landing pages' link-preview title, printed under the shared image (which shows the home heading). */
export const LANDING_PREVIEW_TITLE = 'Get your free guide to discover the advice that works for you.';

export function landingMetadata(page: LandingPage): Metadata {
  const { heading, opening } = LANDING[page];
  return {
    title: `${heading} — Live Correctly`,
    description: opening,
    openGraph: { title: LANDING_PREVIEW_TITLE, description: opening },
    twitter: { card: 'summary_large_image', title: LANDING_PREVIEW_TITLE, description: opening },
  };
}
