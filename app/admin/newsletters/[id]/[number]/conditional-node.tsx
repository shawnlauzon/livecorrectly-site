'use client';

import React from 'react';
import { X } from 'lucide-react';
import { Extension, mergeAttributes } from '@tiptap/core';
import { EmailNode } from '@react-email/editor/core';
import {
  ReactNodeViewRenderer,
  NodeViewWrapper,
  NodeViewContent,
} from '@tiptap/react';
import type { ReactNodeViewProps } from '@tiptap/react';
import type { SlashCommandItem } from '@react-email/editor/ui';
import { TextSelection } from '@tiptap/pm/state';
import {
  EMAIL_FIELDS,
  SHADOW_NAMES,
  QUALITY_NAMES,
  FUNCTION_NAMES,
  STRENGTH_NAMES,
  THROAT_CONNECTION_NAMES,
  MOTOR_NAMES,
  STRENGTH_THEME_NAMES,
  THROAT_VOICE_NAMES,
} from '@/lib/newsletter/email-fields';
import {
  NEWSLETTER_ENGAGEMENT_PROPERTIES,
  NEWSLETTER_FIELDS,
  MODE_VALUES,
  parseCondition,
  composeCondition,
  composeNewsletterCondition,
  composeModeCondition,
  LIST_FIELDS,
  DURATION_OPERATORS,
  DURATION_UNITS,
  isDurationField,
  parseDuration,
} from '@/lib/newsletter/condition-syntax';
import type { NewsletterEngagementProperty } from '@/lib/newsletter/condition-syntax';
import { fetchNewsletterIssues, getCachedNewsletterIssues, type EditorIssue } from './issue-list';

// ---------------------------------------------------------------------------
// Chart condition fields — shared EMAIL_FIELDS + conditional-only `shadows` / `qualities`
// ---------------------------------------------------------------------------

const OPERATORS = ['==', '!='] as const;

interface ConditionField {
  key: string;
  label: string;
  values?: string[];
  /** Operators offered for this field (default: OPERATORS). */
  operators?: readonly string[];
}

/** The dropdown values for each list field (see LIST_FIELDS). */
const LIST_FIELD_VALUES: Record<string, string[]> = {
  definition: FUNCTION_NAMES,
  strength: STRENGTH_NAMES,
  throat_connection: THROAT_CONNECTION_NAMES,
  motor_to_throat: MOTOR_NAMES,
  strength_theme: STRENGTH_THEME_NAMES,
  throat_voice: THROAT_VOICE_NAMES,
};

/**
 * Chart fields available for conditions. Combines the shared EMAIL_FIELDS list
 * (same names used by the Variable node and buildLiquidContext) with
 * `shadows` (every shadow name on the chart) and `qualities` (the conscious
 * and unconscious quality names), both tested with `contains` and
 * conditional-only, as are the list fields built from LIST_FIELDS: Definition
 * (whether a function is defined, undefined or open), Strength, Communication &
 * Action connected to, Motor connected to Throat, Strength themes and Throat voice. `mode` is not a chart field — it lives under Newsletter.
 *
 * `career_type` = BG5 career design, `type` = traditional HD type.
 * "(any)" entries expand to an `or` of their subtypes (see ANY_VALUES).
 */
const CONDITION_FIELDS: ConditionField[] = [
  ...EMAIL_FIELDS.filter(f => f.key !== 'throat_voices').map(f => (isDurationField(f.key)
    // Compared with < or > against an amount and unit (see DurationInput)
    ? { key: f.key, label: f.label, operators: DURATION_OPERATORS }
    : { key: f.key, label: f.label, values: f.values })),
  { key: 'shadows', label: 'Shadows', values: SHADOW_NAMES, operators: ['contains', 'not contains'] },
  { key: 'qualities', label: 'Qualities', values: QUALITY_NAMES, operators: ['contains', 'not contains'] },
  ...Object.entries(LIST_FIELDS).map(([key, def]) => ({
    key,
    label: def.label,
    values: LIST_FIELD_VALUES[key],
    operators: Object.keys(def.operators),
  })),
];

