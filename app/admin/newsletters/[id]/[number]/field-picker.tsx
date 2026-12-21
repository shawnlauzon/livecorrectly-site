'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { groupFields, rankFields } from '@/lib/newsletter/field-groups';

export interface PickerField {
  key: string;
  label: string;
}

/** How a field was picked: by keyboard (the caller may move the cursor on) or by mouse. */
export type PickedBy = 'keyboard' | 'mouse';

const BORDER = '#E6E1F4';
const MUTED = '#6E688A';
const HIGHLIGHT = '#F3F1FA';

/**
 * A field picker for the newsletter editor: a button showing the current
 * field that opens a search line over the fields in their groups. Typing
 * ranks the fields (best first); ↑/↓ move, Enter or Tab picks, Esc cancels.
 * Its key and mouse events never reach the editor around it.
 */
export function FieldPicker({
  fields,
  value,
  onPick,
  onCancel,
  autoFocus = false,
  placeholder = 'Select property…',
  style,
}: {
  fields: PickerField[];
  value: string;
  onPick: (key: string, by: PickedBy) => void;
  onCancel?: () => void;
  autoFocus?: boolean;
  placeholder?: string;
  style?: React.CSSProperties;
}) {
  const [open, setOpen] = useState(autoFocus);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const groups = useMemo(() => groupFields(fields), [fields]);
  // What ↑/↓ walk through: the ranked matches, or the grouped list when nothing is typed
  const shown = useMemo(
    () => (query.trim() ? rankFields(fields, query) : groups.flatMap(g => g.fields)),
    [fields, groups, query],
  );

  useEffect(() => {
    const input = inputRef.current;
    if (!open || !input) return;
    if (input.isConnected) {
      input.focus();
      return;
    }
    // Opened while detached: a bubble menu renders its content before it
    // attaches itself to the page, and focus() does nothing until then
    const observer = new MutationObserver(() => {
      if (!input.isConnected) return;
      observer.disconnect();
      input.focus();
    });
    observer.observe(document, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [open]);

  const current = fields.find(f => f.key === value);
  const close = () => {
    setOpen(false);
    setQuery('');
    setActive(0);
  };
  const pick = (key: string, by: PickedBy) => {
    close();
    onPick(key, by);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    e.stopPropagation();
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (shown.length) setActive(i => (i + (e.key === 'ArrowDown' ? 1 : -1) + shown.length) % shown.length);
    } else if (e.key === 'Enter' || e.key === 'Tab') {
      const field = shown[active];
      if (field) {
        e.preventDefault();
        pick(field.key, 'keyboard');
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      close();
      onCancel?.();
    }
  };

  const option = (field: PickerField) => {
    const index = shown.indexOf(field);
    return (
      <div
        key={field.key}
        role="option"
        aria-selected={index === active}
        onMouseEnter={() => setActive(index)}
        // mousedown, not click: picks before the search line's blur closes the list
        onMouseDown={(e) => { e.preventDefault(); e.stopPropagation(); pick(field.key, 'mouse'); }}
        style={{ padding: '3px 8px', cursor: 'pointer', borderRadius: 3, background: index === active ? HIGHLIGHT : 'transparent' }}
      >
        {field.label}
      </div>
    );
  };

  return (
    <span
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      style={{ position: 'relative', display: 'inline-block', ...style }}
    >
      {open ? (
        <input
          ref={inputRef}
          type="search"
          value={query}
          placeholder={current?.label ?? placeholder}
          onChange={(e) => { setQuery(e.target.value); setActive(0); }}
          onKeyDown={onKeyDown}
          onBlur={close}
          aria-label="Search fields"
          style={{ fontSize: 13, padding: '5px 26px 5px 7px', border: `1px solid ${BORDER}`, borderRadius: 4, outline: 'none', width: '100%', minWidth: 200, boxSizing: 'border-box' }}
        />
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          onKeyDown={(e) => e.stopPropagation()}
          style={{ fontSize: 13, padding: '5px 26px 5px 7px', border: `1px solid ${BORDER}`, borderRadius: 4, background: '#fff', width: '100%', textAlign: 'left', cursor: 'pointer', color: current || value ? 'inherit' : MUTED }}
        >
          {current?.label ?? (value || placeholder)}
        </button>
      )}
      {/* A drop-down arrow, like the selects beside it; clicks pass through to the control */}
      <ChevronDown
        data-picker-chevron
        size={14}
        aria-hidden="true"
        style={{ position: 'absolute', right: 8, top: 8, color: MUTED, pointerEvents: 'none' }}
      />
      {open && (
        <div
          role="listbox"
          // Pressing the list (its scrollbar, a group heading) keeps focus in the
          // search line, so its blur doesn't close the list mid-scroll
          onMouseDown={(e) => e.preventDefault()}
          style={{ position: 'absolute', top: '100%', left: 0, zIndex: 50, marginTop: 2, minWidth: 240, maxHeight: 280, overflowY: 'auto', background: '#fff', border: `1px solid ${BORDER}`, borderRadius: 4, boxShadow: '0 4px 12px rgba(18, 38, 42, 0.12)', padding: 4, fontSize: 13, textAlign: 'left' }}
        >
          {query.trim()
            ? (shown.length ? shown.map(option) : <div style={{ padding: '3px 8px', color: MUTED }}>No field matches</div>)
            : groups.map(g => (
              <div key={g.label}>
                <div role="presentation" style={{ padding: '6px 8px 2px', fontSize: 11, fontWeight: 600, color: MUTED, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                  {g.label}
                </div>
                {g.fields.map(option)}
              </div>
            ))}
        </div>
      )}
    </span>
  );
}
