'use client';

import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { PluginKey } from '@tiptap/pm/state';
import type { Editor } from '@tiptap/core';
import { useCurrentEditor } from '@tiptap/react';
import { BubbleMenu, bubbleMenuTriggers, useBubbleMenuContext } from '@react-email/editor/ui';
import { ImageLinkUpload } from './image-link-upload';
import styles from './editor.module.css';
import { validateLinkHref } from './link-href';
import { applyLinkToRange, applyLinkToSelection, captureLinkTarget, type LinkTarget } from './link-commands';
import { toast } from 'sonner';
import {
  fetchNewsletterIssues,
  getCachedNewsletterIssues,
  pageLinkGroups,
  type EditorIssue,
  type IssueLinkOption,
  type PageLinkGroup,
} from './issue-list';
import { fetchPlaceableLeadMagnets, type PlaceableLeadMagnet } from './lead-magnet-list';

const linkBubblePluginKey = new PluginKey('relativeLinkBubbleMenu');
const textBubblePluginKey = new PluginKey('textBubbleMenu');

/**
 * The pages a link can point at (see pageLinkGroups()); the issues and lead
 * magnets are loaded the first time a link box opens (`active`) and shared
 * with the editor's other pickers.
 */
function usePageLinkGroups(currentNumber: number, active: boolean): PageLinkGroup[] {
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

  return useMemo(() => pageLinkGroups(issues, leadMagnets, currentNumber), [issues, leadMagnets, currentNumber]);
}

/**
 * "Link to a page" row for a link box: choosing a page hands back its address
 * (see pageLinkGroups()), which becomes the reader's own when the issue is sent.
 */
