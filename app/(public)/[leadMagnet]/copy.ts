/**
 * Copy for a lead magnet's page (/<slug>). The title, body and landing pitch
 * are written per lead magnet in the editor; these are the page's own words.
 *
 * Lines marked NEW COPY are placeholders for Shawn to rewrite.
 */
export const LEAD_MAGNET_COPY = {
  // NEW COPY: the name line under the title, for a known reader
  nameLine: (name: string) => `for ${name}`,
  // NEW COPY: the link to the reader's own design (/see-your-design/<id>)
  designLink: 'See your design',
  // From the spec's landing layout
  alreadySignedUp: 'Already signed up?',
};