const FIELD_BY_KEY = new Map(CONDITION_FIELDS.map(f => [f.key, f]));

const BRANCH_COLORS: Record<string, { bg: string; text: string; border: string }> = {
  if: { bg: '#E8F5E9', text: '#2E7D32', border: '#A5D6A7' },
  elsif: { bg: '#FFF3E0', text: '#E65100', border: '#FFCC80' },
  else: { bg: '#F3E5F5', text: '#7B1FA2', border: '#CE93D8' },
};

const selectStyle = (borderColor: string): React.CSSProperties => ({
  fontSize: 12,
  padding: '2px 4px',
  border: `1px solid ${borderColor}`,
  borderRadius: 3,
  background: '#fff',
  outline: 'none',
});

// ---------------------------------------------------------------------------
// ConditionalBranchView — React NodeView for a single branch
// ---------------------------------------------------------------------------

/** Starting value when a duration field is picked. */
const DEFAULT_DURATION = '6 months';

/** An amount and a unit (days, months or years), as one value: "6 months". */
function DurationInput({
  value,
  colors,
  onChange,
}: {
  value: string;
  colors: { border: string };
  onChange: (value: string) => void;
}) {
  const { amount, unit } = parseDuration(value) ?? parseDuration(DEFAULT_DURATION)!;
  return (
    <>
      <input
        type="number"
        min={0}
        step={1}
        value={amount}
        onChange={(e) => {
          const next = Math.max(0, Math.floor(Number(e.target.value) || 0));
          onChange(`${next} ${unit}`);
        }}
        onMouseDown={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.stopPropagation()}
        style={{ ...selectStyle(colors.border), width: 56 }}
      />
      <select
        value={unit}
        onChange={(e) => onChange(`${amount} ${e.target.value}`)}
        onMouseDown={(e) => e.stopPropagation()}
        style={selectStyle(colors.border)}
      >
        {DURATION_UNITS.map((u) => (
          <option key={u} value={u}>{u}</option>
        ))}
      </select>
    </>
  );
}

/** Chart field condition selectors (existing behavior). */
export function ChartConditionSelectors({
  field,
  op,
  value,
  colors,
  onUpdate,
}: {
  field: string;
  op: string;
  value: string;
  colors: { border: string };
  onUpdate: (f: string, o: string, v: string) => void;
}) {
  const fieldDef = FIELD_BY_KEY.get(field);
  const operators = fieldDef?.operators ?? OPERATORS;

  return (
    <>
      <select
        value={field}
        onChange={(e) => {
          const newField = e.target.value;
          const newFieldDef = FIELD_BY_KEY.get(newField);
          const newValue = isDurationField(newField) ? DEFAULT_DURATION : newFieldDef?.values?.[0] ?? '';
          const newOperators = newFieldDef?.operators ?? OPERATORS;
          const newOp = newOperators.includes(op) ? op : newOperators[0];
          onUpdate(newField, newOp, newValue);
        }}
        onMouseDown={(e) => e.stopPropagation()}
        style={selectStyle(colors.border)}
      >
        {CONDITION_FIELDS.map((f) => (
          <option key={f.key} value={f.key}>{f.label}</option>
        ))}
      </select>

      <select
        value={op}
        onChange={(e) => onUpdate(field, e.target.value, value)}
        onMouseDown={(e) => e.stopPropagation()}
        style={{ ...selectStyle(colors.border), ...(fieldDef?.operators ? {} : { width: 44 }) }}
      >
        {operators.map((o) => (
          <option key={o} value={o}>{o}</option>
        ))}
      </select>

      {isDurationField(field) ? (
        <DurationInput value={value} colors={colors} onChange={(v) => onUpdate(field, op, v)} />
      ) : fieldDef?.values ? (
        <select
          value={fieldDef.values.includes(value) ? value : ''}
          onChange={(e) => onUpdate(field, op, e.target.value)}
          onMouseDown={(e) => e.stopPropagation()}
          style={selectStyle(colors.border)}
        >
          {!fieldDef.values.includes(value) && value && (
            <option value="">{value}</option>
          )}
          {fieldDef.values.map((v) => (
            <option key={v} value={v}>{v}</option>
          ))}
        </select>
      ) : (
        <input
          type="text"
          value={value}
          onChange={(e) => onUpdate(field, op, e.target.value)}
          onMouseDown={(e) => e.stopPropagation()}
          onKeyDown={(e) => e.stopPropagation()}
          placeholder="Value…"
          style={{ ...selectStyle(colors.border), minWidth: 100 }}
        />
      )}
    </>
  );
}

