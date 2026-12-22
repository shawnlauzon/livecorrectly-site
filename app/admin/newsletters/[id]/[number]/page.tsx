'use client';

import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import type { LeadMagnetMetadata } from '@/lib/newsletter/lead-magnet';
import { Maximize, Minimize, Save, X } from 'lucide-react';
import { useRouter, useParams } from 'next/navigation';
import NextLink from 'next/link';
import { type Content, type Editor, type JSONContent } from '@tiptap/core';
import { PluginKey } from '@tiptap/pm/state';
import { EditorProvider, useCurrentEditor } from '@tiptap/react';
import { Placeholder } from '@tiptap/extension-placeholder';
import { StarterKit } from '@react-email/editor/extensions';
import { EmailTheming, useEditorImage, imageSlashCommand } from '@react-email/editor/plugins';
import { BubbleMenu, SlashCommand, defaultSlashCommands } from '@react-email/editor/ui';
import { composeReactEmail } from '@react-email/editor/core';
import { toast, Toaster } from 'sonner';
import { PreviewBody } from './preview-body';
import { LinkBubble, TextBubbleMenu } from './link-bubble';
import { RelativeLink } from './relative-link';
import '@react-email/editor/themes/default.css';
import styles from './editor.module.css';
import { NEWSLETTER_THEME, NewsletterButton } from './newsletter-theme';
import { validateButtonHref } from './link-href';
import { EMAIL_BODY_FONT_SIZE } from '@/lib/email/fonts';
import adminStyles from '../../../admin.module.css';
import { VariableNode, VariableEditForm, VARIABLE, VARIABLE_BUBBLE_KEY } from './variable-node';
import { InlineConditionNode, InlineConditionEditForm } from './inline-condition-node';
import { BraceShortcuts } from './brace-shortcuts';
import { convertInlineLiquidInDoc } from './liquid-paste';
import { ConditionalBlockNode, ConditionalBranchNode, ConditionalKeymap, IF_THEN_ELSE } from './conditional-node';
import { LiquidClipboard } from './liquid-paste-extension';
import { NEWSLETTER_LIBRARY } from './library-block-command';
import { SHARE_LINK } from './share-link-command';
import { JustForYouNode, JUST_FOR_YOU_COMMAND } from './just-for-you-node';
import { OneParagraphNode, ONE_PARAGRAPH_COMMAND } from './one-paragraph-node';
import { SectionSelect } from './section-select';
import { byFirstName } from './subscriber-order';
import { LeadMagnetImageField } from './lead-magnet-image-field';
import { joinOneParagraphs } from '@/lib/newsletter/one-paragraph';
import { slugFromSubject } from '@/lib/newsletter/slugify';
import { useFocusMode } from './focus-mode';
import { adminEditorRedirect, LEAD_MAGNETS_ADMIN_PATH } from '@/lib/newsletter/lead-magnet';
import { elementSide, syncScroll } from './scroll-sync';
import { uploadNewsletterImage } from './upload-image-client';
import { PostscriptImageButton, type PostscriptSelection } from './postscript-image-button';
import { PostscriptLinkButton } from './postscript-link-button';
import LightboxLinks from '@/components/lightbox-links';
import { browserImageHosts } from '@/lib/newsletter/image-link';
import { linkPostscript } from '@/lib/newsletter/postscript-link';
import { ContentBlockNode } from './content-block-node';
import { LeadMagnetCardNode, LEAD_MAGNET_CARD_COMMAND } from './lead-magnet-card-node';
import { ContentBlockTrigger, filterSlashItems } from './content-block-trigger';
import { orderForSlashMenu } from './slash-menu-order';
import hdChart from '@/lib/hd-chart';
import { types, innerAuthorityTypes, definitions } from '@/lib/hd-chart/constants';
import type { Subscriber } from '@/lib/types/subscriber';
import { Bodygraph } from '@/components/bodygraph/bodygraph';
import { ChartLightbox } from '@/components/admin/chart-lightbox';
import { clearAdminPassword, getAdminPassword } from '@/lib/admin-client-auth';
import { issueLabel } from '@/lib/newsletter/one-off';
import { PRODUCTION_URL } from '@/lib/site-url';

/** Shown before a lead magnet's slug: its public address is /<slug> */
const ADDRESS_PREFIX = `${new URL(PRODUCTION_URL).host.replace(/^www\./, '')}/`;

interface NewsletterData {
  number: number;
  subject: string;
  preview: string;
  slug: string | null;
  description: string;
  postscripts: string[];
  bodyJson: unknown | null;
  bodyHtml: string | null;
  /** Sent once to a chosen segment, outside the series (see lib/newsletter/one-off.ts) */
  oneOff: boolean;
  /** A lead magnet: shown at its own address, never sent (see lib/newsletter/lead-magnet.ts) */
  leadMagnet: boolean;
  /** Settings only some issues use: a lead magnet's landing pitch and button wording */
  metadata: LeadMagnetMetadata;
  updatedAt: string;
  createdAt: string;
}