function PageLinkPicker({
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

/**
 * Custom link form that adds a "Relative to chart page" checkbox and the
 * "Link to a page" picker.
 *
 * Replaces `BubbleMenu.LinkForm` — reads `href` and `data-relative` from the
 * active link mark, and writes both back via applyLinkToSelection().
 */
function LinkFormWithRelative({ currentNumber }: { currentNumber: number }) {
  const { editor, isEditing, setIsEditing } = useBubbleMenuContext();

  const [inputValue, setInputValue] = useState('');
  const [isRelative, setIsRelative] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const pageGroups = usePageLinkGroups(currentNumber, isEditing);

  // Sync form state from the active link mark when entering edit mode
  // Uses the derive-during-render pattern to avoid synchronous setState in effects
  const [prevIsEditing, setPrevIsEditing] = useState(false);
  if (isEditing !== prevIsEditing) {
    setPrevIsEditing(isEditing);
    if (isEditing && editor) {
      const attrs = editor.getAttributes('link');
      setInputValue(attrs.href ?? '');
      setIsRelative(attrs['data-relative'] === 'true');
    }
  }

  // Focus the input after a tick so the bubble menu has rendered
  useEffect(() => {
    if (!isEditing) return;
    requestAnimationFrame(() => inputRef.current?.focus());
  }, [isEditing]);

  const applyLink = useCallback(() => {
    if (!editor) return;
    const href = inputValue.trim();

    if (!href) {
      // Remove the link
      editor.chain().extendMarkRange('link').unsetLink().run();
      setIsEditing(false);
      return;
    }

    // For non-relative links, auto-prefix https:// if needed
    let finalHref = href;
    if (!isRelative) {
      if (href === '#' || /^(https?:|mailto:|tel:)/i.test(href)) {
        finalHref = href;
      } else if (/^[a-z0-9]([a-z0-9-]*\.)+[a-z]{2,}/i.test(href)) {
        finalHref = `https://${href}`;
      }
    }

    // Validate: relative must start with /
    if (isRelative && !finalHref.startsWith('/')) {
      finalHref = `/${finalHref}`;
    }

    applyLinkToSelection(editor, finalHref, isRelative);
    setIsEditing(false);
  }, [editor, inputValue, isRelative, setIsEditing]);

  // A link that already has an address shows Remove where Apply would be, so
  // a chosen issue is applied at once rather than left waiting in the input.
  const handleIssuePick = useCallback(
    (option: IssueLinkOption) => {
      if (!editor) return;
      applyLinkToSelection(editor, option.url, Boolean(option.relative));
      setIsEditing(false);
    },
    [editor, setIsEditing],
  );

  // An upload takes seconds: link the words selected when it started
  const captureTarget = useCallback(() => (editor ? captureLinkTarget(editor) : null), [editor]);
  const handleImageUploaded = useCallback(
    (url: string, target: LinkTarget | null) => {
      if (editor && target) linkUploadedImage(editor, target, url);
      setIsEditing(false);
    },
    [editor, setIsEditing],
  );

  const handleSubmit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      applyLink();
    },
    [applyLink],
  );

  const handleUnlink = useCallback(() => {
    if (!editor) return;
    editor.chain().extendMarkRange('link').unsetLink().run();
    setIsEditing(false);
  }, [editor, setIsEditing]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setIsEditing(false);
      }
      // Stop propagation to prevent editor shortcuts from firing
      e.stopPropagation();
    },
    [setIsEditing],
  );

  if (!isEditing) return null;

  const displayHref = editor?.getAttributes('link').href;

  return (
    <form
      ref={formRef}
      data-re-link-bm-form=""
      onSubmit={handleSubmit}
      onKeyDown={handleKeyDown}
    >
      <input
        ref={inputRef}
        data-re-link-bm-input=""
        placeholder={isRelative ? '/path-on-chart-page' : 'Paste a link'}
        value={inputValue}
        onChange={(e) => setInputValue(e.target.value)}
        onFocus={(e) => e.stopPropagation()}
      />
      <div className={styles.relativeLinkRow}>
        <input
          type="checkbox"
          id="relative-link-checkbox"
          className={styles.relativeLinkCheckbox}
          checked={isRelative}
          onChange={(e) => setIsRelative(e.target.checked)}
        />
        <label htmlFor="relative-link-checkbox" className={styles.relativeLinkLabel}>
          Relative to chart page
        </label>
      </div>
      <PageLinkPicker groups={pageGroups} onPick={handleIssuePick} />
      <ImageLinkUpload prepare={captureTarget} onUploaded={handleImageUploaded} />
      {displayHref ? (
        <button type="button" data-re-link-bm-unlink="" onClick={handleUnlink}>
          Remove
        </button>
      ) : (
        <button type="submit" data-re-link-bm-apply="">
          Apply
        </button>
      )}
    </form>
  );
}

/**
 * Custom link bubble menu that extends the default with a "relative link"
 * checkbox and the page picker. Composes the same library primitives as
 * BubbleMenu.LinkDefault but swaps the form.
 *
 * `currentNumber` is the issue being edited (left out of the picker).
 */
export function LinkBubble({ currentNumber }: { currentNumber: number }) {
  return (
    <BubbleMenu.Root
      pluginKey={linkBubblePluginKey}
      trigger={bubbleMenuTriggers.nodeWithoutSelection('link')}
      placement="top"
    >
      <BubbleMenu.LinkToolbar>
        <BubbleMenu.LinkEditLink />
        <BubbleMenu.LinkOpenLink />
        <BubbleMenu.LinkUnlink />
      </BubbleMenu.LinkToolbar>
      <LinkFormWithRelative currentNumber={currentNumber} />
    </BubbleMenu.Root>
  );
}

/**
 * Composed text bubble menu with a "Relative to chart page" checkbox and the
 * "Link to a page" picker in the link selector. Uses refs to avoid stale closures — BubbleMenu.LinkSelector
 * captures callback references internally, so we read the latest `isRelative`
 * and `editor` from refs rather than closure captures.
 */
