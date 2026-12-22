'use client';

import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { CheckIcon, UnlinkIcon } from '@react-email/editor/ui';
import { ImageLinkUpload } from './image-link-upload';
import { validateLinkHref } from './link-href';
import {
  fetchNewsletterIssues,
  getCachedNewsletterIssues,
  pageLinkGroups,
  type EditorIssue,
  type IssueLinkOption,
  type PageLinkGroup,
} from './issue-list';
import { fetchPlaceableLeadMagnets, type PlaceableLeadMagnet } from './lead-magnet-list';
import styles from './editor.module.css';

/**
 * The pages a link can point at (see pageLinkGroups()); the issues and lead
 * magnets are loaded the first time a link box opens (`active`) and shared
 * with the editor's other pickers. `currentNumber` (the issue being edited,
 * left out) is null outside an issue, e.g. a newsletter note.
 */
export function usePageLinkGroups(currentNumber: number | null, active: boolean): PageLinkGroup[] {
  const [issues, setIssues] = useState<EditorIssue[]>(() => getCachedNewsletterIssues() ?? []);
  const [leadMagnets, setLeadMagnets] = useState<PlaceableLeadMagnet[]>([]);

  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    fetchNewsletterIssues().then((result) => {
      if (!cancelled) setIssues(result);
    });
    fetchPlaceableLeadMagnets().then(
      (result) => { if (!cancelled) setLeadMagnets(result); },
      (err: unknown) => {
        // The picker still offers the pages and issues; the next link box tries again
        console.error('[link picker] lead magnets failed to load:', err);
      },
    );
    return () => { cancelled = true; };
  }, [active]);

  return useMemo(() => pageLinkGroups(issues, leadMagnets, currentNumber ?? 0), [issues, leadMagnets, currentNumber]);
}

/**
 * "Link to a page" row for a link box: choosing a page hands back its address
 * (see pageLinkGroups()), which becomes the reader's own when the issue is sent.
 */