interface EditorHandle {
  getEmailHTML: () => Promise<string>;
  getJSON: () => JSONContent;
}

/** Bridges the TipTap editor instance into an imperative ref for save. */
function RefBridge({
  editorRef,
  onUpdate,
}: {
  editorRef: React.RefObject<EditorHandle | null>;
  onUpdate: () => void;
}) {
  const { editor } = useCurrentEditor();
  const onUpdateRef = useRef(onUpdate);
  useEffect(() => { onUpdateRef.current = onUpdate; });

  React.useImperativeHandle(editorRef, () => ({
    getEmailHTML: async () => {
      if (!editor) return '';
      // Saved and previewed HTML: a One paragraph block is already one paragraph
      return joinOneParagraphs((await composeReactEmail({ editor })).html);
    },
    getJSON: () => editor?.getJSON() ?? { type: 'doc', content: [] },
  }), [editor]);

  useEffect(() => {
    if (!editor) return;
    const handler = () => onUpdateRef.current();
    editor.on('update', handler);
    return () => { editor.off('update', handler); };
  }, [editor]);

  return null;
}

const inlineConditionBubblePluginKey = new PluginKey('inlineConditionBubbleMenu');

/**
 * Walk a TipTap JSON tree and collect hrefs that have `data-relative: "true"`.
 * Used at save time to re-inject the attribute into the HTML that
 * composeReactEmail() strips.
 */
function collectRelativeHrefs(json: JSONContent): Set<string> {
  const hrefs = new Set<string>();
  function walk(node: JSONContent) {
    for (const mark of node.marks ?? []) {
      if (
        mark.type === 'link' &&
        mark.attrs?.['data-relative'] === 'true' &&
        mark.attrs?.href
      ) {
        hrefs.add(mark.attrs.href as string);
      }
    }
    for (const child of node.content ?? []) walk(child);
  }
  walk(json);
  return hrefs;
}

/**
 * Re-inject `data-relative="true"` into `<a>` tags whose hrefs are marked
 * relative in the TipTap JSON. Needed because composeReactEmail() strips
 * custom data-* attributes from link marks.
 */
function injectRelativeAttrs(html: string, json: JSONContent): string {
  const relativeHrefs = collectRelativeHrefs(json);
  let result = html;
  for (const href of relativeHrefs) {
    const escaped = href.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    result = result.replace(
      new RegExp(`(<a\\b[^>]*?href="${escaped}"[^>]*?)(/?>)`, 'g'),
      '$1 data-relative="true"$2',
    );
  }
  return result;
}

const slashCommandItems = orderForSlashMenu([
  ...defaultSlashCommands, imageSlashCommand, VARIABLE, IF_THEN_ELSE, JUST_FOR_YOU_COMMAND, ONE_PARAGRAPH_COMMAND, NEWSLETTER_LIBRARY, LEAD_MAGNET_CARD_COMMAND, SHARE_LINK,
]);