/** Newsletter engagement condition selectors (lazy-loaded issue list). */
function EngagementConditionSelectors({
  issueNumber,
  property,
  negated,
  colors,
  onUpdate,
}: {
  issueNumber: number;
  property: string;
  negated: boolean;
  colors: { border: string };
  onUpdate: (num: number, prop: string, neg: boolean) => void;
}) {
  const [issues, setIssues] = React.useState<EditorIssue[]>(
    () => getCachedNewsletterIssues() ?? [],
  );
  const [loading, setLoading] = React.useState(() => !getCachedNewsletterIssues());

  React.useEffect(() => {
    if (getCachedNewsletterIssues()) return;
    let cancelled = false;
    fetchNewsletterIssues().then((result) => {
      if (!cancelled) {
        setIssues(result);
        setLoading(false);
      }
    });
    return () => { cancelled = true; };
  }, []);

  /** Truncate a subject line for the dropdown. */
  const truncate = (text: string, max: number) =>
    text.length > max ? text.slice(0, max) + '…' : text;

  return (
    <>
      {/* Issue picker */}
      <select
        value={issueNumber || ''}
        onChange={(e) => onUpdate(parseInt(e.target.value, 10), property, negated)}
        onMouseDown={(e) => e.stopPropagation()}
        style={{ ...selectStyle(colors.border), maxWidth: 200 }}
      >
        {loading && issues.length === 0 && (
          <option value="">Loading…</option>
        )}
        {!issueNumber && !loading && (
          <option value="">Select issue…</option>
        )}
        {issues.map((iss) => (
          <option key={iss.number} value={iss.number}>
            #{iss.number} {iss.subject ? `— ${truncate(iss.subject, 30)}` : ''}
          </option>
        ))}
      </select>

      {/* IS / IS NOT */}
      <select
        value={negated ? 'is_not' : 'is'}
        onChange={(e) => onUpdate(issueNumber, property, e.target.value === 'is_not')}
        onMouseDown={(e) => e.stopPropagation()}
        style={{ ...selectStyle(colors.border), fontWeight: 600 }}
      >
        <option value="is">IS</option>
        <option value="is_not">IS NOT</option>
      </select>

      {/* Property picker (delivered / opened / clicked) */}
      <select
        value={property}
        onChange={(e) => onUpdate(issueNumber, e.target.value, negated)}
        onMouseDown={(e) => e.stopPropagation()}
        style={selectStyle(colors.border)}
      >
        {NEWSLETTER_ENGAGEMENT_PROPERTIES.map((p) => (
          <option key={p} value={p}>{p}</option>
        ))}
      </select>
    </>
  );
}

/** Rendering-mode condition selectors: == / != + web / email. */
function ModeConditionSelectors({
  op,
  value,
  colors,
  onUpdate,
}: {
  op: string;
  value: string;
  colors: { border: string };
  onUpdate: (op: string, value: string) => void;
}) {
  return (
    <>
      <select
        value={op}
        onChange={(e) => onUpdate(e.target.value, value)}
        onMouseDown={(e) => e.stopPropagation()}
        style={{ ...selectStyle(colors.border), width: 44 }}
      >
        {OPERATORS.map((o) => (
          <option key={o} value={o}>{o}</option>
        ))}
      </select>

      <select
        value={value}
        onChange={(e) => onUpdate(op, e.target.value)}
        onMouseDown={(e) => e.stopPropagation()}
        style={selectStyle(colors.border)}
      >
        {MODE_VALUES.map((v) => (
          <option key={v} value={v}>{v}</option>
        ))}
      </select>
    </>
  );
}

