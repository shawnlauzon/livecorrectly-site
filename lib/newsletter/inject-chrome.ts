/**
 * Inject email chrome (logo, signature, footer) into composeReactEmail() HTML output.
 *
 * composeReactEmail() produces a complete HTML document with this structure:
 *
 *   <html>
 *     <body>
 *       <table>                        ← outer wrapper
 *         <tr><td>                     ← font-family, font-size set here
 *           <table>                    ← max-width content table
 *             <tr>
 *               <td>                   ← innermost content cell
 *                 [editor content]
 *               </td>
 *             </tr>
 *           </table>
 *         </td></tr>
 *       </table>
 *     </body>
 *   </html>
 *
 * This module:
 * - Injects the logo right after <body> (above the table structure)
 * - Injects signature + postscripts + footer right before </body> (below the table structure)
 * - Fixes font-size:1em → EMAIL_BODY_FONT_SIZE so relative units resolve correctly
 */

import {
  logoFragment,
  preheaderFragment,
  noteFragment,
  signatureFragment,
  postscriptFragments,
  footerFragment,
} from './chrome-fragments';
import { libraryBlockFragment, libraryBlockHtml } from './library-block';
import { shareFragment, type SharedIssue } from './share';
import { EMAIL_BODY_FONT, EMAIL_BODY_FONT_SIZE, EMAIL_HEADING_FONT } from '../email/fonts';
import { EMAIL_COLORS } from '../email/colors';

export interface InjectChromeOptions {
  appUrl?: string;
  unsubscribeUrl: string;
  postscripts: string[];
  /** Hidden inbox preview text, injected first inside <body> */
  preheader?: string;
  /** Shared note shown between the logo and the issue body */
  note?: string;
  /** The Permission Slip masthead above the note; omitted when false. Default: shown */
  masthead?: boolean;
  /**
   * Personalizes the newsletter library block, shown just before the article's
   * first h1/h2 (after the note when it has neither); omitted → no block
   */
  library?: { subscriberId: string; newsletterNumber: number };
  /** The issue the automatic share line (below the postscripts) shares; omitted → no line */
  share?: SharedIssue;
}

/** An <img>, optionally inside the <a> the editor wraps linked images in. */
const IMAGE = String.raw`<img\b[^>]*>\s*(?:<\/a>\s*)?`;
/** A paragraph holding nothing but one <em> — a caption when it follows an image. */
const CAPTION_RE = new RegExp(
  String.raw`(${IMAGE})<p\b([^>]*?)style="([^"]*)"(?=>\s*<em>(?:(?!<\/?em\b|<\/p>)[\s\S])*<\/em>\s*<\/p>)`,
  'gi',
);

/** A `color:` declaration on its own — not border-color, background-color, etc. */
const COLOR_DECL = String.raw`(?<![-\w])color:`;

/**
 * The blue the editor's theme ('basic' in @react-email/editor) writes on every
 * link. Not a brand color: body links in the email get the action color.
 */
const EDITOR_LINK_BLUE = '#0670DB';
/** An <a> tag's style up to its color declaration (the tag may span lines). */
const LINK_COLOR_RE = new RegExp(
  String.raw`(<a\b[^>]*?style="[^"]*?)${COLOR_DECL}\s*${EDITOR_LINK_BLUE}\b`,
  'gi',
);

/**
 * The editor's Button block in the brand's action color, bigger than the
 * editor's default (small, black). Replaces whatever look the issue was saved
 * with, since the editor theme is stored in each issue.
 */
const BUTTON_STYLE: Record<string, string> = {
  'background-color': EMAIL_COLORS.action,
  color: EMAIL_COLORS.ground,
  'font-size': '18px',
  'font-weight': '600',
  'padding-top': '14px',
  'padding-right': '28px',
  'padding-bottom': '14px',
  'padding-left': '28px',
  'border-radius': '2px',
};
/** An editor button: an <a> whose class list includes "button". */
const BUTTON_TAG_RE = /<a\b[^>]*\bclass="[^"]*\bbutton\b[^"]*"[^>]*>/gi;

/** Room above and below a button, on the cell that holds it (Outlook ignores margins). */
const BUTTON_SPACING = 'padding-top:24px;padding-bottom:24px';
/** The editor's column cell around a button, without a style of its own. */
const BUTTON_CELL_RE = /(<td\b(?![^>]*\bstyle=)[^>]*\bdata-id="__react-email-column"[^>]*)>(\s*<a\b[^>]*\bclass="[^"]*\bbutton\b)/gi;

