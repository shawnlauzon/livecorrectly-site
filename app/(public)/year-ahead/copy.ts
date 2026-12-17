/**
 * Copy for the Your year ahead funnel (/year-ahead, /year-ahead/add-on).
 *
 * Lines marked NEW COPY are drafts for Shawn to rewrite. Everything else is
 * read from existing copy (lib/offers.ts) where the page uses it.
 *
 * `{price}` and `{regular}` are filled in with dollar amounts.
 */
export const YEAR_AHEAD_COPY = {
  offer: {
    // NEW COPY
    heading: 'Your year ahead',
    // NEW COPY
    includesHeading: 'What you get',
    // NEW COPY
    session: 'One 90-minute conversation about your year ahead',
    // NEW COPY: the Starter guide, by its existing name (STARTER.name)
    starterGuide: 'Your {name}',
    // NEW COPY
    yearGuide: 'Your year ahead guide',
    // NEW COPY: the regular price is a figure in this copy, not in Stripe
    priceLine: '${price} (normally ${regular})',
    regularPrice: 297,
    // From the brief: "Button: accept the offer"
    accept: 'Accept the offer',
  },
  addOn: {
    // NEW COPY
    heading: 'Add a Guided session first?',
    // NEW COPY
    why: 'Guided comes before your year session. We look at how you’re designed first, so your year ahead builds on it.',
    // NEW COPY
    priceLine: '${price} (normally ${regular})',
    // NEW COPY
    add: 'Add Guided',
    // NEW COPY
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
    guidedFirst: 'Book your Guided session first, since it comes before your year session.',
    // NEW COPY
    pickGuided: 'Pick your Guided time',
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
