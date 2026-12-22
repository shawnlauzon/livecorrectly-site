'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { PluginKey } from '@tiptap/pm/state';
import type { Editor } from '@tiptap/core';
import { useCurrentEditor } from '@tiptap/react';
import { BubbleMenu, bubbleMenuTriggers, useBubbleMenuContext } from '@react-email/editor/ui';
import { ImageLinkUpload } from './image-link-upload';
import { validateLinkHref } from './link-href';
import { applyLinkToRange, applyLinkToSelection, captureLinkTarget, type LinkTarget } from './link-commands';
import { toast } from 'sonner';
import type { IssueLinkOption } from './issue-list';
import { LinkChoiceForm, PageLinkPicker, RelativeLinkRow, usePageLinkGroups } from './link-choice-form';

const linkBubblePluginKey = new PluginKey('relativeLinkBubbleMenu');
const textBubblePluginKey = new PluginKey('textBubbleMenu');
const buttonBubblePluginKey = new PluginKey('buttonLinkBubbleMenu');
const imageBubblePluginKey = new PluginKey('imageLinkBubbleMenu');

/**
 * The form for a link already in the text (its bubble's Edit): the shared
 * link box (LinkChoiceForm), filled from the link mark's `href` and
 * `data-relative`, written back with applyLinkToSelection().
 */
function LinkFormWithRelative({ currentNumber }: { currentNumber: number }) {
  const { editor, isEditing, setIsEditing } = useBubbleMenuContext();
  if (!isEditing || !editor) return null;
  const attrs = editor.getAttributes('link');
  return (
    <LinkChoiceForm<LinkTarget | null>
      layout="bubble"
      initialHref={attrs.href ?? ''}
      initialRelative={attrs['data-relative'] === 'true'}
      allowRelative
      currentNumber={currentNumber}
      onApply={(href, relative) => applyLinkToSelection(editor, href, relative)}
      onRemove={() => editor.chain().extendMarkRange('link').unsetLink().run()}
      onClose={() => setIsEditing(false)}
      // An upload takes seconds: link the words selected when it started
      prepareUpload={() => captureLinkTarget(editor)}
      onUploaded={(url, target) => {
        if (target) linkUploadedImage(editor, target, url);
      }}
    />
  );
}

/**
 * A Button block's or image's link form (their bubble's Edit): the shared
 * link box, without "Relative to chart page" (their links can't be relative).
 * Replaces the library's own form, which takes only plain web addresses.
 */
function NodeLinkForm({ node, currentNumber }: { node: 'button' | 'image'; currentNumber: number }) {
  const { editor, isEditing, setIsEditing } = useBubbleMenuContext();
  if (!isEditing || !editor) return null;
  const write = (href: string | null) => {
    if (node === 'button') editor.chain().focus().updateButton({ href: href ?? '#' }).run();
    else editor.chain().focus().updateAttributes('image', { href }).run();
  };
  return (
    <LinkChoiceForm<null>
      layout="bubble"
      initialHref={editor.getAttributes(node).href ?? ''}
      allowRelative={false}
      currentNumber={currentNumber}
      onApply={(href) => write(href)}
      onRemove={() => write(null)}
      onClose={() => setIsEditing(false)}
      // The node stays selected while its bubble is open
      prepareUpload={() => null}
      onUploaded={(url) => write(url)}
    />
  );
}

/** A Button block's bubble: Edit link / Remove link, then the shared link box. */
export function ButtonLinkBubble({ currentNumber }: { currentNumber: number }) {
  return (
    <BubbleMenu.Root pluginKey={buttonBubblePluginKey} trigger={bubbleMenuTriggers.node('button')} placement="top">
      <BubbleMenu.ButtonToolbar>
        <BubbleMenu.ButtonEditLink />
        <BubbleMenu.ButtonUnlink />
      </BubbleMenu.ButtonToolbar>
      <NodeLinkForm node="button" currentNumber={currentNumber} />
    </BubbleMenu.Root>
  );
}

/** An image's bubble: Edit link / Remove link, then the shared link box. */
export function ImageLinkBubble({ currentNumber }: { currentNumber: number }) {
  return (
    <BubbleMenu.Root pluginKey={imageBubblePluginKey} trigger={bubbleMenuTriggers.node('image')} placement="top">
      <BubbleMenu.ImageToolbar>
        <BubbleMenu.ImageEditLink />
        <BubbleMenu.ImageUnlink />
      </BubbleMenu.ImageToolbar>
      <NodeLinkForm node="image" currentNumber={currentNumber} />
    </BubbleMenu.Root>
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
        <RelativeLinkRow id="text-relative-link-checkbox" checked={isRelative} onChange={setIsRelative} />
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
