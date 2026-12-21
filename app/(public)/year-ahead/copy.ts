/**
 * Copy for the Your year ahead funnel (/year-ahead, /year-ahead/add-on).
 *
 * The offer and add-on pages are Shawn's copy. Lines marked NEW COPY are
 * drafts for Shawn to rewrite.
 *
 * `{price}` and `{regular}` are filled in with dollar amounts.
 */
export const YEAR_AHEAD_COPY = {
  // Shawn's copy (approved 2026-12-17)
  offer: {
    heading: 'Your year ahead',
    lede: 'Your personal year doesn’t start on January 1st. It starts on your birthday, and you start feeling it about three months before.',
    includesHeading: 'What you get',
    session: 'A 90-minute conversation with me about your coming year, applied to what you’re actually dealing with right now',
    starterGuide: 'Your Starter guide, included free, on how you’re designed and how to make decisions that fit you',
    yearGuide: 'Your year ahead guide, written for your coming year',
    // {price} is the Stripe price, {regular} the /work-with-me price (lib/offers.ts)
    priceLine: '${price} (normally ${regular})',
    accept: 'Accept the offer',
    rescheduling: 'Free rescheduling up to 24 hours before your session.',
    reassurance:
      'You don’t need to have your design figured out first. The Starter guide goes further than the newsletters, so you’ll have the basics covered, and in our session we can focus on your year and what you’re dealing with.',
    whyHeading: 'Why your birthday, not January',
    why: [
      'The months before your birthday are often the hardest part of the year. The old year is winding down while the new one starts, and things feel unsettled without a clear reason why.',
      'I can’t tell you what will happen this year. I’m not a fortune teller. It’s more like a weather report: knowing it’s going to rain doesn’t stop the rain, but you can bring an umbrella.',
      'When you know what your year is about, you can prepare for it. You can stop taking things personally, because some of what happens is just the year. And you can decide what to embrace and what to let go of, by making decisions the way you’re designed to.',
    ],
    quote: {
      text: 'Honestly, this was my favorite of all of the readings. It made me feel seen... And it felt like a permission slip — not only to ‘retreat’ but to do things in my business my way.',
      name: 'Korynn, Human Design teacher',
    },
  },
  // Shawn's copy (approved 2026-12-17)
  addOn: {
    heading: 'Add a Level 1 session first?',
    why: 'The Level 1 session is about how you’re designed, so your year session can spend all its time on your year instead of the basics.',
    what: 'It’s one conversation about one thing that’s stuck: a decision, a way of working, or something that keeps wearing you out. You leave knowing what your design says to do about it. It happens before your year session.',
    optional:
      'It’s optional, and you’re set for your year session without it. But many people find the guide overwhelming on its own. In the Level 1 session I walk you through it and answer your questions, so it makes sense before we look at your year.',
    priceLine: '${price} (normally ${regular})',
    add: 'Add the Level 1 session',
    skip: 'Continue without it',
    // NEW COPY
    error: 'Something went wrong getting to checkout. Please try again.',
  },
  /** /work-with-me/thanks?offer=year-ahead */
  thanks: {
    // Existing thanks-page heading
    heading: 'Now pick a time for our conversation.',
    // NEW COPY
    lede: 'Your guides will be in your inbox before we talk.',
    // NEW COPY
    guidedFirst: 'Book your Level 1 session first, since it comes before your year session.',
    // NEW COPY
    pickGuided: 'Pick your Level 1 time',
    // NEW COPY
    pickYear: 'Pick your year ahead time',
    // Existing button label
    pick: 'Pick your time',
    // Existing thanks-page note
    emailed: 'I’ve also emailed you this link, so you can book later.',
    // Existing thanks-page line, for when Stripe can't be reached
    willEmail: 'I’ll email you about next steps.',
    // Existing thanks-page lines, for a buyer whose birth details aren't on file
    detailsHeading: 'One more step.',
    // NEW COPY (adapted from the existing "To write your personalized guide…")
    detailsLede: 'To write your guides, I need your birth details.',
  },
} as const;

/** Fill `{name}`-style placeholders. */
export function fill(text: string, values: Record<string, string | number>): string {
  return text.replace(/\{(\w+)\}/g, (match, key: string) => (key in values ? String(values[key]) : match));
}