function ConditionalBranchView({ node, updateAttributes, deleteNode }: ReactNodeViewProps) {
  const branchType: string = node.attrs.branchType ?? 'if';
  const condition: string = node.attrs.condition ?? '';
  const colors = BRANCH_COLORS[branchType] ?? BRANCH_COLORS.if;
  const showCondition = branchType !== 'else';
  const canDelete = branchType !== 'if';

  const parsed = showCondition ? parseCondition(condition) : null;
  const conditionType = parsed?.type === 'newsletter' || parsed?.type === 'mode' ? 'newsletter' : 'chart';
  const newsletterField = parsed?.type === 'mode' ? 'mode' : 'issue';

  // Chart condition state
  const chartField = parsed?.type === 'chart' ? parsed.field : CONDITION_FIELDS[0].key;
  const chartOp = parsed?.type === 'chart' ? parsed.op : '==';
  const chartValue = parsed?.type === 'chart' ? parsed.value : '';

  // Newsletter engagement condition state
  const nlNumber = parsed?.type === 'newsletter' ? parsed.number : 0;
  const nlProperty = parsed?.type === 'newsletter' ? parsed.property : NEWSLETTER_ENGAGEMENT_PROPERTIES[0];
  const nlNegated = parsed?.type === 'newsletter' ? parsed.negated : false;

  // Mode condition state
  const modeOp = parsed?.type === 'mode' ? parsed.op : '==';
  const modeValue = parsed?.type === 'mode' ? parsed.value : MODE_VALUES[0];

  return (
    <NodeViewWrapper data-branch-type={branchType}>
      {/* Branch header bar */}
      <div
        contentEditable={false}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          padding: '6px 10px',
          background: colors.bg,
          borderBottom: `1px solid ${colors.border}`,
          userSelect: 'none',
        }}
      >
        <span
          style={{
            fontSize: 11,
            fontWeight: 700,
            textTransform: 'uppercase',
            letterSpacing: '0.05em',
            color: colors.text,
            flexShrink: 0,
            minWidth: 44,
          }}
        >
          {branchType === 'elsif' ? 'ELSE IF' : branchType.toUpperCase()}
        </span>

        {showCondition && (
          <>
            {/* Condition type selector */}
            <select
              value={conditionType}
              onChange={(e) => {
                if (e.target.value === 'newsletter') {
                  // Switch to newsletter — trigger lazy load and set default condition
                  void fetchNewsletterIssues();
                  updateAttributes({ condition: composeNewsletterCondition(0, NEWSLETTER_ENGAGEMENT_PROPERTIES[0], false) });
                } else {
                  // Switch to chart field — same default as a new If block
                  updateAttributes({ condition: DEFAULT_CONDITION });
                }
              }}
              onMouseDown={(e) => e.stopPropagation()}
              style={{ ...selectStyle(colors.border), fontWeight: 600 }}
            >
              <option value="chart">Chart</option>
              <option value="newsletter">Newsletter</option>
            </select>

            {conditionType === 'chart' ? (
              <ChartConditionSelectors
                field={chartField}
                op={chartOp}
                value={chartValue}
                colors={colors}
                onUpdate={(f, o, v) => updateAttributes({ condition: composeCondition(f, o, v) })}
              />
            ) : (
              <>
                {/* Newsletter field: issue engagement or rendering mode */}
                <select
                  value={newsletterField}
                  onChange={(e) => {
                    updateAttributes({
                      condition: e.target.value === 'mode'
                        ? composeModeCondition('==', MODE_VALUES[0])
                        : composeNewsletterCondition(0, NEWSLETTER_ENGAGEMENT_PROPERTIES[0], false),
                    });
                  }}
                  onMouseDown={(e) => e.stopPropagation()}
                  style={selectStyle(colors.border)}
                >
                  {NEWSLETTER_FIELDS.map((f) => (
                    <option key={f.key} value={f.key}>{f.label}</option>
                  ))}
                </select>

                {newsletterField === 'mode' ? (
                  <ModeConditionSelectors
                    op={modeOp}
                    value={modeValue}
                    colors={colors}
                    onUpdate={(o, v) => updateAttributes({ condition: composeModeCondition(o, v) })}
                  />
                ) : (
                  <EngagementConditionSelectors
                    issueNumber={nlNumber}
                    property={nlProperty}
                    negated={nlNegated}
                    colors={colors}
                    onUpdate={(num, p, neg) => updateAttributes({ condition: composeNewsletterCondition(num, p, neg) })}
                  />
                )}
              </>
            )}
          </>
        )}

        {canDelete && (
          <button
            type="button"
            onClick={deleteNode}
            onMouseDown={(e) => e.stopPropagation()}
            title={`Remove ${branchType} branch`}
            style={{
              marginLeft: 'auto',
              fontSize: 16,
              lineHeight: 1,
              background: 'none',
              border: 'none',
              color: colors.text,
              cursor: 'pointer',
              padding: '0 2px',
              opacity: 0.6,
              flexShrink: 0,
            }}
          >
            <X size={14} aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Editable content area */}
      <NodeViewContent
        style={{
          padding: '8px 12px',
          minHeight: 40,
        }}
      />
    </NodeViewWrapper>
  );
}

