import { EMAIL_COLORS } from "@/lib/email/colors";
import { EMAIL_BODY_FONT, EMAIL_HEADING_FONT } from "@/lib/email/fonts";
import { PRODUCTION_URL } from "@/lib/site-url";

/**
 * Block token for the "newsletter library" callout.
 *
 * It's a block, not an inline variable, so it deliberately avoids `{{ }}`:
 * Liquid would render an unknown `{{ var }}` as empty, and the broadcast
 * converter would turn it into a `{{{contact.var}}}` placeholder. Neither
 * touches `[[ ]]`, so the token survives until replaceLibraryBlock() swaps the
 * whole paragraph for the block (a table can't live inside a <p>).
 */
export const LIBRARY_BLOCK_TOKEN = "[[newsletter-library]]";

/** Copy for the block — the single place to edit it. */
export const LIBRARY_BLOCK_COPY = {
  heading: "Your newsletter library",
  body: "Every issue is on the site, written for your unique design. Catch up on those you missed, go back to one worth rereading, or even skip ahead to one which you'll receive in future weeks!",
  button: "See them all →",
};

const { ink: INK, action: ACTION, plum: PLUM, plumSoft: PLUM_SOFT, card: CARD } = EMAIL_COLORS;

/** Paragraph (any attributes/whitespace, as the editor writes it) holding only the token. */
export const TOKEN_PARAGRAPH_RE =
  /<p\b[^>]*>\s*\[\[newsletter-library\]\]\s*<\/p\s*>/g;

/**
 * The newsletter library URL — the single source for the block, `{{library_url}}`
 * and plain links to the newsletter index (replaceIssueLinks()).
 *
 * In email it carries the subscriber id (so the library knows who's reading)
 * and the email UTMs. On the web the reader is already on the site, so it's
 * the plain index.
 */
export function libraryUrl(
  subscriberId: string | undefined,
  newsletterNumber: number,
  mode: "web" | "email",
): string {
  const base = `${process.env.APP_URL ?? PRODUCTION_URL}/newsletter`;
  if (mode === "web") return base;
  const utm = `utm_source=livecorrectly&utm_medium=email&utm_campaign=newsletter_${newsletterNumber}`;
  return subscriberId ? `${base}?s=${subscriberId}&${utm}` : `${base}?${utm}`;
}

/**
 * The library block itself, for placing inside the issue body (which already
 * sets the body font). `subscriberId` may be a Resend placeholder.
 */
export function libraryBlockHtml(
  subscriberId: string,
  newsletterNumber: number,
  margin = "24px 0",
): string {
  const url = libraryUrl(subscriberId, newsletterNumber, "email");
  return (
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:${margin};border-collapse:separate">` +
    `<tr><td style="background-color:${PLUM_SOFT};border-left:4px solid ${PLUM};border-radius:8px;padding:20px 24px">` +
    `<p style="margin:0 0 8px;font-family:${EMAIL_HEADING_FONT};font-size:20px;font-weight:700;line-height:1.3;color:${INK}">${LIBRARY_BLOCK_COPY.heading}</p>` +
    `<p style="margin:0 0 16px;font-size:16px;line-height:1.5;color:${INK}">${LIBRARY_BLOCK_COPY.body}</p>` +
    `<a href="${url}" style="background-color:${ACTION};color:${CARD};font-size:16px;font-weight:600;padding:12px 22px;border-radius:6px;text-decoration:none;display:inline-block">${LIBRARY_BLOCK_COPY.button}</a>` +
    `</td></tr></table>`
  );
}

/**
 * Replace each `[[newsletter-library]]` paragraph with the library block.
 *
 * In web mode (the reader is already on the site) or without a subscriber id
 * (nothing to personalize the link with), the paragraph is removed instead.
 * `subscriberId` may be a Resend placeholder like `{{{contact.neon_id}}}`.
 */
export function replaceLibraryBlock(
  html: string,
  subscriberId: string | undefined,
  newsletterNumber: number,
  mode: "web" | "email",
): string {
  if (mode === "web" || !subscriberId)
    return html.replace(TOKEN_PARAGRAPH_RE, "");
  return html.replace(TOKEN_PARAGRAPH_RE, () =>
    libraryBlockHtml(subscriberId, newsletterNumber),
  );
}

/**
 * Template variable for the library URL, used as a link's address in the
 * editor so any words can link to the library. resolve.ts lists it in
 * TEMPLATE_VARS so Liquid and the broadcast converter leave it alone.
 */
export const LIBRARY_URL_VAR = "library_url";

const LIBRARY_URL_RE = new RegExp(`\\{\\{\\s*${LIBRARY_URL_VAR}\\s*\\}\\}`, "g");

/**
 * Replace each `{{library_url}}` with the library URL (see libraryUrl()).
 * `subscriberId` may be a Resend placeholder like `{{{contact.neon_id}}}`.
 */
export function replaceLibraryUrl(
  html: string,
  subscriberId: string | undefined,
  newsletterNumber: number,
  mode: "web" | "email",
): string {
  const url = libraryUrl(subscriberId, newsletterNumber, mode);
  return html.replace(LIBRARY_URL_RE, () => url);
}

/**
 * The library block as standalone email chrome, for injectEmailChrome() to
 * place above an issue body that has no h1/h2 to put it before. Wrapped in the same centered max-width table as
 * the other chrome fragments; the wrapper sets the body font, since chrome sits
 * outside the editor's content cell.
 */
export function libraryBlockFragment(
  subscriberId: string,
  newsletterNumber: number,
): string {
  return (
    `<table align="center" width="100%" border="0" cellpadding="0" cellspacing="0" role="presentation" style="max-width:600px;margin:0 auto;">` +
    `<tr><td style="font-family:${EMAIL_BODY_FONT};font-size:16px;">` +
    libraryBlockHtml(subscriberId, newsletterNumber, "0 0 24px") +
    `</td></tr></table>`
  );
}