function EditorPanel({
  content,
  editorKey,
  num,
  subject,
  preview,
  slug,
  description,
  postscripts,
  leadMagnet,
  metadata,
  dirty,
  setDirty,
  editorRef,
  onEditorUpdate,
  updatedAt,
  setUpdatedAt,
  createdAt,
  onConflict,
  onConflictResolved,
  conflicted,
  movedTo,
  onMoved,
  fullScreen,
  onEnterFullScreen,
  onExitFullScreen,
  scrollRef,
}: {
  content: Content;
  editorKey: number;
  num: number;
  subject: string;
  preview: string;
  slug: string;
  description: string;
  postscripts: string[];
  /** A lead magnet saves its metadata (landing pitch, button wording) and has no postscripts */
  leadMagnet: boolean;
  metadata: LeadMagnetMetadata;
  dirty: boolean;
  setDirty: (d: boolean) => void;
  editorRef: React.RefObject<EditorHandle | null>;
  onEditorUpdate: () => void;
  updatedAt: string | null;
  setUpdatedAt: (ts: string) => void;
  /** Identifies the loaded issue; saves are refused if it's no longer at `num` */
  createdAt: string | null;
  onConflict: () => void;
  onConflictResolved: () => void;
  conflicted: boolean;
  /** Set once a save finds the issue reordered (its new number) or deleted (null) */
  movedTo: number | null | undefined;
  onMoved: (movedTo: number | null) => void;
  /** Full-screen editing: only the body and the preview, no save bar */
  fullScreen: boolean;
  onEnterFullScreen: () => void;
  onExitFullScreen: () => void;
  /** The editor's scrolling box, kept in step with the preview */
  scrollRef: React.RefObject<HTMLDivElement | null>;
}) {
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const savingRef = useRef(false);
  const conflictedRef = useRef(conflicted);
  useEffect(() => { conflictedRef.current = conflicted; }, [conflicted]);
  const { id: publicationId } = useParams<{ id: string }>();
  const moved = movedTo !== undefined;
  const movedRef = useRef(moved);
  useEffect(() => { movedRef.current = moved; }, [moved]);

  const handleUploadImage = useCallback(
    async (file: File) => ({ url: await uploadNewsletterImage(file) }),
    [],
  );

  const imageExtension = useEditorImage({ uploadImage: handleUploadImage });

  const extensions = useMemo(() => [
    // Our Button: centered by default (newsletter-theme.ts)
    StarterKit.configure({ CodeBlockPrism: false, Link: false, Button: false }),
    NewsletterButton,
    RelativeLink,
    Placeholder.configure({
      placeholder: ({ node }: { node: { type: { name: string }; attrs: { level?: number } } }) => {
        if (node.type.name === 'heading') return `Heading ${node.attrs.level}`;
        return "Press '/' for commands, '{{' for variable, '{%' for conditional";
      },
      includeChildren: true,
    }),
    EmailTheming.configure({
      theme: NEWSLETTER_THEME,
    }),
    imageExtension,
    VariableNode,
    InlineConditionNode,
    ContentBlockNode,
    LeadMagnetCardNode,
    ContentBlockTrigger,
    ConditionalBlockNode,
    ConditionalBranchNode,
    ConditionalKeymap,
    JustForYouNode,
    OneParagraphNode,
    SectionSelect,
    BraceShortcuts,
    LiquidClipboard,
  ], [imageExtension]);

  const handleSave = useCallback(async () => {
    if (!editorRef.current) return;
    const pwd = getAdminPassword();
    if (!pwd) return;
    if (savingRef.current) return;
    // Another issue holds this number now; never save over it.
    if (movedRef.current) return;

    savingRef.current = true;
    setSaving(true);
    setSaveMessage(null);

    try {
      const html = await editorRef.current.getEmailHTML();
      const json = editorRef.current.getJSON();
      const processedHtml = injectRelativeAttrs(html, json);

      const res = await fetch(`/api/admin/newsletters/${num}`, {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${pwd}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          bodyJson: json,
          bodyHtml: processedHtml,
          subject: subject || undefined,
          preview: preview || undefined,
          slug: slug.trim() || null,
          description: description || undefined,
          ...(leadMagnet ? { metadata } : { postscripts }),
          // After a conflict, saving again is an explicit overwrite (see banner),
          // so skip the stale-version check that would just 409 again.
          expectedUpdatedAt: conflictedRef.current ? undefined : updatedAt,
          // Always checked, even when overwriting: the issue must still be at this number.
          expectedCreatedAt: createdAt ?? undefined,
        }),
      });

      if (res.status === 409) {
        const conflictData = await res.json();
        if ('movedTo' in conflictData) {
          onMoved(conflictData.movedTo);
        } else {
          onConflict();
        }
        return;
      }

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || `HTTP ${res.status}`);
      }

      const resData = await res.json();
      if (resData.updatedAt) {
        setUpdatedAt(resData.updatedAt);
      }

      const time = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
      setSaveMessage(`Saved at ${time}`);
      setDirty(false);
      onConflictResolved();
    } catch (err) {
      setSaveMessage(`Error: ${err instanceof Error ? err.message : 'Unknown'}`);
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }, [editorRef, num, subject, preview, slug, description, postscripts, leadMagnet, metadata, setDirty, updatedAt, setUpdatedAt, createdAt, onConflict, onConflictResolved, onMoved]);

  // Auto-save every 30 seconds when dirty
  const dirtyRef = useRef(dirty);
  useEffect(() => { dirtyRef.current = dirty; }, [dirty]);
  const handleSaveRef = useRef(handleSave);
  useEffect(() => { handleSaveRef.current = handleSave; }, [handleSave]);

  useEffect(() => {
    const interval = setInterval(() => {
      if (dirtyRef.current && !savingRef.current && !conflictedRef.current) {
        void handleSaveRef.current();
      }
    }, 30_000);
    return () => clearInterval(interval);
  }, []);

  // Ctrl+S / Cmd+S keyboard shortcut
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        e.preventDefault();
        void handleSaveRef.current();
      }
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, []);

  return (
    <>
      {/* Moved banner — the issue was reordered or deleted while open */}
      {moved && (
        <div className={styles.conflictBanner}>
          <span>
            {movedTo === null
              ? 'This newsletter was deleted while it was open. Changes here can no longer be saved.'
              : `This newsletter was moved to #${movedTo} while it was open, so changes here can't be saved. Open #${movedTo} to keep editing.`}
          </span>
          {movedTo !== null && (
            <a
              href={`/admin/newsletters/${publicationId}/${movedTo}`}
              className={styles.conflictReloadButton}
            >
              Open #{movedTo}
            </a>
          )}
        </div>
      )}

      {/* Conflict warning banner */}
      {conflicted && !moved && (
        <div className={styles.conflictBanner}>
          <span>This newsletter was saved in another window. Reload to get the latest version, or save again to overwrite.</span>
          <button
            onClick={() => window.location.reload()}
            className={styles.conflictReloadButton}
          >
            Reload
          </button>
        </div>
      )}

      {/* Bar above the editor's box, level with the preview's header. Full
          screen shows only errors, not "Saved". */}
      <div className={styles.saveBar}>
        <span className={styles.editorLabel}>{leadMagnet ? 'Body' : 'Email body'}</span>
        {saveMessage && (!fullScreen || saveMessage.startsWith('Error')) && (
          <span
            className={
              saveMessage.startsWith('Error')
                ? styles.saveError
                : styles.saveSuccess
            }
          >
            {saveMessage}
          </span>
        )}
        <button
          onClick={fullScreen ? onExitFullScreen : onEnterFullScreen}
          className={styles.iconButton}
          title={fullScreen ? 'Exit full screen' : 'Full screen: just the email body and the preview'}
          aria-label={fullScreen ? 'Exit full screen' : 'Full screen'}
        >
          {fullScreen ? <Minimize size={18} aria-hidden="true" /> : <Maximize size={18} aria-hidden="true" />}
        </button>
        <button
          onClick={handleSave}
          disabled={saving || moved}
          className={styles.saveButton}
          title={saving ? 'Saving…' : 'Save (⌘S)'}
          aria-label={saving ? 'Saving' : 'Save'}
        >
          <Save size={18} aria-hidden="true" />
        </button>
      </div>

      {/* Editor. Text at the size readers get: the theme sizes text in em */}
      <div className={styles.editorWrap} ref={scrollRef} style={{ fontSize: EMAIL_BODY_FONT_SIZE }}>
        <EditorProvider
          key={editorKey}
          extensions={extensions}
          content={content}
          immediatelyRender={false}
          editorProps={{
            transformPastedHTML(html) {
              // Strip inline styles and classes so PreservedStyle doesn't
              // capture colors/fonts the editor UI can't remove.
              return html.replace(/\s+style="[^"]*"/gi, '').replace(/\s+class="[^"]*"/gi, '');
            },
          }}
        >
          <RefBridge editorRef={editorRef} onUpdate={() => { setDirty(true); onEditorUpdate(); }} />
          <TextBubbleMenu currentNumber={num} />
          <LinkBubble currentNumber={num} />
          {/* Our address check, so buttons can link to {{year_ahead_url}} and the other link variables */}
          <BubbleMenu.ButtonDefault validateUrl={validateButtonHref} />
          <BubbleMenu.ImageDefault />
          <BubbleMenu
            pluginKey={VARIABLE_BUBBLE_KEY}
            trigger={({ editor: e }: { editor: Editor }) => e.isActive('variableNode')}
            placement="bottom"
          >
            <VariableEditForm />
          </BubbleMenu>
          <BubbleMenu
            pluginKey={inlineConditionBubblePluginKey}
            trigger={({ editor: e }: { editor: Editor }) =>
              e.isActive('inlineCondition', { tagType: 'if' }) || e.isActive('inlineCondition', { tagType: 'elsif' })}
            placement="bottom"
          >
            <InlineConditionEditForm />
          </BubbleMenu>
          <SlashCommand items={slashCommandItems} filterItems={filterSlashItems} />
        </EditorProvider>
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------
// Preview pane — resolves Liquid + contact vars via server API
// ---------------------------------------------------------------------------

/** Short dropdown labels, keyed by the `definitions` constant ('none' is omitted). */
const DEFINITION_LABELS: Record<string, string> = {
  single: 'Single Definition',
  split: 'Simple Split',
  'triple split': 'Triple-Split',
  'quadruple split': 'Quad Split',
};

/** Labels for wide splits, keyed by hdChart().splitType() codes. */
const SPLIT_WIDTH_LABELS: Record<string, string> = {
  '2W': 'Wide Split',
  '2VW': 'Very Wide Split',
};

/** Format a subscriber's profile number (e.g. 46 → "4/6"). */
function formatProfile(profile: number): string {
  const s = String(profile);
  if (s.length === 2) return `${s[0]}/${s[1]}`;
  return s;
}

/** Format a "YYYY-MM-DD" note date (e.g. "Oct 8") without a timezone shift. */
function formatNoteDate(sendDate: string): string {
  const [year, month, day] = sendDate.split('-').map(Number);
  return new Date(year, month - 1, day).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

/** The Preview menu's choice for the web version a visitor the site doesn't know sees (issues only). */
const NO_READER = 'no-reader';

function PreviewPane({
  scrollRef,
  editorRef,
  previewTrigger,
  postscripts,
  num,
  slug,
  oneOff,
  leadMagnet,
}: {
  /** The preview's scrolling box, kept in step with the editor */
  scrollRef: React.RefObject<HTMLDivElement | null>;
  editorRef: React.RefObject<EditorHandle | null>;
  previewTrigger: number;
  postscripts: string[];
  num: number;
  /** The slug as typed (may be unsaved): the share line shows only with one */
  slug: string;
  /** The "Send as" setting: a one-off has no Permission Slip masthead, and its library block is in its body */
  oneOff: boolean;
  /** A lead magnet is previewed as the reader sees it on the web, not as an email */
  leadMagnet: boolean;
}) {
  const [subscribers, setSubscribers] = useState<Subscriber[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [previewHtml, setPreviewHtml] = useState<string>('');
  // The web version's P.S.s (NO_READER), laid out as the issue page does
  const [previewPs, setPreviewPs] = useState<string[] | null>(null);
  const [chartOpen, setChartOpen] = useState(false);
  const closeChart = useCallback(() => setChartOpen(false), []);
  const [fetchError, setFetchError] = useState<string | null>(null);
  // Date of the note shown above the body ("YYYY-MM-DD"), chosen by the server
  const [noteDate, setNoteDate] = useState<string | null>(null);

  // Fetch subscribers on mount
  useEffect(() => {
    const pwd = getAdminPassword();
    if (!pwd) return;
    let cancelled = false;

    (async () => {
      try {
        const res = await fetch('/api/admin/subscribers', {
          headers: { Authorization: `Bearer ${pwd}` },
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        const subs: Subscriber[] = (data.subscribers ?? [])
          .filter((s: Subscriber) => s.chart?.chart != null)
          .sort(byFirstName);
        if (cancelled) return;
        setSubscribers(subs);
        if (subs.length > 0) setSelectedId(subs[0].id);
      } catch (err) {
        if (!cancelled) setFetchError(err instanceof Error ? err.message : 'Failed to load subscribers');
      }
    })();

    return () => { cancelled = true; };
  }, []);

  // Regenerate preview on trigger change or subscriber selection (debounced)
  useEffect(() => {
    if (!selectedId || !editorRef.current) return;

    const noReader = selectedId === NO_READER && !leadMagnet;
    const subscriber = subscribers.find(s => s.id === selectedId);
    if (!subscriber && !noReader) return;

    let cancelled = false;
    const timer = setTimeout(async () => {
      if (cancelled) return;
      try {
        const rawHtml = await editorRef.current!.getEmailHTML();
        const json = editorRef.current!.getJSON();
        const html = injectRelativeAttrs(rawHtml, json);
        if (cancelled) return;
        const pwd = getAdminPassword();
        const res = await fetch('/api/admin/newsletters/preview', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(pwd ? { Authorization: `Bearer ${pwd}` } : {}),
          },
          body: JSON.stringify(noReader
            ? { html, noReader: true, newsletterNumber: num, postscripts, slug }
            : { html, subscriberId: subscriber!.id, newsletterNumber: num, postscripts, slug, oneOff, leadMagnet }),
        });
        if (cancelled) return;
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        if (!cancelled) {
          setPreviewHtml(data.html);
          setPreviewPs(noReader ? data.ps ?? [] : null);
          setNoteDate(data.noteDate ?? null);
        }
      } catch (err) {
        console.error('Preview render error:', err);
        if (!cancelled) setPreviewHtml('<p style="color: var(--coral)">Preview error</p>');
      }
    }, 500);

    return () => { cancelled = true; clearTimeout(timer); };
  }, [previewTrigger, selectedId, subscribers, editorRef, postscripts, num, slug, oneOff, leadMagnet]);

  const selectedChart = subscribers.find(s => s.id === selectedId)?.chart?.chart ?? null;

  const subscriberLabel = useCallback((s: Subscriber) => {
    const chart = s.chart?.chart;
    const name = [s.first_name, s.last_name].filter(Boolean).join(' ');
    if (!chart) return name || s.email;
    const profile = chart.profile != null ? formatProfile(chart.profile) : '';
    const hdType = types[chart.type] ?? '';
    let authority = innerAuthorityTypes[chart.authority] ?? '';
    if (authority === 'None') {
      // Reflector has no authority qualifier; Projector with no authority is "Mental"
      authority = hdType === 'Reflector' ? '' : 'Mental';
    }
    const definition =
      SPLIT_WIDTH_LABELS[hdChart(chart).splitType()]
      ?? DEFINITION_LABELS[definitions[chart.definition]] ?? '';
    const design = [profile, authority, hdType].filter(Boolean).join(' ');
    return `${name} — ${design}${definition ? ` (${definition})` : ''}`;
  }, []);

  return (
    <div className={styles.rightColumn}>
      <div className={styles.previewHeader}>
        <span className={styles.previewLabel}>Preview</span>
        {fetchError ? (
          <span className={styles.previewEmpty}>{fetchError}</span>
        ) : (
          <select
            className={styles.previewSelect}
            value={selectedId}
            onChange={e => setSelectedId(e.target.value)}
          >
            {subscribers.length === 0 && (
              <option value="">Loading subscribers...</option>
            )}
            {!leadMagnet && subscribers.length > 0 && (
              <option value={NO_READER}>No reader (web version)</option>
            )}
            {subscribers.map(s => (
              <option key={s.id} value={s.id}>
                {subscriberLabel(s)}
              </option>
            ))}
          </select>
        )}
        {selectedChart && (
          <button
            type="button"
            className={styles.previewChartThumb}
            onClick={() => setChartOpen(true)}
            title="View chart"
            aria-label="View chart"
          >
            <Bodygraph chart={selectedChart} showGateNumbers={false} />
          </button>
        )}
        {noteDate && (
          <span className={styles.previewNoteLabel} title="The earliest note dated today or later">
            Note for {formatNoteDate(noteDate)}
          </span>
        )}
      </div>
      <div className={styles.previewBody} ref={scrollRef}>
        {!previewHtml && subscribers.length > 0 && (
          <p className={styles.previewEmpty}>Type in the editor to see a preview</p>
        )}
        {previewHtml && (
          // Lightbox links open as on the web issue page, instead of the
          // image replacing the editor (and its unsaved changes)
          <LightboxLinks imageHosts={browserImageHosts(window.location.origin)}>
            <PreviewBody html={previewHtml} leadMagnet={leadMagnet} webPs={previewPs} />
          </LightboxLinks>
        )}
      </div>
      {chartOpen && selectedChart && (
        <ChartLightbox chart={selectedChart} onClose={closeChart} />
      )}
    </div>
  );
}

export default function NewsletterEditorPage() {
  const router = useRouter();
  const params = useParams();
  const num = Number(params.number);

  const [_data, setData] = useState<NewsletterData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [conflicted, setConflicted] = useState(false);
  const [createdAt, setCreatedAt] = useState<string | null>(null);
  const [movedTo, setMovedTo] = useState<number | null | undefined>(undefined);

  // Metadata fields
  const [subject, setSubject] = useState('');
  const [preview, setPreview] = useState('');
  const [slug, setSlug] = useState('');
  // An issue opened without a slug takes one from its subject: each subject
  // edit makes it again, replacing any edit to the slug. One opened with a
  // slug keeps it (its address may already be out there)
  const [slugFollowsSubject, setSlugFollowsSubject] = useState(false);
  const [description, setDescription] = useState('');
  const [postscripts, setPostscripts] = useState<string[]>([]);
  // Each P.S. text box, so its image button can read the selected words
  const postscriptInputs = useRef<(HTMLInputElement | null)[]>([]);
  const [oneOff, setOneOff] = useState(false);
  const [leadMagnet, setLeadMagnet] = useState(false);
  const [metadata, setMetadata] = useState<LeadMagnetMetadata>({});
  const [changingKind, setChangingKind] = useState(false);

  // Editor content — set once after load
  const [editorContent, setEditorContent] = useState<Content | null>(null);
  const [editorKey, _setEditorKey] = useState(0);

  // Lifted editor ref + preview trigger
  const editorRef = useRef<EditorHandle | null>(null);
  const [previewTrigger, setPreviewTrigger] = useState(0);
  const fullScreen = useFocusMode();

  // Keep the editor's box and the preview scrolled to the same place. Both
  // scroll inside themselves (side by side; stacked, neither scrolls).
  const editorScrollRef = useRef<HTMLDivElement>(null);
  const previewScrollRef = useRef<HTMLDivElement>(null);
  const loaded = editorContent !== null;
  useEffect(() => {
    const editor = editorScrollRef.current;
    const preview = previewScrollRef.current;
    if (!loaded || !editor || !preview) return;
    return syncScroll(elementSide(editor), elementSide(preview));
  }, [loaded]);

  const handleEditorUpdate = useCallback(() => {
    setPreviewTrigger(t => t + 1);
  }, []);

  const fetchNewsletter = useCallback(async () => {
    const pwd = getAdminPassword();
    if (!pwd) {
      router.push('/admin');
      return;
    }

    try {
      const res = await fetch(`/api/admin/newsletters/${num}`, {
        headers: { Authorization: `Bearer ${pwd}` },
      });
      if (!res.ok) {
        if (res.status === 401) {
          clearAdminPassword();
          router.push('/admin');
          return;
        }
        throw new Error(`HTTP ${res.status}`);
      }
      const json: NewsletterData = await res.json();
      setData(json);
      setSubject(json.subject);
      setPreview(json.preview);
      setSlug(json.slug ?? '');
      setSlugFollowsSubject(!json.leadMagnet && !json.slug);
      setDescription(json.description);
      setPostscripts(json.postscripts ?? []);
      setOneOff(json.oneOff);
      setLeadMagnet(json.leadMagnet);
      // A lead magnet lives at /admin/lead-magnets/<number>, an issue under its newsletter
      const redirect = adminEditorRedirect({
        leadMagnet: json.leadMagnet,
        newsletterId: typeof params.id === 'string' ? params.id : undefined,
        number: num,
      });
      if (redirect) {
        router.replace(redirect);
        return;
      }
      setMetadata(json.metadata ?? {});
      setUpdatedAt(json.updatedAt);
      setCreatedAt(json.createdAt);

      if (json.bodyJson) {
        // `{% %}` / `{{ }}` text left inside sentences shows as chips; saving
        // writes the same Liquid back
        setEditorContent(convertInlineLiquidInDoc(json.bodyJson as JSONContent) as Content);
      } else {
        setEditorContent('<p></p>');
      }
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load');
    } finally {
      setLoading(false);
    }
  }, [num, router, params.id]);

  useEffect(() => {
    void (async () => { await fetchNewsletter(); })();
  }, [fetchNewsletter]);

  /**
   * Make this issue a one-off or a series issue. It gets a new number, so the
   * editor reopens at it; the server refuses issues that were sent or scheduled.
   */
  const handleKindChange = async (makeOneOff: boolean) => {
    const pwd = getAdminPassword();
    if (!pwd) return;
    setChangingKind(true);
    try {
      const res = await fetch(`/api/admin/newsletters/${num}/one-off`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${pwd}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ oneOff: makeOneOff }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? `Failed (${res.status})`);
        return;
      }
      router.replace(`/admin/newsletters/${params.id}/${data.number}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to change');
    } finally {
      setChangingKind(false);
    }
  };

  const handlePostscriptChange = (index: number, value: string) => {
    const updated = [...postscripts];
    updated[index] = value;
    setPostscripts(updated);
    setDirty(true);
  };

  // Runs when an upload finishes, seconds after it started: read the list as
  // it is then, so P.S. edits made meanwhile are kept.
  const handlePostscriptLinked = (index: number, sel: PostscriptSelection, url: string) => {
    setPostscripts((prev) => linkPostscript(prev, index, sel.original, sel.start, sel.end, url) ?? prev);
    setDirty(true);
  };

  const handleAddPostscript = () => {
    setPostscripts([...postscripts, '']);
    setDirty(true);
  };

  const handleRemovePostscript = (index: number) => {
    setPostscripts(postscripts.filter((_, i) => i !== index));
    setDirty(true);
  };

  if (loading) {
    return (
      <div className={adminStyles.container}>
        <p className={adminStyles.loading}>Loading newsletter...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className={adminStyles.container}>
        <p className={adminStyles.error}>{error}</p>
      </div>
    );
  }

  return (
    <div className={styles.pageContainer}>
      <Toaster position="top-center" richColors />
      <div className={styles.pageHeader}>
        <div>
          <h1 className={adminStyles.title}>
            {leadMagnet ? `Lead magnet — ${subject}` : <>Newsletter {params.id} — {issueLabel(num, oneOff)}</>}
          </h1>
          <p className={adminStyles.subtitle}>
            {leadMagnet ? (
              <NextLink href={LEAD_MAGNETS_ADMIN_PATH} style={{ color: 'var(--grape)' }}>
                Back to lead magnets
              </NextLink>
            ) : (
              <NextLink href={`/admin/newsletters/${params.id}`} style={{ color: 'var(--grape)' }}>
                Back to newsletters
              </NextLink>
            )}
          </p>
        </div>
      </div>

      {/* Metadata panel */}
      <div className={styles.metadataPanel}>
        <div className={styles.metadataGrid}>
          <label className={styles.fieldLabel}>
            Subject
            <input
              type="text"
              value={subject}
              onChange={(e) => {
                setSubject(e.target.value);
                if (slugFollowsSubject) setSlug(slugFromSubject(e.target.value));
                setDirty(true);
              }}
              className={styles.fieldInput}
            />
          </label>
          {/* The inbox preheader and the library teaser: a lead magnet is never sent or listed */}
          {!leadMagnet && <label className={styles.fieldLabel}>
            Preview text
            <input
              type="text"
              value={preview}
              onChange={(e) => { setPreview(e.target.value); setDirty(true); }}
              className={styles.fieldInput}
            />
          </label>}
          {!leadMagnet && <label className={styles.fieldLabel}>
            Send as
            <select
              value={oneOff ? 'one-off' : 'series'}
              onChange={(e) => handleKindChange(e.target.value === 'one-off')}
              disabled={dirty || changingKind}
              title={dirty
                ? 'Save your changes first'
                : 'A one-off is sent once to everyone or to segments you choose; it is not part of the series. Give it a slug to post it on the web'}
              className={styles.fieldInput}
            >
              <option value="series">Series issue</option>
              <option value="one-off">One-off</option>
            </select>
          </label>}
          {leadMagnet ? (
            <label className={styles.fieldLabel}>
              Address
              <span className={styles.addressField}>
                <span className={styles.addressPrefix}>{ADDRESS_PREFIX}</span>
                <input
                  type="text"
                  value={slug}
                  onChange={(e) => { setSlug(e.target.value); setDirty(true); }}
                  className={styles.fieldInput}
                  placeholder="url-safe-slug"
                />
              </span>
            </label>
          ) : (
            <label className={styles.fieldLabel}>
              Slug
              <input
                type="text"
                value={slug}
                onChange={(e) => { setSlug(e.target.value); setDirty(true); }}
                className={styles.fieldInput}
                placeholder="url-safe-slug"
              />
            </label>
          )}
          <label className={styles.fieldLabel}>
            Description
            <input
              type="text"
              value={description}
              onChange={(e) => { setDescription(e.target.value); setDirty(true); }}
              className={styles.fieldInput}
            />
          </label>
          {leadMagnet && (
            <label className={`${styles.fieldLabel} ${styles.landingPitchField}`}>
              Pitch (landing page and reader&apos;s page)
              <textarea
                value={metadata.landingPitch ?? ''}
                onChange={(e) => { setMetadata({ ...metadata, landingPitch: e.target.value }); setDirty(true); }}
                className={styles.fieldInput}
                rows={3}
              />
            </label>
          )}
          {leadMagnet && (
            <label className={`${styles.fieldLabel} ${styles.landingPitchField}`}>
              Pitch (landing page only, after the first)
              <textarea
                value={metadata.landingOnlyPitch ?? ''}
                onChange={(e) => { setMetadata({ ...metadata, landingOnlyPitch: e.target.value }); setDirty(true); }}
                className={styles.fieldInput}
                rows={3}
              />
            </label>
          )}
          {leadMagnet && (
            <label className={styles.fieldLabel}>
              Button
              <input
                type="text"
                value={metadata.submitButton ?? ''}
                placeholder="See my design"
                onChange={(e) => { setMetadata({ ...metadata, submitButton: e.target.value }); setDirty(true); }}
                className={styles.fieldInput}
              />
            </label>
          )}
          {leadMagnet && (
            // The caption goes under the image it belongs to, across the full row
            <div className={styles.imageGroup}>
              <LeadMagnetImageField
                image={metadata.image}
                onChange={(image) => { setMetadata({ ...metadata, image }); setDirty(true); }}
              />
              <label className={styles.fieldLabel}>
                Image caption
                <input
                  type="text"
                  value={metadata.imageCaption ?? ''}
                  placeholder="e.g. Photo by … on Unsplash"
                  onChange={(e) => { setMetadata({ ...metadata, imageCaption: e.target.value }); setDirty(true); }}
                  className={styles.fieldInput}
                />
              </label>
            </div>
          )}
        </div>
      </div>

      {/* Split layout: editor + postscripts (left) | preview (right) */}
      <div className={fullScreen.active ? `${styles.splitContainer} ${styles.fullScreen}` : styles.splitContainer}>
        <div className={styles.leftColumn}>
          {/* Editor */}
          {editorContent !== null && (
            <EditorPanel
              content={editorContent}
              editorKey={editorKey}
              num={num}
              subject={subject}
              preview={preview}
              slug={slug}
              description={description}
              postscripts={postscripts}
              leadMagnet={leadMagnet}
              metadata={metadata}
              dirty={dirty}
              setDirty={setDirty}
              editorRef={editorRef}
              onEditorUpdate={handleEditorUpdate}
              updatedAt={updatedAt}
              setUpdatedAt={setUpdatedAt}
              createdAt={createdAt}
              onConflict={() => setConflicted(true)}
              onConflictResolved={() => setConflicted(false)}
              conflicted={conflicted}
              movedTo={movedTo}
              onMoved={setMovedTo}
              fullScreen={fullScreen.active}
              onEnterFullScreen={fullScreen.enter}
              onExitFullScreen={fullScreen.exit}
              scrollRef={editorScrollRef}
            />
          )}

          {/* Postscripts */}
          {!fullScreen.active && !leadMagnet && <div className={styles.postscriptsSection}>
            <h3 className={styles.sectionTitle}>Postscripts</h3>
            {postscripts.map((ps, i) => (
              <div key={i} className={styles.postscriptRow}>
                <span className={styles.postscriptLabel}>P.{i > 0 ? 'P.'.repeat(i) : ''}S.</span>
                <input
                  ref={(el) => { postscriptInputs.current[i] = el; }}
                  type="text"
                  value={ps}
                  onChange={(e) => handlePostscriptChange(i, e.target.value)}
                  className={styles.fieldInput}
                  style={{ flex: 1 }}
                />
                <PostscriptLinkButton
                  getInput={() => postscriptInputs.current[i]}
                  onLinked={(href, sel) => handlePostscriptLinked(i, sel, href)}
                />
                <PostscriptImageButton
                  getInput={() => postscriptInputs.current[i]}
                  onLinked={(url, sel) => handlePostscriptLinked(i, sel, url)}
                />
                <button
                  onClick={() => handleRemovePostscript(i)}
                  className={styles.removeButton}
                  title="Remove postscript"
                >
                  <X size={18} aria-hidden="true" />
                </button>
              </div>
            ))}
            <button
              onClick={handleAddPostscript}
              className={styles.addButton}
            >
              + Add postscript
            </button>
          </div>}
        </div>

        {/* Live preview pane */}
        {editorContent !== null && (
          <PreviewPane
            scrollRef={previewScrollRef}
            editorRef={editorRef}
            previewTrigger={previewTrigger}
            slug={slug}
            oneOff={oneOff}
            leadMagnet={leadMagnet}
            postscripts={leadMagnet ? [] : postscripts}
            num={num}
          />
        )}
      </div>

    </div>
  );
}

