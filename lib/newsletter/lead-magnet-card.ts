import { EMAIL_COLORS } from '@/lib/email/colors';
import { PRODUCTION_URL } from '@/lib/site-url';
import { subscriberPageUrl } from './local-link';

/**
 * A lead magnet placed in an issue: its link-preview image, linked to its page.
 *
 * The editor saves it as a paragraph holding `[[lead-magnet <slug>|<title>]]`,
 * or `[[lead-magnet <slug> shared|<title>]]` when the reader's own link is
 * turned off: then every copy is the plain address's, safe to forward or share.
 * Like the newsletter library block it avoids `{{ }}`, which Liquid and the
 * broadcast converter would rewrite. The title is the image's alt text (many
 * email clients hide images until asked), kept up to date by the editor.
 * replaceLeadMagnetCards() swaps the paragraph for the image per reader.
 */
export const LEAD_MAGNET_CARD_PREFIX = 'lead-magnet';

/** The word in the token that turns the reader's own link off. */
const SHARED_FLAG = 'shared';

/** The token for a lead magnet (`|` and `]` can't appear in its title). */
export function leadMagnetCardToken(slug: string, title: string, { shared = false }: { shared?: boolean } = {}): string {
  const cleanTitle = title.replace(/[|\]\r\n]/g, ' ').replace(/\s+/g, ' ').trim();
  return `[[${LEAD_MAGNET_CARD_PREFIX} ${slug}${shared ? ` ${SHARED_FLAG}` : ''}|${cleanTitle}]]`;
}

/**
 * Paragraph (any attributes/whitespace, as the editor writes it) holding only
 * the token. The editor's HTML is pretty-printed, which can break the token
 * across lines wherever it has a space, so any run of whitespace counts as one.
 */
const CARD_PARAGRAPH_RE = /<p\b[^>]*>\s*\[\[lead-magnet\s+([a-z0-9-]+)(\s+shared)?\s*\|([^\]]*)\]\]\s*<\/p\s*>/g;

/** Path of the lead magnet's link-preview image (see app/api/lead-magnet-image/[slug]). */
export function leadMagnetCardImagePath(slug: string): string {
  return `/api/lead-magnet-image/${slug}`;
}

/**
 * The issue's first image, a lead magnet placed in it counting as one: an
 * uploaded image's address, or a lead magnet's image path on the site (a
 * site path, so the image optimizer serves it as a local image anywhere).
 */
export function firstIssueImage(html: string): string | null {
  const img = /<img[^>]+src=["']([^"']+)["']/i.exec(html);
  const card = new RegExp(CARD_PARAGRAPH_RE.source, 'i').exec(html);
  if (card && (!img || card.index < img.index)) return leadMagnetCardImagePath(card[1]);
  return img?.[1] ?? null;
}

/** The image's full address, the reader's own with their id. */
export function leadMagnetCardImageUrl(slug: string, subscriberId?: string): string {
  const base = `${process.env.APP_URL ?? PRODUCTION_URL}${leadMagnetCardImagePath(slug)}`;
  return subscriberId ? `${base}?s=${subscriberId}` : base;
}

/**
 * Replace each lead magnet token paragraph with its image, linked to the
 * lead magnet, written as the editor writes a linked image (a bare `<img>` in
 * an `<a>`, no paragraph), so it's treated as one: the email's image spacing
 * and caption rules, the web's image styles. In email the image and the link are the reader's own (`?s=`):
 * the image says "for <name>", the page opens as theirs. On the web there's no
 * reader to name, and a shared one (reader's own link turned off) is for
 * passing on, so both are the plain address's image and page (a shared one in
 * email keeps the email UTMs).
 * `subscriberId` may be a Resend placeholder like `{{{contact.neon_id}}}`.
 */
export function replaceLeadMagnetCards(
  html: string,
  subscriberId: string | undefined,
  newsletterNumber: number,
  mode: 'web' | 'email',
): string {
  return html.replace(CARD_PARAGRAPH_RE, (_match, slug: string, shared: string | undefined, wrappedTitle: string) => {
    const title = wrappedTitle.replace(/\s+/g, ' ').trim();
    const reader = mode === 'email' && !shared ? subscriberId : undefined;
    const href = subscriberPageUrl(`/${slug}`, reader, newsletterNumber, mode);
    const src = leadMagnetCardImageUrl(slug, reader);
    return (
      `<a href="${escapeAttr(href)}" style="display:block;text-decoration:none">` +
      `<img src="${escapeAttr(src)}" alt="${escapeAttr(title)}" width="600" ` +
      `style="display:block;width:100%;max-width:600px;height:auto;border:1px solid ${EMAIL_COLORS.stone};border-radius:8px" />` +
      `</a>`
    );
  });
}

/** The title came out of saved HTML text, so `&` and `"` are already entities; only `"` needs care here. */
function escapeAttr(value: string): string {
  return value.replace(/"/g, '&quot;');
}