function styleButtons(html: string): string {
  return html.replace(BUTTON_CELL_RE, `$1 style="${BUTTON_SPACING}">$2`).replace(BUTTON_TAG_RE, (tag) =>
    tag.replace(/\bstyle="([^"]*)"/i, (_match, style: string) => {
      const kept = style
        .split(';')
        .map((decl) => decl.trim())
        .filter((decl) => decl && !(decl.split(':')[0].trim().toLowerCase() in BUTTON_STYLE));
      const brand = Object.entries(BUTTON_STYLE).map(([prop, value]) => `${prop}:${value}`);
      return `style="${[...kept, ...brand].join(';')}"`;
    }),
  );
}

/**
 * Style the issue body. Runs on the body alone, before chrome (which has its
 * own logo image and colors) is added:
 * - More room above each image, and below an italic caption that follows one,
 *   so image + caption read as a unit.
 * - Brand text colors: the editor theme writes black body text (saved issues
 *   keep it), which becomes ink-soft; headings without their own color get ink.
 * - Brand link color: the editor theme's blue on links becomes the action color
 *   (a link given its own color keeps it).
 * - Buttons: the brand action color, bigger (styleButtons()).
 * - Heading font: issues saved under an older editor theme name a web font in
 *   their headings; every email heading is the email heading font.
 */