export function TextBubbleMenu({ currentNumber }: { currentNumber: number }) {
  const { editor } = useCurrentEditor();
  const [isRelative, setIsRelative] = useState(false);
  // Controlled so that choosing an issue can close the link selector
  const [linkOpen, setLinkOpen] = useState(false);
  const pageGroups = usePageLinkGroups(currentNumber, linkOpen);

  // Refs to break stale closures in BubbleMenu.LinkSelector callbacks
  const isRelativeRef = useRef(false);
  const editorRef = useRef(editor);
  useEffect(() => {
    isRelativeRef.current = isRelative;
    editorRef.current = editor;
  });

  const validateUrl = useCallback(
    (value: string): string | null => validateLinkHref(value, isRelativeRef.current),
    [],
  );

  // The library has just set the address; write it again with the relative
  // flag stated either way (see applyLinkToSelection()).
  const handleLinkApply = useCallback((href: string) => {
    const ed = editorRef.current;
    if (!ed) return;
    applyLinkToSelection(ed, href, isRelativeRef.current);
  }, []);

  const handleOpenChange = useCallback((open: boolean) => {
    setLinkOpen(open);
    if (open) {
      // When link selector opens, read current link's data-relative attribute
      const ed = editorRef.current;
      if (ed) {
        const attrs = ed.getAttributes('link');
        setIsRelative(attrs['data-relative'] === 'true');
      } else {
        setIsRelative(false);
      }
    }
  }, []);

  // The selector's address input is the library's own, so a chosen issue is
  // applied to the selection directly and the selector closed.
  const handleIssuePick = useCallback((option: IssueLinkOption) => {
    const ed = editorRef.current;
    if (!ed) return;
    applyLinkToSelection(ed, option.url, Boolean(option.relative));
    ed.commands.focus();
    setIsRelative(false);
    setLinkOpen(false);
  }, []);

  // An upload takes seconds: link the words selected when it started
  const captureTarget = useCallback(() => {
    const ed = editorRef.current;
    return ed ? captureLinkTarget(ed) : null;
  }, []);
  const handleImageUploaded = useCallback((url: string, target: LinkTarget | null) => {
    const ed = editorRef.current;
    if (ed && target) linkUploadedImage(ed, target, url);
    setIsRelative(false);
    setLinkOpen(false);
  }, []);

  return (
    <BubbleMenu.Root
      pluginKey={textBubblePluginKey}
      hideWhenActiveNodes={['button', 'horizontalRule', 'variableNode']}
      hideWhenActiveMarks={['link']}
    >
      <BubbleMenu.NodeSelector />
      <BubbleMenu.LinkSelector
        open={linkOpen}
        validateUrl={validateUrl}
        onLinkApply={handleLinkApply}
        onOpenChange={handleOpenChange}
      >
        <div className={styles.relativeLinkRow}>
          <input
            type="checkbox"
            id="text-relative-link-checkbox"
            className={styles.relativeLinkCheckbox}
            checked={isRelative}
            onChange={(e) => setIsRelative(e.target.checked)}
          />
          <label htmlFor="text-relative-link-checkbox" className={styles.relativeLinkLabel}>
            Relative to chart page
          </label>
        </div>
        <PageLinkPicker groups={pageGroups} onPick={handleIssuePick} />
        <ImageLinkUpload prepare={captureTarget} onUploaded={handleImageUploaded} />
      </BubbleMenu.LinkSelector>
      <BubbleMenu.ItemGroup>
        <BubbleMenu.Bold />
        <BubbleMenu.Italic />
        <BubbleMenu.Underline />
        <BubbleMenu.Strike />
        <BubbleMenu.Code />
        <BubbleMenu.Uppercase />
      </BubbleMenu.ItemGroup>
      <BubbleMenu.ItemGroup>
        <BubbleMenu.AlignLeft />
        <BubbleMenu.AlignCenter />
        <BubbleMenu.AlignRight />
      </BubbleMenu.ItemGroup>
    </BubbleMenu.Root>
  );
}

/**
 * Link an uploaded image to the words selected when the upload started. If
 * the text changed meanwhile the positions can't be trusted, so nothing is
 * linked and Shawn is told.
 */
function linkUploadedImage(editor: Editor, target: LinkTarget, url: string): void {
  if (applyLinkToRange(editor, target, url)) {
    editor.commands.focus();
    return;
  }
  toast('The text changed while the image uploaded, so nothing was linked. Select the words and try again.');
}