// ---------------------------------------------------------------------------
// ConditionalBlockView — React NodeView wrapping all branches
// ---------------------------------------------------------------------------

function ConditionalBlockView({ node, editor, deleteNode, getPos }: ReactNodeViewProps) {
  // Check if an 'else' branch already exists
  const hasElse = (() => {
    let found = false;
    node.content.forEach((child) => {
      if (child.attrs.branchType === 'else') found = true;
    });
    return found;
  })();

  const addBranch = (type: 'elsif' | 'else') => {
    const pos = getPos();
    if (pos === undefined) return;

    // Collect branch info for insertion position + condition derivation
    const branches: Array<{ branchType: string; condition: string; offset: number }> = [];
    let offset = 1; // +1 for the block's opening token
    node.content.forEach((child) => {
      branches.push({
        branchType: child.attrs.branchType as string,
        condition: (child.attrs.condition as string) ?? '',
        offset,
      });
      offset += child.nodeSize;
    });

    // Find the insertion position. Elsif goes before the else (if present),
    // else goes at the end.
    let insertPos = pos + node.nodeSize - 1; // default: end of block
    if (type === 'elsif' && hasElse) {
      for (const b of branches) {
        if (b.branchType === 'else') {
          insertPos = pos + b.offset;
          break;
        }
      }
    }

    // Derive elsif condition: same field/op as the branch above, next value in the list
    let condition = '';
    if (type === 'elsif') {
      let prevIdx = branches.length - 1;
      if (hasElse) {
        const elseIdx = branches.findIndex(b => b.branchType === 'else');
        if (elseIdx > 0) prevIdx = elseIdx - 1;
      }

      const parsed = parseCondition(branches[prevIdx].condition);
      if (parsed?.type === 'newsletter') {
        // Same newsletter, cycle to the next engagement property
        const props = NEWSLETTER_ENGAGEMENT_PROPERTIES;
        const currentIdx = props.indexOf(parsed.property as NewsletterEngagementProperty);
        const nextIdx = currentIdx === -1 ? 0 : (currentIdx + 1) % props.length;
        condition = composeNewsletterCondition(parsed.number, props[nextIdx], parsed.negated);
      } else if (parsed?.type === 'mode') {
        // Same operator, cycle to the next mode
        const currentIdx = MODE_VALUES.indexOf(parsed.value as typeof MODE_VALUES[number]);
        const nextIdx = currentIdx === -1 ? 0 : (currentIdx + 1) % MODE_VALUES.length;
        condition = composeModeCondition(parsed.op, MODE_VALUES[nextIdx]);
      } else if (parsed?.type === 'chart') {
        const fieldDef = FIELD_BY_KEY.get(parsed.field);
        if (fieldDef?.values && fieldDef.values.length > 0) {
          const currentIdx = fieldDef.values.indexOf(parsed.value);
          const nextIdx = currentIdx === -1 ? 0 : (currentIdx + 1) % fieldDef.values.length;
          condition = composeCondition(parsed.field, parsed.op, fieldDef.values[nextIdx]);
        } else {
          condition = composeCondition(parsed.field, parsed.op, parsed.value);
        }
      } else {
        condition = composeCondition('career_type', '==', 'Builder (any)');
      }
    }

    const branchNode = editor.schema.nodes.conditionalBranch.create(
      { branchType: type, condition },
      editor.schema.nodes.paragraph.create(),
    );
    editor.chain().focus().insertContentAt(insertPos, branchNode.toJSON()).run();
  };

  return (
    <NodeViewWrapper data-type="conditional-block">
      <div
        style={{
          position: 'relative',
          border: '2px dashed var(--line, #E6E1F4)',
          borderRadius: 8,
          margin: '12px 0',
          overflow: 'hidden',
          background: '#FAFAFA',
        }}
      >
        {/* Delete block button — top-right corner */}
        <button
          type="button"
          contentEditable={false}
          onClick={deleteNode}
          onMouseDown={(e) => e.stopPropagation()}
          title="Delete conditional block"
          style={{
            position: 'absolute',
            top: 4,
            right: 4,
            zIndex: 1,
            fontSize: 16,
            lineHeight: 1,
            width: 22,
            height: 22,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: '#F5F5F5',
            border: '1px solid var(--line, #E6E1F4)',
            borderRadius: 4,
            color: '#999',
            cursor: 'pointer',
            userSelect: 'none',
          }}
        >
          <X size={14} aria-hidden="true" />
        </button>

        <NodeViewContent />

        {/* Footer bar: add branch buttons */}
        <div
          contentEditable={false}
          style={{
            display: 'flex',
            gap: 8,
            padding: '6px 10px',
            borderTop: '1px dashed var(--line, #E6E1F4)',
            background: '#F5F5F5',
            userSelect: 'none',
          }}
        >
          <button
            type="button"
            onClick={() => addBranch('elsif')}
            onMouseDown={(e) => e.stopPropagation()}
            style={{
              fontSize: 12,
              fontWeight: 600,
              color: BRANCH_COLORS.elsif.text,
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              padding: '2px 6px',
            }}
          >
            + else if
          </button>
          {!hasElse && (
            <button
              type="button"
              onClick={() => addBranch('else')}
              onMouseDown={(e) => e.stopPropagation()}
              style={{
                fontSize: 12,
                fontWeight: 600,
                color: BRANCH_COLORS.else.text,
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                padding: '2px 6px',
              }}
            >
              + else
            </button>
          )}
        </div>
      </div>
    </NodeViewWrapper>
  );
}