function styleIssueBody(html: string): string {
  return styleButtons(html)
    // &#x27; (the editor's escaped quote) contains a ';', so match it explicitly.
    .replace(
      /(<h[1-3]\b[^>]*?style="[^"]*?)font-family:(?:&#x27;|[^;"])*/gi,
      `$1font-family:${EMAIL_HEADING_FONT}`,
    )
    .replace(/<img\b([^>]*?)style="/gi, '<img$1style="margin-top:32px;')
    .replace(CAPTION_RE, '$1<p$2style="$3;margin-bottom:24px"')
    .replace(new RegExp(`${COLOR_DECL}\\s*#000000\\b`, 'gi'), `color:${EMAIL_COLORS.inkSoft}`)
    .replace(LINK_COLOR_RE, `$1color:${EMAIL_COLORS.action}`)
    .replace(
      new RegExp(`<(h[1-3])\\b([^>]*?)style="(?![^"]*${COLOR_DECL})`, 'gi'),
      `<$1$2style="color:${EMAIL_COLORS.ink};`,
    );
}

/** The article's first top-level heading: the library block goes just before it. */
export const FIRST_HEADING_RE = /<h[12]\b/i;

/**
 * Inject email chrome into composeReactEmail() HTML output.
 *
 * Injects the hidden preheader, logo and optional note after <body> and the
 * suffix (signature, postscripts, share line, footer) before </body>, so chrome sits
 * outside the table structure. The optional library block goes inside the
 * article, just before its first h1/h2 — or after the note when the article
 * has neither.
 *
 * Also normalizes font-size:1em → EMAIL_BODY_FONT_SIZE on the outer content <td>
 * so that the editor's relative em units resolve to a readable base size.
 */
export function injectEmailChrome(
  html: string,
  options: InjectChromeOptions,
): string {
  const appUrl = options.appUrl ?? process.env.APP_URL ?? 'https://www.livecorrectly.com';

  // Build fragment strings (prefix is finished below, once the body is known)
  const note = noteFragment(options.note ?? '');
  const masthead = options.masthead === false ? '' : logoFragment(appUrl, { beforeNote: Boolean(note) });
  const prefixParts = [masthead, note];
  const signature = signatureFragment(appUrl);
  const ps = postscriptFragments(options.postscripts);
  const footer = footerFragment(options.unsubscribeUrl);

  const share = options.share ? shareFragment(options.share) : '';

  // Assemble the suffix: signature, then postscripts (if any), the share line
  // (if the issue is on the web), then footer.
  // Wrap in a centered max-width table to match the content area width.
  const suffixContent = [signature, ps, share, footer].filter(Boolean).join('\n');
  const suffix = `<table align="center" width="100%" border="0" cellpadding="0" cellspacing="0" role="presentation" style="max-width:600px;margin:0 auto;"><tr><td style="font-family:${EMAIL_BODY_FONT};font-size:${EMAIL_BODY_FONT_SIZE};">${suffixContent}</td></tr></table>`;

  // The frame (matches the welcome emails' EmailLayout): ground-colored page,
  // everything but the hidden preheader on one white 660px column.
  const frameOpen =
    `<table data-newsletter-frame width="100%" border="0" cellpadding="0" cellspacing="0" role="presentation" style="background-color:${EMAIL_COLORS.ground}"><tr><td>` +
    `<table align="center" width="100%" border="0" cellpadding="0" cellspacing="0" role="presentation" style="max-width:660px;margin:0 auto;background-color:${EMAIL_COLORS.card}"><tr><td style="padding:32px 24px">`;
  const frameClose = `</td></tr></table></td></tr></table>`;

  // Inject the preheader and frame (logo, note) right after <body...>, and suffix + frame
  // close right before </body>. Chrome sits outside the editor's table structure for correct ordering.
  const bodyOpenPattern = /<body\b[^>]*>/i;
  const bodyMatch = bodyOpenPattern.exec(html);
  if (!bodyMatch) {
    console.warn('[inject-chrome] Could not find <body> tag in composeReactEmail output');
    return html;
  }

  const bodyCloseIndex = html.indexOf('</body>');
  if (bodyCloseIndex === -1) {
    console.warn('[inject-chrome] Could not find </body> tag in composeReactEmail output');
    return html;
  }

  const bodyInsertPos = bodyMatch.index + bodyMatch[0].length;
  // The editor paints <body> white; the page around the column is ground.
  const bodyTag = bodyMatch[0]
    .replace(/\s+style="[^"]*"/i, '')
    .replace(/\s*\/?>$/, ` style="background-color:${EMAIL_COLORS.ground}">`);

  // Styled before the library block goes in, so the block keeps its own styles
  let issueBody = styleIssueBody(html.slice(bodyInsertPos, bodyCloseIndex));
  if (options.library) {
    const { subscriberId, newsletterNumber } = options.library;
    const heading = FIRST_HEADING_RE.exec(issueBody);
    if (heading) {
      issueBody =
        issueBody.slice(0, heading.index) +
        libraryBlockHtml(subscriberId, newsletterNumber) +
        issueBody.slice(heading.index);
    } else {
      prefixParts.push(libraryBlockFragment(subscriberId, newsletterNumber));
    }
  }
  const prefix = prefixParts.filter(Boolean).join('\n');

  let result =
    html.slice(0, bodyMatch.index) + bodyTag +
    '\n' + preheaderFragment(options.preheader ?? '') + frameOpen + '\n' + prefix + '\n' +
    issueBody +
    '\n' + suffix + frameClose + '\n' +
    html.slice(bodyCloseIndex);

  // Set the issue body in the brand body font. The editor's theme writes its
  // own font-family next to font-size:1em on the outer content <td>, and saved
  // issues keep whatever font was current when they were saved. Lazy and
  // quote-bounded rather than [^;]: the editor escapes quotes as &#x27;.
  result = result.replace(
    /font-family:[^"]*?(;\s*font-size:\s*1em)/,
    `font-family:${EMAIL_BODY_FONT}$1`,
  );

  // Fix font-size: 1em → EMAIL_BODY_FONT_SIZE on the outer content <td> so relative em units
  // in the editor content resolve to a readable base size.
  result = result.replace(
    /font-size:\s*1em/,
    `font-size:${EMAIL_BODY_FONT_SIZE}`,
  );

  // Add font-family to h1-h3 headings that don't already have it.
  // Covers newsletters saved before the extendTheme fix was added.
  result = result.replace(
    /<(h[1-3])\b([^>]*?)style="(?![^"]*font-family)([^"]*)"/gi,
    `<$1$2style="font-family:${EMAIL_HEADING_FONT};$3"`,
  );

  // Tighten list spacing: override the basic theme defaults (1em after lists,
  // 0.3em top+bottom on list items) for a more compact layout.
  result = result.replaceAll(
    /(<li\b[^>]*style="[^"]*?)padding-top:\s*0\.3em/gi,
    '$1padding-top:0.1em',
  );
  result = result.replaceAll(
    /(<li\b[^>]*style="[^"]*?)padding-bottom:\s*0\.3em/gi,
    '$1padding-bottom:0.1em',
  );
  result = result.replaceAll(
    /(<[uo]l\b[^>]*style="[^"]*?)padding-bottom:\s*1em/gi,
    '$1margin-top:-0.5em;padding-bottom:0.25em',
  );

  return result;
}
