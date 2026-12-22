'use client';

import React, { useEffect, useState } from 'react';
import { EmailNode } from '@react-email/editor/core';
import { ReactNodeViewRenderer, NodeViewWrapper, type ReactNodeViewProps } from '@tiptap/react';
import type { SlashCommandItem } from '@react-email/editor/ui';
import { leadMagnetCardImagePath, leadMagnetCardToken } from '@/lib/newsletter/lead-magnet-card';
import { getAdminPassword } from '@/lib/admin-client-auth';
import { CONTENT_BLOCKS_CATEGORY } from './content-block-trigger';

export const LEAD_MAGNET_CARD = 'Lead magnet';

/** A lead magnet the block can show: only one with an address has a page to link to. */
export interface PlaceableLeadMagnet {
  slug: string;
  title: string;
}

let leadMagnetsRequest: Promise<PlaceableLeadMagnet[]> | null = null;

/** The lead magnets with an address, loaded once per editor session. */
export function fetchPlaceableLeadMagnets(): Promise<PlaceableLeadMagnet[]> {
  if (!leadMagnetsRequest) {
    const pwd = getAdminPassword();
    leadMagnetsRequest = fetch('/api/admin/lead-magnets', {
      headers: pwd ? { Authorization: `Bearer ${pwd}` } : {},
    })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((data: { leadMagnets: { slug: string | null; title: string }[] }) =>
        data.leadMagnets
          .filter((lm): lm is PlaceableLeadMagnet => Boolean(lm.slug))
          .map(({ slug, title }) => ({ slug, title })),
      )
      .catch((err) => {
        // Let the next block that opens try again
        leadMagnetsRequest = null;
        throw err;
      });
  }
  return leadMagnetsRequest;
}

const BORDER = '#C9C2B4';
const LABEL = '#45585B';

function LeadMagnetCardView({ node, updateAttributes, selected }: ReactNodeViewProps) {
  const slug: string = node.attrs.slug ?? '';
  const title: string = node.attrs.title ?? '';
  const personal: boolean = node.attrs.personal !== false;
  const [options, setOptions] = useState<PlaceableLeadMagnet[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchPlaceableLeadMagnets().then(
      (list) => { if (!cancelled) setOptions(list); },
      (err: unknown) => { if (!cancelled) setLoadError(err instanceof Error ? err.message : 'Failed to load'); },
    );
    return () => { cancelled = true; };
  }, []);

  // Start with the only lead magnet there is; keep the saved title (the
  // image's alt text) in step with the lead magnet's own
  useEffect(() => {
    if (!options) return;
    if (!slug && options.length === 1) {
      updateAttributes({ slug: options[0].slug, title: options[0].title });
      return;
    }
    const current = options.find((lm) => lm.slug === slug);
    if (current && current.title !== title) updateAttributes({ title: current.title });
  }, [options, slug, title, updateAttributes]);

  const choose = (value: string) => {
    const chosen = options?.find((lm) => lm.slug === value);
    updateAttributes({ slug: chosen?.slug ?? '', title: chosen?.title ?? '' });
  };

  return (
    <NodeViewWrapper data-lead-magnet-card="">
      <div
        contentEditable={false}
        style={{
          border: `1.5px dashed ${selected ? LABEL : BORDER}`,
          borderRadius: 8,
          padding: '6px 12px 12px',
          margin: '12px 0',
          userSelect: 'none',
        }}
      >
        <div style={{ fontSize: '0.75em', fontWeight: 'bold', color: LABEL, padding: '2px 0 6px' }}>
          {LEAD_MAGNET_CARD}{' '}
          {loadError ? (
            <span style={{ fontWeight: 'normal' }}>(couldn’t load lead magnets: {loadError})</span>
          ) : (
            <select
              aria-label="Which lead magnet"
              value={slug}
              onChange={(e) => choose(e.target.value)}
              onMouseDown={(e) => e.stopPropagation()}
              style={{ fontSize: 'inherit', marginLeft: 6, border: `1px solid ${BORDER}`, borderRadius: 4, background: '#fff', color: LABEL }}
            >
              <option value="">{options ? 'Choose a lead magnet' : 'Loading…'}</option>
              {options?.map((lm) => (
                <option key={lm.slug} value={lm.slug}>{lm.title}</option>
              ))}
              {/* A lead magnet since renamed or removed still shows what's saved */}
              {slug && options && !options.some((lm) => lm.slug === slug) && (
                <option value={slug}>{title || slug}</option>
              )}
            </select>
          )}
          <label
            style={{ fontWeight: 'normal', marginLeft: 10 }}
            title={personal
              ? 'Each reader gets their own image and their own link (with their id); the web version shows this one'
              : 'Everyone gets this image and the plain address, so it can be forwarded or shared'}
          >
            <input
              type="checkbox"
              checked={personal}
              onChange={(e) => updateAttributes({ personal: e.target.checked })}
              onMouseDown={(e) => e.stopPropagation()}
              style={{ verticalAlign: 'middle', marginRight: 4 }}
            />
            Reader’s own link
          </label>
        </div>
        {slug && (
          // eslint-disable-next-line @next/next/no-img-element -- the generated link-preview image, as the web version shows it
          <img
            src={leadMagnetCardImagePath(slug)}
            alt={title}
            style={{ display: 'block', width: '100%', height: 'auto', borderRadius: 8, border: `1px solid ${BORDER}` }}
          />
        )}
      </div>
    </NodeViewWrapper>
  );
}