export function PageLinkPicker({
  groups,
  onPick,
}: {
  groups: PageLinkGroup[];
  onPick: (option: IssueLinkOption) => void;
}) {
  const options = groups.flatMap((group) => group.options);
  return (
    <div className={styles.issueLinkRow}>
      {/* Always shows its first option: a choice is applied, not kept. Values
          are indexes: a page's address alone doesn't say whether it's relative. */}
      <select
        className={styles.issueLinkSelect}
        aria-label="Link to a page"
        value=""
        onChange={(e) => {
          const option = options[Number(e.target.value)];
          if (e.target.value && option) onPick(option);
        }}
      >
        <option value="">Link to a page</option>
        {groups.map((group) => (
          <optgroup key={group.label} label={group.label}>
            {group.options.map((option) => (
              <option key={`${group.label}:${option.url}`} value={options.indexOf(option)}>
                {option.label}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
    </div>
  );
}

/** The pages without relative ones (their design), for a link that can't be relative. */
function withoutRelativePages(groups: PageLinkGroup[]): PageLinkGroup[] {
  return groups
    .map((group) => ({ ...group, options: group.options.filter((option) => !option.relative) }))
    .filter((group) => group.options.length > 0);
}

/** The "Relative to chart page" checkbox row. */
export function RelativeLinkRow({
  id,
  checked,
  onChange,
}: {
  id: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <div className={styles.relativeLinkRow}>
      <input
        type="checkbox"
        id={id}
        className={styles.relativeLinkCheckbox}
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
      <label htmlFor={id} className={styles.relativeLinkLabel}>
        Relative to chart page
      </label>
    </div>
  );
}

export interface LinkChoiceFormProps<T> {
  /** The link's address now ('' for a new link): with one, the form offers Remove. */
  initialHref: string;
  initialRelative?: boolean;
  /** Offer "Relative to chart page" (text links; a button's or image's link can't be relative). */
  allowRelative: boolean;
  /** The issue being edited, left out of "Link to a page"; null outside an issue. */
  currentNumber: number | null;
  /** A checked address (validateLinkHref()), a page from the picker or an uploaded image. */
  onApply: (href: string, relative: boolean) => void;
  onRemove: () => void;
  onClose: () => void;
  /** Called when Upload image is clicked: note what to link (an upload takes seconds). */
  prepareUpload: () => T;
  /** The upload finished: link what prepareUpload() noted. */
  onUploaded: (url: string, prepared: T) => void;
  /** 'popup' opens under its (position: relative) parent, as the text link selector does; 'bubble' sits inside a bubble menu. */
  layout: 'popup' | 'bubble';
}

/**
 * The link box: the editor's link pop-up, used wherever a link is added (a
 * link or selected text in the editor, a Button block, an image, a P.S., a
 * newsletter note). An address (a web address or a link variable such as
 * {{local_url}}), "Relative to chart page" where it applies, "Link to a
 * page", "Upload image", then Apply (✓), or Remove for a link that has one.
 */
export function LinkChoiceForm<T>({
  initialHref,
  initialRelative = false,
  allowRelative,
  currentNumber,
  onApply,
  onRemove,
  onClose,
  prepareUpload,
  onUploaded,
  layout,
}: LinkChoiceFormProps<T>) {
  const shownHref = initialHref === '#' ? '' : initialHref;
  const [value, setValue] = useState(shownHref);
  const [relative, setRelative] = useState(allowRelative && initialRelative);
  const [invalid, setInvalid] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const groups = usePageLinkGroups(currentNumber, true);
  const relativeId = useId();

  // Focus after a tick so a bubble menu has rendered
  useEffect(() => {
    const id = requestAnimationFrame(() => inputRef.current?.focus());
    return () => cancelAnimationFrame(id);
  }, []);

  // A click outside closes the box without changing the link
  useEffect(() => {
    const onMouseDown = (event: MouseEvent) => {
      if (formRef.current && !formRef.current.contains(event.target as Node)) onClose();
    };
    document.addEventListener('mousedown', onMouseDown);
    return () => document.removeEventListener('mousedown', onMouseDown);
  }, [onClose]);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!value.trim()) {
      if (shownHref) onRemove();
      onClose();
      return;
    }
    const href = validateLinkHref(value, relative);
    if (!href) {
      setInvalid(true);
      return;
    }
    onApply(href, relative);
    onClose();
  };

  const formAttrs = layout === 'popup' ? { 'data-re-link-selector-form': '' } : { 'data-re-link-bm-form': '' };
  const inputAttrs = layout === 'popup' ? { 'data-re-link-selector-input': '' } : { 'data-re-link-bm-input': '' };

  return (
    <form
      ref={formRef}
      {...formAttrs}
      className={styles.linkChoiceForm}
      onSubmit={submit}
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          onClose();
        }
        // Keep editor shortcuts from firing while typing an address
        e.stopPropagation();
      }}
    >
      <input
        ref={inputRef}
        {...inputAttrs}
        type="text"
        aria-label="Link address"
        placeholder={relative ? '/path-on-chart-page' : 'Paste a link'}
        value={value}
        onFocus={(e) => e.stopPropagation()}
        onChange={(e) => {
          setValue(e.target.value);
          setInvalid(false);
        }}
      />
      {shownHref ? (
        <button
          type="button"
          aria-label="Remove link"
          title="Remove link"
          {...(layout === 'popup' ? { 'data-re-link-selector-unlink': '' } : { 'data-re-link-bm-unlink': '' })}
          onClick={() => {
            onRemove();
            onClose();
          }}
        >
          <UnlinkIcon />
        </button>
      ) : (
        <button
          type="submit"
          aria-label="Apply link"
          title="Apply link"
          {...(layout === 'popup' ? { 'data-re-link-selector-apply': '' } : { 'data-re-link-bm-apply': '' })}
        >
          <CheckIcon />
        </button>
      )}
      {invalid && (
        <p className={styles.linkChoiceError}>
          Enter a web address, or {'{{local_url}}'}, {'{{year_ahead_url}}'}, {'{{library_url}}'} or {'{{share_url}}'}.
        </p>
      )}
      {allowRelative && <RelativeLinkRow id={relativeId} checked={relative} onChange={setRelative} />}
      <PageLinkPicker
        groups={allowRelative ? groups : withoutRelativePages(groups)}
        onPick={(option) => {
          onApply(option.url, Boolean(option.relative));
          onClose();
        }}
      />
      <ImageLinkUpload
        prepare={prepareUpload}
        onUploaded={(url, prepared) => {
          onUploaded(url, prepared);
          onClose();
        }}
      />
    </form>
  );
}