// ---------------------------------------------------------------------------
// Liquid tags — shared by email rendering and copy-as-Liquid (liquid-copy.ts)
// ---------------------------------------------------------------------------

/** Liquid opening tag for a branch, e.g. `{% if career_type == 'Builder' %}`. */
export function branchOpenTag(branchType: string, condition: string): string {
  if (branchType === 'if') return `{% if ${condition} %}`;
  if (branchType === 'elsif') return `{% elsif ${condition} %}`;
  return '{% else %}';
}

export const ENDIF_TAG = '{% endif %}';

// ---------------------------------------------------------------------------
// ConditionalBranchNode — TipTap extension
// ---------------------------------------------------------------------------

export const ConditionalBranchNode = EmailNode.create({
  name: 'conditionalBranch',
  group: 'conditionalBranch',
  content: 'block+',
  isolating: true,

  addAttributes() {
    // Each attribute reads back the data-* attribute it renders to, so
    // branches survive copy/paste (clipboard HTML is re-parsed through parseHTML).
    return {
      branchType: {
        default: 'if',
        parseHTML: (el) => el.getAttribute('data-branch-type') ?? 'if',
        renderHTML: (attrs) => ({ 'data-branch-type': attrs.branchType }),
      },
      condition: {
        default: '',
        parseHTML: (el) => el.getAttribute('data-condition') ?? '',
        renderHTML: (attrs) => ({ 'data-condition': attrs.condition }),
      },
    };
  },

  parseHTML() {
    // Above the default 50 so StarterKit's generic `div:not([data-type])`
    // node doesn't claim branches when pasted HTML is parsed.
    return [{ tag: 'div[data-branch-type]', priority: 100 }];
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', HTMLAttributes, 0];
  },

  addNodeView() {
    return ReactNodeViewRenderer(ConditionalBranchView);
  },

  renderToReactEmail({ node, children }) {
    const openTag = branchOpenTag(node.attrs?.branchType ?? 'if', node.attrs?.condition ?? '');

    return (
      <>
        <span dangerouslySetInnerHTML={{ __html: openTag }} />
        {children}
      </>
    );
  },
});