/**
 * A lead magnet placed in an issue: its link-preview image, linked to its
 * page. Saves as a paragraph holding `[[lead-magnet <slug>|<title>]]`, which
 * replaceLeadMagnetCards() swaps for the reader's own image and link in email,
 * and the plain address's on the web. Nothing is saved until one is chosen.
 */
export const LeadMagnetCardNode = EmailNode.create({
  name: 'leadMagnetCard',
  group: 'block',
  atom: true,
  selectable: true,
  draggable: true,

  addAttributes() {
    return {
      slug: {
        default: '',
        parseHTML: (el) => el.getAttribute('data-slug') ?? '',
        renderHTML: (attrs) => ({ 'data-slug': attrs.slug }),
      },
      title: {
        default: '',
        parseHTML: (el) => el.getAttribute('data-title') ?? '',
        renderHTML: (attrs) => ({ 'data-title': attrs.title }),
      },
      /** Each reader's own image and link (`?s=`); off, everyone gets the plain address's, to share */
      personal: {
        default: true,
        parseHTML: (el) => el.getAttribute('data-shared') === null,
        renderHTML: (attrs) => (attrs.personal === false ? { 'data-shared': '' } : {}),
      },
    };
  },

  parseHTML() {
    // Outrank StarterKit's generic div node, which would otherwise claim the element on paste
    return [{ tag: 'div[data-lead-magnet-card]', priority: 1000 }];
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', { ...HTMLAttributes, 'data-lead-magnet-card': '' }];
  },

  renderText({ node }) {
    return node.attrs.slug ? cardToken(node.attrs) : '';
  },

  addNodeView() {
    return ReactNodeViewRenderer(LeadMagnetCardView);
  },

  renderToReactEmail({ node }) {
    if (!node.attrs?.slug) return null;
    return <p>{cardToken(node.attrs)}</p>;
  },
});

/** A block's saved token, from its attributes. */
export function cardToken(attrs: Record<string, unknown>): string {
  return leadMagnetCardToken(String(attrs.slug), String(attrs.title ?? ''), { shared: attrs.personal === false });
}

/** Slash command entry (Content blocks group) for placing a lead magnet. */
export const LEAD_MAGNET_CARD_COMMAND: SlashCommandItem = {
  title: LEAD_MAGNET_CARD,
  description: 'A lead magnet’s preview image, linked to it: each reader sees their own',
  searchTerms: ['lead magnet', 'magnet', 'guide', 'preview', 'card', 'content block', 'block'],
  icon: <span style={{ fontFamily: 'monospace', fontSize: 14, fontWeight: 600 }}>LM</span>,
  category: CONTENT_BLOCKS_CATEGORY,
  command: ({ editor, range }) => {
    editor.chain().focus().deleteRange(range).insertContent({ type: 'leadMagnetCard' }).run();
  },
};