// ---------------------------------------------------------------------------
// ConditionalBlockNode — TipTap extension
// ---------------------------------------------------------------------------

export const ConditionalBlockNode = EmailNode.create({
  name: 'conditionalBlock',
  group: 'block',
  content: 'conditionalBranch+',

  parseHTML() {
    return [{ tag: 'div[data-type="conditional-block"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      'div',
      mergeAttributes(HTMLAttributes, {
        'data-type': 'conditional-block',
      }),
      0,
    ];
  },

  addNodeView() {
    return ReactNodeViewRenderer(ConditionalBlockView);
  },

  renderToReactEmail({ children }) {
    return (
      <>
        {children}
        <span dangerouslySetInnerHTML={{ __html: ENDIF_TAG }} />
      </>
    );
  },
});

// ---------------------------------------------------------------------------
// ConditionalKeymap — standalone Extension for keyboard shortcuts
// ---------------------------------------------------------------------------
// EmailNode.create does not wire addKeyboardShortcuts into TipTap's keymap
// plugin system (schema methods like addNodeView work, plugin methods don't).
// A plain Extension.create registers properly.

export const ConditionalKeymap = Extension.create({
  name: 'conditionalKeymap',

  addKeyboardShortcuts() {
    return {
      Backspace: ({ editor }) => {
        const { state } = editor.view;
        const { $head, empty } = state.selection;

        if (!empty) return false;

        // Must be inside a conditionalBranch
        const branchDepth = (() => {
          for (let d = $head.depth; d > 0; d--) {
            if ($head.node(d).type.name === 'conditionalBranch') return d;
          }
          return null;
        })();
        if (branchDepth === null) return false;

        const branch = $head.node(branchDepth);

        // --- Delete empty non-if branch ---
        if (branch.attrs.branchType !== 'if' && branch.textContent === '') {
          const branchStart = $head.before(branchDepth);
          const branchEnd = $head.after(branchDepth);
          const tr = state.tr.delete(branchStart, branchEnd);
          const $newPos = tr.doc.resolve(branchStart);
          if ($newPos.nodeBefore) {
            tr.setSelection(TextSelection.near(tr.doc.resolve(branchStart - 1), -1));
          }
          editor.view.dispatch(tr);
          return true;
        }

        // --- Replace entire block if all branches are empty ---
        const blockDepth = (() => {
          for (let d = $head.depth; d > 0; d--) {
            if ($head.node(d).type.name === 'conditionalBlock') return d;
          }
          return null;
        })();
        if (blockDepth !== null) {
          const block = $head.node(blockDepth);
          if (block.textContent === '') {
            const blockStart = $head.before(blockDepth);
            const blockEnd = $head.after(blockDepth);
            const paragraph = state.schema.nodes.paragraph.create();
            const tr = state.tr.replaceWith(blockStart, blockEnd, paragraph);
            tr.setSelection(TextSelection.near(tr.doc.resolve(blockStart + 1)));
            editor.view.dispatch(tr);
            return true;
          }
        }

        // --- Join with previous paragraph inside the branch ---
        if ($head.parentOffset !== 0) return false;

        const paragraphDepth = $head.depth;
        if (paragraphDepth <= branchDepth) return false;

        // ReactNodeViewRenderer wraps content in extra div nodes, so
        // paragraphs may not be direct siblings. Find the outermost depth
        // (between branch and paragraph) where there IS a preceding sibling.
        let outerJoinDepth: number | null = null;
        for (let d = paragraphDepth; d > branchDepth; d--) {
          if ($head.index(d - 1) > 0) {
            outerJoinDepth = d;
            break;
          }
        }
        if (outerJoinDepth === null) return false;

        // Join at each nesting level from the outer wrapper down to the
        // paragraph. Each join merges two sibling nodes, making the next
        // level's nodes siblings so the following join can proceed.
        // After each join the document changes, so re-resolve the cursor
        // position to find the correct next join point.
        const tr = state.tr;
        for (let d = outerJoinDepth; d <= paragraphDepth; d++) {
          const mappedPos = tr.mapping.map($head.before(d));
          const $mapped = tr.doc.resolve(mappedPos);
          // Verify nodes on both sides are the same type before joining
          if ($mapped.nodeBefore && $mapped.nodeAfter
              && $mapped.nodeBefore.type === $mapped.nodeAfter.type) {
            tr.join(mappedPos);
          }
        }
        if (tr.docChanged) {
          editor.view.dispatch(tr);
          return true;
        }

        return false;
      },

      Delete: ({ editor }) => {
        const { state } = editor.view;
        const { $head, empty } = state.selection;

        if (!empty) return false;

        const branchDepth = (() => {
          for (let d = $head.depth; d > 0; d--) {
            if ($head.node(d).type.name === 'conditionalBranch') return d;
          }
          return null;
        })();
        if (branchDepth === null) return false;

        // Cursor must be at end of its textblock
        if ($head.parentOffset !== $head.parent.content.size) return false;

        // Work from the paragraph depth, not branchDepth + 1
        // (ReactNodeViewRenderer wraps content in extra div nodes)
        const paragraphDepth = $head.depth;
        if (paragraphDepth <= branchDepth) return false;

        // Find the outermost depth with a following sibling
        let outerJoinDepth: number | null = null;
        for (let d = paragraphDepth; d > branchDepth; d--) {
          const parent = $head.node(d - 1);
          if ($head.index(d - 1) < parent.childCount - 1) {
            outerJoinDepth = d;
            break;
          }
        }
        if (outerJoinDepth === null) return false;

        // Join at each nesting level from the outer wrapper down to the
        // paragraph, merging wrappers then content.
        const tr = state.tr;
        for (let d = outerJoinDepth; d <= paragraphDepth; d++) {
          const mappedPos = tr.mapping.map($head.after(d));
          const $mapped = tr.doc.resolve(mappedPos);
          if ($mapped.nodeBefore && $mapped.nodeAfter
              && $mapped.nodeBefore.type === $mapped.nodeAfter.type) {
            tr.join(mappedPos);
          }
        }
        if (tr.docChanged) {
          editor.view.dispatch(tr);
          return true;
        }

        return false;
      },
    };
  },
});

// ---------------------------------------------------------------------------
// Slash command
// ---------------------------------------------------------------------------

export const DEFAULT_CONDITION = composeCondition('career_type', '==', 'Builder (any)');

export const IF_THEN_ELSE: SlashCommandItem = {
  title: 'If-Then',
  description: 'Conditional content per subscriber type',
  searchTerms: ['if', 'then', 'else', 'conditional', 'liquid', 'personalize', 'type'],
  icon: (
    <span style={{ fontFamily: 'monospace', fontSize: 13, fontWeight: 600, lineHeight: 1 }}>
      {'{ ? }'}
    </span>
  ),
  category: 'Conditionals',
  command: ({ editor, range }) => {
    editor
      .chain()
      .focus()
      .deleteRange(range)
      .insertContent({
        type: 'conditionalBlock',
        content: [
          {
            type: 'conditionalBranch',
            attrs: { branchType: 'if', condition: DEFAULT_CONDITION },
            content: [{ type: 'paragraph' }],
          },
        ],
      })
      .run();
  },
};
