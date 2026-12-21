'use client';

import { useState, useEffect, useCallback, useMemo, Suspense } from 'react';
import { ArrowDown, ArrowUp, Check, Copy, Eye, Magnet, Moon, RefreshCw, Save, X } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Subscriber } from '@/lib/types/subscriber';
import type { Chart, ChartRecord } from '@/lib/types/chart';
import hdChart from '@/lib/hd-chart';
import { innerAuthorityTypes, careerDesigns } from '@/lib/hd-chart/constants';
import { ChartLightbox } from '@/components/admin/chart-lightbox';
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { formatUnsubFrom } from './utils';
import { attractClientsTitle } from '@/lib/hd-chart/client-facts';
import { attractClientsHref } from '@/lib/newsletter/lead-magnet';
import { formatRelativeDate, formatReturnDate, getNearbyLargeCycles, getUpcomingSolarReturn, LARGE_CYCLE_WINDOW_MONTHS, LARGE_CYCLES, SOLAR_WINDOW_MONTHS } from '@/lib/returns';
import styles from './admin.module.css';
import { clearAdminPassword, getAdminPassword, setAdminPassword } from '@/lib/admin-client-auth';

interface EngagementSummary {
  lastEngagedAt: string;
  opens: number;
  clicks: number;
}

interface AdminSubscribersResponse {
  subscribers: Subscriber[];
  engagement: Record<string, EngagementSummary>;
  unsubFrom: Record<string, string>;
}

interface EmailPerformanceStat {
  emailType: string;
  category: string;
  sent: number;
  opened: number;
  clicked: number;
}

interface DailyActivity {
  date: string;
  sends: number;
  opens: number;
  clicks: number;
}

interface EmailStatsResponse {
  emails: EmailPerformanceStat[];
  totals: { sent: number; opened: number; clicked: number };
  daily: DailyActivity[];
}

interface EmailSubscriberEngagement {
  id: string;
  firstName: string;
  lastName: string | null;
  email: string;
  sentAt: string;
  openedAt: string | null;
  clickedAt: string | null;
  unsubscribedAt: string | null;
}

/**
 * Detect bulk-imported engagement timestamps: if the event timestamp is within
 * 2 minutes of the send timestamp, it was imported without a real per-subscriber
 * timestamp. Display "Yes" instead of a misleading date.
 */
function isBulkImportedTimestamp(eventAt: string, sentAt: string): boolean {
  const diff = Math.abs(new Date(eventAt).getTime() - new Date(sentAt).getTime());
  return diff < 120_000;
}

async function fetchSubscribers(pwd: string): Promise<{ ok: true; data: AdminSubscribersResponse } | { ok: false; error: string }> {
  try {
    const response = await fetch('/api/admin/subscribers', {
      headers: {
        Authorization: `Bearer ${pwd}`
      }
    });

    if (!response.ok) {
      clearAdminPassword();
      return { ok: false, error: 'Session expired' };
    }

    const data = await response.json();
    return { ok: true, data };
  } catch (err) {
    console.error('Error loading subscribers:', err);
    return { ok: false, error: `Failed to load subscribers: ${err instanceof Error ? err.message : 'Unknown error'}` };
  }
}

function getSplitLabel(subscriber: Subscriber): string {
  if (!subscriber.chart?.chart) return '—';
  const hd = hdChart(subscriber.chart.chart);
  return hd.splitType();
}

function getDefinedCenterCount(subscriber: Subscriber): number | null {
  if (!subscriber.chart?.chart) return null;
  return hdChart(subscriber.chart.chart).definedCenters().length;
}

function getFirstShadowLabel(subscriber: Subscriber): string {
  if (!subscriber.chart?.chart) return '—';

  const hd = hdChart(subscriber.chart.chart);
  const shadows = hd.getShadows();
  if (shadows.length === 0) return '—';

  const firstShadowFunction = shadows[0];

  // For bridging shadow, show bridges (split type is now its own column)
  if (firstShadowFunction === 'Bringing Traits/Strengths') {
    const split = hd.splitType();

    // For 2W splits: always 2 gates.
    // If top bridge is a channel bridge → 1 channel = 2 gates.
    // Otherwise → pair of 2 individual far gates.
    if (split === '2W') {
      const topBridge = hd.getTopBridge();
      if (topBridge?.bridge.isChannelBridge) {
        const b = topBridge.bridge;
        return `${b.strength} (${b.gate}/${b.harmonicGate})`;
      }
      const topPair = hd.getTopBridgePair();
      if (topPair) {
        return topPair.bridges
          .map(b => `${b.trait} (${b.gate})`)
          .join(', ');
      }
    }

    // Number of bridges to show: 2→1, 2VW→2, 3→2, 4→3
    const numBridgesToShow = split === '4' ? 3 : (split === '3' || split === '2VW') ? 2 : 1;

    const allBridges = hd.getAllBridgesSorted();

    if (allBridges.length === 0) return '—';

    const bridgesToDisplay = allBridges.slice(0, numBridgesToShow);
    const bridgeLabels = bridgesToDisplay
      .map(b => b.isChannelBridge
        ? `${b.strength} (${b.gate}/${b.harmonicGate})`
        : `${b.trait} (${b.gate})`)
      .join(', ');

    return bridgeLabels;
  }

  return firstShadowFunction;
}

/* eslint-disable @typescript-eslint/no-explicit-any -- deep structural comparison of arbitrary JSONB chart data */
function findDifferences(obj1: any, obj2: any, path = ''): Record<string, { old: any; new: any }> {
  const diff: Record<string, { old: any; new: any }> = {};

  const allKeys = new Set([...Object.keys(obj1 || {}), ...Object.keys(obj2 || {})]);

  for (const key of allKeys) {
    const currentPath = path ? `${path}.${key}` : key;
    const val1 = obj1?.[key];
    const val2 = obj2?.[key];

    if (val1 === val2) continue;

    if (typeof val1 === 'object' && val1 !== null && typeof val2 === 'object' && val2 !== null) {
      if (Array.isArray(val1) && Array.isArray(val2)) {
        // Compare arrays element by element (recursively)
        if (val1.length !== val2.length) {
          diff[currentPath] = { old: val1, new: val2 };
        } else {
          // Deep compare each element
          const arrayDiff: Record<string, { old: any; new: any }> = {};
          for (let i = 0; i < val1.length; i++) {
            const elemDiff = findDifferences(val1[i], val2[i], `${currentPath}[${i}]`);
            Object.assign(arrayDiff, elemDiff);
          }
          if (Object.keys(arrayDiff).length > 0) {
            Object.assign(diff, arrayDiff);
          }
        }
      } else {
        const nested = findDifferences(val1, val2, currentPath);
        Object.assign(diff, nested);
      }
    } else {
      diff[currentPath] = { old: val1, new: val2 };
    }
  }

  return diff;
}
/* eslint-enable @typescript-eslint/no-explicit-any */

function getEngagementLabel(summary: EngagementSummary | undefined, now: number): { label: string; stale: boolean; opens: number; clicks: number } {
  if (!summary) return { label: '\u2014', stale: false, opens: 0, clicks: 0 };
  const then = new Date(summary.lastEngagedAt).getTime();
  const totalDays = Math.floor((now - then) / (1000 * 60 * 60 * 24));

  if (totalDays <= 0) return { label: 'Today', stale: false, opens: summary.opens, clicks: summary.clicks };

  const yearsFull = totalDays / 365;
  const months = Math.floor(totalDays / 30);
  const days = totalDays;

  let label: string;
  if (yearsFull >= 1) {
    const yearsRounded = Math.round(yearsFull * 10) / 10;
    label = `${yearsRounded}\u00A0${yearsRounded === 1 ? 'year' : 'years'}`;
  } else if (months > 0) {
    label = `${months}\u00A0${months === 1 ? 'month' : 'months'}`;
  } else {
    label = `${days}\u00A0${days === 1 ? 'day' : 'days'}`;
  }

  return { label, stale: totalDays > 90, opens: summary.opens, clicks: summary.clicks };
}

const WELCOME_SERIES_LENGTH = 3;

type StatFilter = 'active' | 'inWelcome' | 'receivingNewsletters'
  | 'unsubscribed' | 'bouncedComplained' | 'last7Days' | 'last30Days' | 'emailEngagement'
  | 'cyclesSoon';

const STAT_FILTERS: Record<StatFilter, (s: Subscriber, now: number) => boolean> = {
  active:                (s)      => s.email_status === 'active',
  inWelcome:             (s)      => s.email_status === 'active' && s.next_step <= WELCOME_SERIES_LENGTH,
  receivingNewsletters:  (s)      => s.email_status === 'active' && s.next_step > WELCOME_SERIES_LENGTH,
  unsubscribed:          (s)      => s.email_status === 'unsubscribed',
  bouncedComplained:     (s)      => s.email_status === 'bounced' || s.email_status === 'complained',
  last7Days:             (s, now) => new Date(s.created_at).getTime() >= now - 7 * 86400000,
  last30Days:            (s, now) => new Date(s.created_at).getTime() >= now - 30 * 86400000,
  // emailEngagement doesn't filter the subscriber table — it just opens the DetailPanel
  emailEngagement:       ()       => true,
  cyclesSoon:            (s, now) => s.email_status === 'active' && (
    getUpcomingSolarReturn(s.chart, new Date(now)) !== null
    || getNearbyLargeCycles(s.chart, new Date(now)).length > 0
  ),
};

const FILTER_LABELS: Record<StatFilter, string> = {
  active: 'Active',
  inWelcome: 'In welcome series',
  receivingNewsletters: 'Receiving newsletters',
  unsubscribed: 'Unsubscribed',
  bouncedComplained: 'Bounced / complained',
  last7Days: 'Last 7 days',
  last30Days: 'Last 30 days',
  emailEngagement: 'Email engagement',
  cyclesSoon: 'Cycles soon',
};

function computePipelineStats(subscribers: Subscriber[]) {
  const now = Date.now();
  const sevenDaysAgo = now - 7 * 24 * 60 * 60 * 1000;
  const thirtyDaysAgo = now - 30 * 24 * 60 * 60 * 1000;

  let active = 0;
  let inWelcome = 0;
  let receivingNewsletters = 0;
  let unsubscribed = 0;
  let bouncedComplained = 0;
  let last7Days = 0;
  let last30Days = 0;
  let cyclesSoon = 0;

  for (const s of subscribers) {
    if (STAT_FILTERS.cyclesSoon(s, now)) cyclesSoon++;

    if (s.email_status === 'active') {
      active++;
      if (s.next_step <= WELCOME_SERIES_LENGTH) {
        inWelcome++;
      } else {
        receivingNewsletters++;
      }
    } else if (s.email_status === 'unsubscribed') {
      unsubscribed++;
    } else if (s.email_status === 'bounced' || s.email_status === 'complained') {
      bouncedComplained++;
    }

    const createdAt = new Date(s.created_at).getTime();
    if (createdAt >= sevenDaysAgo) last7Days++;
    if (createdAt >= thirtyDaysAgo) last30Days++;
  }

  return { active, inWelcome, receivingNewsletters, unsubscribed, bouncedComplained, last7Days, last30Days, cyclesSoon };
}

type SortColumn = 'name' | 'email' | 'profile' | 'authority' | 'type' | 'split' | 'centers' | 'shadow' | 'status' | 'nextEmail' | 'created' | 'lastActive';
type SortDirection = 'asc' | 'desc';

const VALID_SORT_COLUMNS: SortColumn[] = ['name','email','profile','authority','type','split','centers','shadow','status','nextEmail','created','lastActive'];


function EmailEngagementPanel({
  emailStats,
  title,
  onClose,
}: {
  emailStats: EmailStatsResponse | null;
  title: string;
  onClose: () => void;
}) {
  const router = useRouter();
  const [selectedEmailType, setSelectedEmailType] = useState<string | null>(null);
  const [emailSubscribers, setEmailSubscribers] = useState<EmailSubscriberEngagement[]>([]);
  const [emailSubsLoading, setEmailSubsLoading] = useState(false);

  const stats = emailStats;

  const dailyData = (stats?.daily ?? []).map(d => {
    const dt = new Date(d.date + 'T00:00:00');
    return {
      ...d,
      label: dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
    };
  });

  const barData = (stats?.emails ?? []).map(e => ({
    name: formatUnsubFrom(e.emailType),
    emailType: e.emailType,
    sent: e.sent,
    opened: e.opened,
    clicked: e.clicked,
  }));

  const handleBarClick = useCallback(async (emailType: string) => {
    if (selectedEmailType === emailType) {
      setSelectedEmailType(null);
      setEmailSubscribers([]);
      return;
    }

    setSelectedEmailType(emailType);
    setEmailSubsLoading(true);
    try {
      const pwd = getAdminPassword() ?? '';
      const response = await fetch(`/api/admin/email-stats/subscribers?emailType=${encodeURIComponent(emailType)}`, {
        headers: { Authorization: `Bearer ${pwd}` },
      });
      if (response.ok) {
        const data = await response.json();
        setEmailSubscribers(data.subscribers);
      }
    } catch (err) {
      console.error('Error fetching email subscribers:', err);
    } finally {
      setEmailSubsLoading(false);
    }
  }, [selectedEmailType]);

  /* eslint-disable @typescript-eslint/no-explicit-any -- Recharts click handler payload is untyped */
  const onBarClick = useCallback((data: any) => {
    const emailType = data?.emailType as string | undefined;
    if (emailType) handleBarClick(emailType);
  }, [handleBarClick]);
  /* eslint-enable @typescript-eslint/no-explicit-any */

  return (
    <div className={styles.detailPanel}>
      <div className={styles.detailPanelHeader}>
        <div>
          <p className={styles.detailPanelTitle}>{title}</p>
          {stats && (
            <p className={styles.detailPanelSubtitle}>
              {stats.totals.sent} sent · {stats.totals.opened} opened · {stats.totals.clicked} clicked
            </p>
          )}
        </div>
        <button
          className={styles.detailPanelClose}
          onClick={onClose}
          title="Close"
        >
          <X size={16} aria-hidden="true" />
        </button>
      </div>
      {stats ? (
        <>
          {/* Daily activity line chart */}
          {dailyData.length > 1 && (
            <div className={styles.dailyChart}>
              <p className={styles.dailyChartTitle}>Daily activity</p>
              <ResponsiveContainer width="100%" height={140}>
                <LineChart data={dailyData} margin={{ top: 4, right: 4, bottom: 0, left: -20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: 'var(--muted)' }}
                    tickLine={false}
                    axisLine={false}
                    interval="preserveStartEnd"
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: 'var(--muted)' }}
                    tickLine={false}
                    axisLine={false}
                    allowDecimals={false}
                  />
                  <Tooltip
                    contentStyle={{
                      fontSize: '0.75rem',
                      background: 'var(--card)',
                      border: '1px solid var(--line)',
                      borderRadius: 6,
                    }}
                  />
                  <Line type="monotone" dataKey="sends" stroke="var(--line)" strokeWidth={2} dot={false} name="Sent" />
                  <Line type="monotone" dataKey="opens" stroke="var(--grape)" strokeWidth={2} dot={false} name="Opened" />
                  <Line type="monotone" dataKey="clicks" stroke="var(--marigold)" strokeWidth={2} dot={false} name="Clicked" />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}

          {/* Per-email horizontal bar chart */}
          {barData.length > 0 && (
            <div className={styles.perfBarChart}>
              <ResponsiveContainer width="100%" height={barData.length * 36 + 20}>
                <BarChart
                  data={barData}
                  layout="vertical"
                  margin={{ top: 0, right: 4, bottom: 0, left: 0 }}
                >
                  <XAxis type="number" hide />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={120}
                    tick={{ fontSize: 11, fill: 'var(--ink)' }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      fontSize: '0.75rem',
                      background: 'var(--card)',
                      border: '1px solid var(--line)',
                      borderRadius: 6,
                    }}
                    formatter={(value, name, item) => {
                      const v = Number(value);
                      const sent = (item.payload as typeof barData[number])?.sent;
                      if (!sent || name === 'Sent') return [v, name];
                      const pct = Math.round((v / sent) * 100);
                      return [`${v} (${pct}%)`, name];
                    }}
                  />
                  <Bar dataKey="sent" fill="var(--line)" radius={[0, 3, 3, 0]} name="Sent" onClick={onBarClick} style={{ cursor: 'pointer' }} />
                  <Bar dataKey="opened" fill="var(--grape)" radius={[0, 3, 3, 0]} name="Opened" onClick={onBarClick} style={{ cursor: 'pointer' }} />
                  <Bar dataKey="clicked" fill="var(--marigold)" radius={[0, 3, 3, 0]} name="Clicked" onClick={onBarClick} style={{ cursor: 'pointer' }} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}

          {/* Subscriber drill-down list */}
          {selectedEmailType && (
            <div className={styles.emailDrilldown}>
              <div className={styles.emailDrilldownHeader}>
                <p className={styles.emailDrilldownTitle}>
                  {formatUnsubFrom(selectedEmailType)} — {emailSubsLoading ? 'Loading...' : `${emailSubscribers.length} recipients`}
                </p>
                <button
                  className={styles.emailDrilldownClose}
                  onClick={() => { setSelectedEmailType(null); setEmailSubscribers([]); }}
                  title="Close drill-down"
                >
                  <X size={14} aria-hidden="true" />
                </button>
              </div>
              {!emailSubsLoading && emailSubscribers.length > 0 && (
                <table className={styles.emailDrilldownTable}>
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th>Sent</th>
                      <th>Read</th>
                      <th>Clicked</th>
                      <th>Unsub</th>
                    </tr>
                  </thead>
                  <tbody>
                    {emailSubscribers.map(sub => (
                      <tr
                        key={sub.id}
                        onClick={() => router.push(`/admin/${sub.id}`)}
                      >
                        <td>{sub.firstName}{sub.lastName ? ` ${sub.lastName}` : ''}</td>
                        <td>{new Date(sub.sentAt).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</td>
                        <td className={sub.openedAt ? styles.emailDrilldownYes : styles.emailDrilldownNo}>
                          {sub.openedAt
                            ? isBulkImportedTimestamp(sub.openedAt, sub.sentAt)
                              ? 'Yes'
                              : new Date(sub.openedAt).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
                            : '\u2014'}
                        </td>
                        <td className={sub.clickedAt ? styles.emailDrilldownYes : styles.emailDrilldownNo}>
                          {sub.clickedAt
                            ? isBulkImportedTimestamp(sub.clickedAt, sub.sentAt)
                              ? 'Yes'
                              : new Date(sub.clickedAt).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
                            : '\u2014'}
                        </td>
                        <td className={sub.unsubscribedAt ? styles.emailDrilldownNo : undefined}>
                          {sub.unsubscribedAt
                            ? new Date(sub.unsubscribedAt).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
                            : '\u2014'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}
        </>
      ) : (
        <p className={styles.detailPanelSubtitle}>Loading...</p>
      )}
    </div>
  );
}

function subscriberName(s: Subscriber): string {
  return `${s.first_name}${s.last_name ? ` ${s.last_name}` : ''}`;
}

function careerDesignLabel(s: Subscriber): string {
  return s.chart?.chart?.type !== undefined ? (careerDesigns[s.chart.chart.type] ?? 'Unknown') : '\u2014';
}

/** Which slice of the Cycles soon panel is selected: solar, ahead, past, or a specific cycle name. */
type CycleSelection = { kind: 'solar' } | { kind: 'ahead' } | { kind: 'past' } | { kind: 'cycle'; name: string };

function selectionKey(sel: CycleSelection): string {
  return sel.kind === 'cycle' ? `cycle:${sel.name}` : sel.kind;
}

function CyclesPanel({
  filtered,
  total,
  title,
  onClose,
  now,
}: {
  filtered: Subscriber[];
  total: number;
  title: string;
  onClose: () => void;
  now: number;
}) {
  const router = useRouter();
  const [selected, setSelected] = useState<CycleSelection | null>(null);
  const asOf = new Date(now);

  const solarRows = filtered
    .flatMap(s => {
      const date = getUpcomingSolarReturn(s.chart, asOf);
      return date ? [{ subscriber: s, date }] : [];
    })
    .sort((a, b) => a.date.getTime() - b.date.getTime());

  const cycleRows = filtered
    .flatMap(s => getNearbyLargeCycles(s.chart, asOf).map(c => ({ subscriber: s, ...c })))
    .sort((a, b) => a.date.getTime() - b.date.getTime());

  const aheadIds = new Set(cycleRows.filter(r => r.date > asOf).map(r => r.subscriber.id));
  const startedIds = new Set(cycleRows.filter(r => r.date <= asOf).map(r => r.subscriber.id));
  const windowYears = LARGE_CYCLE_WINDOW_MONTHS / 12;

  const summary: { label: string; count: number; selection: CycleSelection }[] = [
    { label: `Solar return in next ${SOLAR_WINDOW_MONTHS} months`, count: solarRows.length, selection: { kind: 'solar' } },
    { label: `Large cycle in next ${windowYears} years`, count: aheadIds.size, selection: { kind: 'ahead' } },
    { label: `Large cycle in last ${windowYears} years`, count: startedIds.size, selection: { kind: 'past' } },
  ];

  const selectedKey = selected ? selectionKey(selected) : null;
  const toggle = (sel: CycleSelection) => {
    setSelected(prev => prev && selectionKey(prev) === selectionKey(sel) ? null : sel);
  };
  const chipProps = (sel: CycleSelection) => {
    const isSelected = selectedKey === selectionKey(sel);
    return {
      className: `${styles.breakdownItem} ${styles.breakdownClickable}${isSelected ? ` ${styles.breakdownSelected}` : ''}`,
      role: 'button' as const,
      tabIndex: 0,
      'aria-pressed': isSelected,
      onClick: () => toggle(sel),
      onKeyDown: (e: React.KeyboardEvent) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          toggle(sel);
        }
      },
    };
  };

  const showSolar = !selected || selected.kind === 'solar';
  const showCycles = !selected || selected.kind !== 'solar';
  const visibleCycleRows = cycleRows.filter(r => {
    if (!selected) return true;
    switch (selected.kind) {
      case 'ahead': return r.date > asOf;
      case 'past': return r.date <= asOf;
      case 'cycle': return r.name === selected.name;
      case 'solar': return false;
    }
  });
  const cyclesTitle = !selected || selected.kind === 'solar'
    ? `Large cycles · within ${windowYears} years either side of today`
    : selected.kind === 'ahead'
      ? `Large cycles · next ${windowYears} years`
      : selected.kind === 'past'
        ? `Large cycles · last ${windowYears} years`
        : `${selected.name} · within ${windowYears} years either side of today`;

  const byCycle = LARGE_CYCLES
    .map(({ name }) => ({
      label: name,
      ahead: cycleRows.filter(r => r.name === name && r.date > asOf).length,
      started: cycleRows.filter(r => r.name === name && r.date <= asOf).length,
    }))
    .filter(c => c.ahead + c.started > 0);

  return (
    <div className={styles.detailPanel}>
      <div className={styles.detailPanelHeader}>
        <div>
          <p className={styles.detailPanelTitle}>{title}</p>
          <p className={styles.detailPanelSubtitle}>
            {filtered.length} of {total} subscriber{total !== 1 ? 's' : ''} · solar return within {SOLAR_WINDOW_MONTHS} months or a large cycle within {windowYears} years either side of today
          </p>
        </div>
        <button
          className={styles.detailPanelClose}
          onClick={onClose}
          title="Clear filter"
        >
          <X size={16} aria-hidden="true" />
        </button>
      </div>

      <div className={styles.breakdownList}>
        {summary.map(b => (
          <div key={b.label} {...chipProps(b.selection)}>
            <span className={styles.breakdownCount}>{b.count}</span>
            <span className={styles.breakdownLabel}>{b.label}</span>
          </div>
        ))}
      </div>

      {byCycle.length > 0 && (
        <div className={`${styles.breakdownList} ${styles.cyclesByType}`}>
          {byCycle.map(c => (
            <div key={c.label} {...chipProps({ kind: 'cycle', name: c.label })}>
              <span className={styles.breakdownCount}>{c.ahead + c.started}</span>
              <span className={styles.breakdownLabel}>{c.label} ({c.ahead} ahead, {c.started} past)</span>
            </div>
          ))}
        </div>
      )}

      {showSolar && solarRows.length > 0 && (
        <div className={styles.cyclesSection}>
          <p className={styles.cyclesSectionTitle}>Solar returns · next {SOLAR_WINDOW_MONTHS} months ({solarRows.length})</p>
          <table className={styles.cyclesTable}>
            <thead>
              <tr>
                <th>Name</th>
                <th>Type</th>
                <th>Date</th>
                <th>When</th>
              </tr>
            </thead>
            <tbody>
              {solarRows.map(({ subscriber, date }) => (
                <tr key={subscriber.id} onClick={() => router.push(`/admin/${subscriber.id}`)}>
                  <td>{subscriberName(subscriber)}</td>
                  <td>{careerDesignLabel(subscriber)}</td>
                  <td>{formatReturnDate(date)}</td>
                  <td>{formatRelativeDate(date, asOf)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showCycles && visibleCycleRows.length > 0 && (
        <div className={styles.cyclesSection}>
          <p className={styles.cyclesSectionTitle}>{cyclesTitle} ({visibleCycleRows.length})</p>
          <table className={styles.cyclesTable}>
            <thead>
              <tr>
                <th>Name</th>
                <th>Type</th>
                <th>Cycle</th>
                <th>Date</th>
                <th>When</th>
              </tr>
            </thead>
            <tbody>
              {visibleCycleRows.map(({ subscriber, name, date }) => (
                <tr
                  key={`${subscriber.id}-${name}`}
                  className={date <= asOf ? styles.cyclesPast : undefined}
                  onClick={() => router.push(`/admin/${subscriber.id}`)}
                >
                  <td>{subscriberName(subscriber)}</td>
                  <td>{careerDesignLabel(subscriber)}</td>
                  <td>{name}</td>
                  <td>{formatReturnDate(date)}</td>
                  <td>{formatRelativeDate(date, asOf)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function DetailPanel({
  filter,
  filtered,
  total,
  onClose,
  activeTypeFilter,
  onTypeClick,
  unsubFromMap,
  emailStats,
}: {
  filter: StatFilter;
  filtered: Subscriber[];
  total: number;
  onClose: () => void;
  activeTypeFilter?: string | null;
  onTypeClick?: (typeName: string) => void;
  unsubFromMap?: Record<string, string>;
  emailStats?: EmailStatsResponse | null;
}) {
  const [dateNow] = useState(() => Date.now());
  const title = FILTER_LABELS[filter];
  const count = filtered.length;

  let breakdown: { label: string; count: number; key?: string }[] = [];

  switch (filter) {
    case 'unsubscribed': {
      const groups = new Map<string, number>();
      for (const s of filtered) {
        const key = formatUnsubFrom(unsubFromMap?.[s.id] ?? null);
        groups.set(key, (groups.get(key) ?? 0) + 1);
      }
      breakdown = [...groups.entries()]
        .sort((a, b) => b[1] - a[1])
        .map(([label, count]) => ({ label, count }));
      break;
    }

    case 'bouncedComplained': {
      let bounced = 0;
      let complained = 0;
      for (const s of filtered) {
        if (s.email_status === 'bounced') bounced++;
        else if (s.email_status === 'complained') complained++;
      }
      breakdown = [
        { label: 'Bounced', count: bounced },
        { label: 'Complained', count: complained },
      ].filter(b => b.count > 0);
      break;
    }

    case 'inWelcome': {
      const steps = new Map<number, number>();
      for (const s of filtered) {
        steps.set(s.next_step, (steps.get(s.next_step) ?? 0) + 1);
      }
      breakdown = [...steps.entries()]
        .sort((a, b) => a[0] - b[0])
        .map(([step, count]) => ({ label: `Step ${step}`, count }));
      break;
    }

    case 'receivingNewsletters': {
      const issues = new Map<number, number>();
      for (const s of filtered) {
        issues.set(s.next_step, (issues.get(s.next_step) ?? 0) + 1);
      }
      const sorted = [...issues.entries()].sort((a, b) => a[0] - b[0]);
      if (sorted.length <= 6) {
        breakdown = sorted.map(([step, count]) => ({ label: `Issue ${step - WELCOME_SERIES_LENGTH}`, count }));
      } else {
        // Group into ranges of ~5
        const rangeSize = Math.ceil(sorted.length / Math.ceil(sorted.length / 5));
        for (let i = 0; i < sorted.length; i += rangeSize) {
          const chunk = sorted.slice(i, i + rangeSize);
          const lo = chunk[0][0] - WELCOME_SERIES_LENGTH;
          const hi = chunk[chunk.length - 1][0] - WELCOME_SERIES_LENGTH;
          const total = chunk.reduce((sum, [, c]) => sum + c, 0);
          breakdown.push({
            label: lo === hi ? `Issue ${lo}` : `Issues ${lo}–${hi}`,
            count: total,
          });
        }
      }
      break;
    }

    case 'active': {
      const types = new Map<string, number>();
      for (const s of filtered) {
        const typeName = s.chart?.chart.type !== undefined
          ? (careerDesigns[s.chart.chart.type] ?? 'Unknown')
          : 'No chart';
        types.set(typeName, (types.get(typeName) ?? 0) + 1);
      }
      const activeTotal = filtered.length;
      breakdown = [...types.entries()]
        .sort((a, b) => b[1] - a[1])
        .map(([typeName, count]) => ({
          key: typeName,
          label: `${typeName} (${activeTotal > 0 ? Math.round((count / activeTotal) * 100) : 0}%)`,
          count,
        }));
      break;
    }

    case 'last7Days': {
      const days = new Map<string, number>();
      const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      for (const s of filtered) {
        const d = new Date(s.created_at);
        const key = dayNames[d.getDay()];
        days.set(key, (days.get(key) ?? 0) + 1);
      }
      // Show all 7 days in order starting from 7 days ago
      const now = new Date();
      breakdown = [];
      for (let i = 6; i >= 0; i--) {
        const d = new Date(now);
        d.setDate(d.getDate() - i);
        const key = dayNames[d.getDay()];
        breakdown.push({ label: key, count: days.get(key) ?? 0 });
        days.delete(key);
      }
      break;
    }

    case 'last30Days': {
      // Group into weeks
      const now = dateNow;
      const weeks: { label: string; count: number }[] = [
        { label: 'This week', count: 0 },
        { label: '1 week ago', count: 0 },
        { label: '2 weeks ago', count: 0 },
        { label: '3 weeks ago', count: 0 },
        { label: '4+ weeks ago', count: 0 },
      ];
      for (const s of filtered) {
        const age = now - new Date(s.created_at).getTime();
        const weekIndex = Math.min(Math.floor(age / (7 * 86400000)), 4);
        weeks[weekIndex].count++;
      }
      breakdown = weeks.filter(w => w.count > 0);
      break;
    }

    case 'cyclesSoon':
    case 'emailEngagement':
      // No breakdown — handled separately below
      break;
  }

  if (filter === 'cyclesSoon') {
    return <CyclesPanel filtered={filtered} total={total} title={title} onClose={onClose} now={dateNow} />;
  }

  // Email engagement filter shows charts instead of the standard breakdown
  if (filter === 'emailEngagement') {
    return <EmailEngagementPanel emailStats={emailStats ?? null} title={title} onClose={onClose} />;
  }

  return (
    <div className={styles.detailPanel}>
      <div className={styles.detailPanelHeader}>
        <div>
          <p className={styles.detailPanelTitle}>{title}</p>
          <p className={styles.detailPanelSubtitle}>
            {count} of {total} subscriber{total !== 1 ? 's' : ''}
          </p>
        </div>
        <button
          className={styles.detailPanelClose}
          onClick={onClose}
          title="Clear filter"
        >
          <X size={16} aria-hidden="true" />
        </button>
      </div>
      {breakdown.length > 0 && (
        <div className={styles.breakdownList}>
          {breakdown.map(b => {
            const isClickable = !!b.key && !!onTypeClick;
            const isSelected = !!b.key && activeTypeFilter === b.key;
            return (
              <div
                key={b.label}
                className={`${styles.breakdownItem}${isClickable ? ` ${styles.breakdownClickable}` : ''}${isSelected ? ` ${styles.breakdownSelected}` : ''}`}
                role={isClickable ? 'button' : undefined}
                tabIndex={isClickable ? 0 : undefined}
                onClick={isClickable ? () => onTypeClick(b.key!) : undefined}
                onKeyDown={isClickable ? (e: React.KeyboardEvent) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onTypeClick(b.key!);
                  }
                } : undefined}
              >
                <span className={styles.breakdownCount}>{b.count}</span>
                <span className={styles.breakdownLabel}>{b.label}</span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function AdminPage() {
  return (
    <Suspense>
      <AdminPageContent />
    </Suspense>
  );
}

function AdminPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const sortColumn: SortColumn = (() => {
    const param = searchParams.get('sort');
    return param && VALID_SORT_COLUMNS.includes(param as SortColumn) ? param as SortColumn : 'created';
  })();

  const sortDirection: SortDirection = (() => {
    const param = searchParams.get('dir');
    return param === 'asc' || param === 'desc' ? param : 'desc';
  })();

  const [password, setPassword] = useState('');
  const [isAuthorized, setIsAuthorized] = useState(false);
  const [subscribers, setSubscribers] = useState<Subscriber[]>([]);
  const [engagementMap, setEngagementMap] = useState<Record<string, EngagementSummary>>({});
  const [unsubFromMap, setUnsubFromMap] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [lightboxChart, setLightboxChart] = useState<Chart | null>(null);
  const [refreshing, setRefreshing] = useState<string | null>(null);
  const [freshCharts, setFreshCharts] = useState<Record<string, ChartRecord>>({});
  const [saving, setSaving] = useState<string | null>(null);
  const [activeFilter, setActiveFilter] = useState<StatFilter | null>(null);
  const [typeFilter, setTypeFilter] = useState<string | null>(null);
  const [emailStats, setEmailStats] = useState<EmailStatsResponse | null>(null);

  // Timestamp captured when subscribers are loaded, used for engagement
  // label computation. Stored alongside subscriber data so it's available
  // during render without calling Date.now() (which is impure).
  const [subscribersFetchedAt, setSubscribersFetchedAt] = useState(() => Date.now());

  const fetchEmailStats = useCallback(async (pwd: string) => {
    try {
      const response = await fetch('/api/admin/email-stats', {
        headers: { Authorization: `Bearer ${pwd}` },
      });
      if (response.ok) {
        const data: EmailStatsResponse = await response.json();
        setEmailStats(data);
      }
    } catch (err) {
      // Non-critical — email stats are supplementary
      console.error('Error loading email stats:', err);
    }
  }, []);

  const loadSubscribers = useCallback(async (pwd: string) => {
    setLoading(true);
    setError('');
    const result = await fetchSubscribers(pwd);
    if (result.ok) {
      setSubscribers(result.data.subscribers);
      setEngagementMap(result.data.engagement);
      setUnsubFromMap(result.data.unsubFrom);
      setSubscribersFetchedAt(Date.now());
      setIsAuthorized(true);
      // Fetch email stats in background (non-blocking)
      fetchEmailStats(pwd);
    } else {
      setError(result.error);
    }
    setLoading(false);
  }, [fetchEmailStats]);

  // Check for existing session on mount.
  // State updates are deferred to avoid synchronous setState in the effect body.
  useEffect(() => {
    const savedPassword = getAdminPassword();
    if (!savedPassword) return;

    let cancelled = false;

    queueMicrotask(() => {
      if (cancelled) return;
      setPassword(savedPassword);
      setLoading(true);
    });

    (async () => {
      const result = await fetchSubscribers(savedPassword);
      if (cancelled) return;
      if (result.ok) {
        setSubscribers(result.data.subscribers);
        setEngagementMap(result.data.engagement);
        setUnsubFromMap(result.data.unsubFrom);
        setSubscribersFetchedAt(Date.now());
        setIsAuthorized(true);
        fetchEmailStats(savedPassword);
      } else {
        setError(result.error);
      }
      setLoading(false);
    })();

    return () => { cancelled = true; };
  }, [fetchEmailStats]);

  // Reload subscribers when returning via back navigation (bfcache restore)
  useEffect(() => {
    const handlePageShow = (e: PageTransitionEvent) => {
      if (e.persisted) {
        const savedPassword = getAdminPassword();
        if (savedPassword) {
          loadSubscribers(savedPassword);
        }
      }
    };
    window.addEventListener('pageshow', handlePageShow);
    return () => window.removeEventListener('pageshow', handlePageShow);
  }, [loadSubscribers]);


  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminPassword(password);
    await loadSubscribers(password);
  };

  const handleRowClick = (id: string) => {
    router.push(`/admin/${id}`);
  };

  const [copiedEmail, setCopiedEmail] = useState<string | null>(null);

  const handleCopyEmail = async (email: string, e: React.MouseEvent) => {
    e.stopPropagation(); // Prevent row click
    try {
      await navigator.clipboard.writeText(email);
      setCopiedEmail(email);
      setTimeout(() => setCopiedEmail(null), 2000);
    } catch (err) {
      console.error('Failed to copy email:', err);
    }
  };

  const closeLightbox = useCallback(() => setLightboxChart(null), []);

  // Each reader's attract-clients title, for the Magnet link's tooltip
  const attractTitles = useMemo(() => {
    const titles: Record<string, string> = {};
    for (const s of subscribers) {
      if (!s.chart?.chart) continue;
      try {
        titles[s.id] = attractClientsTitle(s.chart.chart);
      } catch (error) {
        // One unreadable stored chart must not break the list: the link stays,
        // with a plain tooltip, and the error is logged for a look later.
        console.error(`Attract-clients title failed for subscriber ${s.id}`, error);
        titles[s.id] = 'Attract clients page';
      }
    }
    return titles;
  }, [subscribers]);

  const handleViewChart = (chart: Chart, e: React.MouseEvent) => {
    e.stopPropagation(); // Prevent row click
    setLightboxChart(chart);
  };

  const handleRefreshChart = async (subscriberId: string, e: React.MouseEvent) => {
    e.stopPropagation(); // Prevent row click
    setRefreshing(subscriberId);

    try {
      // Find the current subscriber data
      const currentData = subscribers.find(s => s.id === subscriberId);
      if (!currentData) {
        console.error('Subscriber not found in list');
        return;
      }

      const bi = currentData.birth_input;
      console.log('Regenerating chart from birth_input:', bi);

      // Re-generate chart using Maia Mechanics API — same code path as the form
      const { generateChart } = await import('@/lib/generate-chart');
      const freshChart = await generateChart({
        date: bi.date,
        time: bi.timeUnknown ? "12:00" : (bi.time ?? "12:00"),
        city: bi.city,
        country: bi.country,
      });

      const storedChart = currentData.chart;

      console.group(`Chart Refresh Diff - ${currentData.first_name} ${currentData.last_name ?? ''}`);
      console.log('STORED CHART (entire object):', storedChart);
      console.log('FRESH CHART (entire object):', freshChart);

      // Deep comparison of the actual chart data (not metadata)
      const chartDiff = findDifferences(storedChart.chart, freshChart.chart);
      if (Object.keys(chartDiff).length > 0) {
        console.log('Chart data differences found:', chartDiff);
      } else {
        console.log('No chart data differences detected');
      }

      // Also compare metadata separately
      console.log('Metadata comparison:');
      const metaDiff = findDifferences(storedChart.meta, freshChart.meta);
      if (Object.keys(metaDiff).length > 0) {
        console.log('Metadata differences (expected):', metaDiff);
      } else {
        console.log('No metadata differences');
      }
      console.groupEnd();

      // Store fresh chart so the admin can save it
      setFreshCharts(prev => ({ ...prev, [subscriberId]: freshChart }));

    } catch (err) {
      console.error('Failed to refresh chart:', err);
    } finally {
      setRefreshing(null);
    }
  };

  const handleSaveChart = async (subscriberId: string, e: React.MouseEvent) => {
    e.stopPropagation(); // Prevent row click
    const freshChart = freshCharts[subscriberId];
    if (!freshChart) return;

    setSaving(subscriberId);
    try {
      const pwd = getAdminPassword() ?? '';
      const response = await fetch(`/api/admin/subscribers/${subscriberId}/update-chart`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${pwd}`,
        },
        body: JSON.stringify({ chart: freshChart }),
      });

      if (!response.ok) {
        const data = await response.json();
        console.error('Failed to save chart:', data.error);
        return;
      }

      const updated: Subscriber = await response.json();

      // Update subscriber in local state
      setSubscribers(prev => prev.map(s => s.id === subscriberId ? updated : s));

      // Remove from freshCharts — button reverts to refresh icon
      setFreshCharts(prev => {
        const next = { ...prev };
        delete next[subscriberId];
        return next;
      });
    } catch (err) {
      console.error('Failed to save chart:', err);
    } finally {
      setSaving(null);
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  const getNextEmailLabel = (sub: Subscriber): string => {
    if (sub.email_status === 'active') {
      const label = String(sub.next_step);
      if (sub.welcome_resend_step != null) {
        return `${label} \u21BB${sub.welcome_resend_step}`;
      }
      return label;
    }

    return formatUnsubFrom(unsubFromMap[sub.id] ?? null);
  };

  const handleSort = (column: SortColumn) => {
    const newDir = sortColumn === column
      ? (sortDirection === 'asc' ? 'desc' : 'asc')
      : 'asc';
    const params = new URLSearchParams(searchParams.toString());
    params.set('sort', column);
    params.set('dir', newDir);
    router.replace(`/admin?${params.toString()}`);
  };

  const getSortValue = (subscriber: Subscriber, column: SortColumn): string | number => {
    switch (column) {
      case 'name':
        return `${subscriber.first_name} ${subscriber.last_name ?? ''}`.toLowerCase();
      case 'email':
        return subscriber.email.toLowerCase();
      case 'profile':
        if (!subscriber.chart?.chart.profile) return '';
        return subscriber.chart.chart.profile;
      case 'authority':
        if (subscriber.chart?.chart.authority === undefined) return '';
        return innerAuthorityTypes[subscriber.chart.chart.authority];
      case 'type':
        if (!subscriber.chart) return '';
        return careerDesigns[subscriber.chart.chart.type];
      case 'split':
        return getSplitLabel(subscriber);
      case 'centers':
        return getDefinedCenterCount(subscriber) ?? -1;
      case 'shadow':
        return getFirstShadowLabel(subscriber);
      case 'status':
        return subscriber.email_status;
      case 'nextEmail':
        if (subscriber.email_status !== 'active') {
          // Inactive subscribers sort after active ones (higher values in ascending).
          // Within inactive, most recent status change sorts first (negate timestamp).
          const ts = subscriber.email_status_at
            ? new Date(subscriber.email_status_at).getTime()
            : 0;
          return 1e15 - ts;
        }
        // Active subscribers sort highest next_step first (negate so 7 < 6 < ... < 0).
        return -subscriber.next_step;
      case 'created':
        return new Date(subscriber.created_at).getTime();
      case 'lastActive': {
        const summary = engagementMap[subscriber.id];
        if (!summary) return 0;
        return new Date(summary.lastEngagedAt).getTime();
      }
      default:
        return '';
    }
  };

  // Capture a stable timestamp for time-boundary filters so the stat card
  // count and the filtered list can never drift within a single render.
  const now = subscribersFetchedAt;

  const filteredSubscribers = (() => {
    let result = activeFilter
      ? subscribers.filter(s => STAT_FILTERS[activeFilter](s, now))
      : subscribers;
    if (activeFilter === 'active' && typeFilter) {
      result = result.filter(s => {
        const typeName = s.chart?.chart.type !== undefined
          ? (careerDesigns[s.chart.chart.type] ?? 'Unknown')
          : 'No chart';
        return typeName === typeFilter;
      });
    }
    return result;
  })();

  const sortedSubscribers = [...filteredSubscribers].sort((a, b) => {
    const aVal = getSortValue(a, sortColumn);
    const bVal = getSortValue(b, sortColumn);

    if (aVal === bVal) return 0;

    const comparison = aVal < bVal ? -1 : 1;
    return sortDirection === 'asc' ? comparison : -comparison;
  });

  if (loading) {
    return (
      <div className={styles.container}>
        <p className={styles.loading}>Loading registrations...</p>
      </div>
    );
  }

  if (!isAuthorized) {
    return (
      <div className={styles.container}>
        <div className={styles.header}>
          <h1 className={styles.title}>Admin Access</h1>
        </div>
        <form onSubmit={handlePasswordSubmit} className={styles.passwordForm}>
          <label htmlFor="password" className={styles.passwordLabel}>
            Password
          </label>
          <input
            type="password"
            id="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={styles.passwordInput}
            placeholder="Enter admin password"
            autoFocus
          />
          <button type="submit" className={styles.submitButton}>
            Sign In
          </button>
          {error && <p className={styles.error}>{error}</p>}
        </form>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <h1 className={styles.title}>Registrations</h1>
        <p className={styles.subtitle}>
          {subscribers.length} registered · {subscribers.filter(s => s.email_status === 'active').length} subscribed{' \u00b7 '}
          <Link href="/admin/newsletters" style={{ color: 'var(--grape)' }}>
            Newsletters
          </Link>{' \u00b7 '}
          <Link href="/admin/lead-magnets" style={{ color: 'var(--grape)' }}>
            Lead magnets
          </Link>
        </p>
      </div>

      {subscribers.length > 0 && (() => {
        const stats = computePipelineStats(subscribers);

        const statCardProps = (filter: StatFilter) => ({
          className: `${styles.statCard}${activeFilter === filter ? ` ${styles.statCardActive}` : ''}`,
          role: 'button' as const,
          tabIndex: 0,
          onClick: () => {
            setActiveFilter(prev => prev === filter ? null : filter);
            setTypeFilter(null);
          },
          onKeyDown: (e: React.KeyboardEvent) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setActiveFilter(prev => prev === filter ? null : filter);
              setTypeFilter(null);
            }
          },
        });

        return (
          <>
            <div className={styles.statsGrid}>
              <div {...statCardProps('active')}>
                <div className={styles.statValue}>{stats.active}</div>
                <div className={styles.statLabel}>Active</div>
              </div>
              <div {...statCardProps('inWelcome')}>
                <div className={styles.statValue}>{stats.inWelcome}</div>
                <div className={styles.statLabel}>In welcome series</div>
              </div>
              <div {...statCardProps('receivingNewsletters')}>
                <div className={styles.statValue}>{stats.receivingNewsletters}</div>
                <div className={styles.statLabel}>Receiving newsletters</div>
              </div>
              <div {...statCardProps('unsubscribed')}>
                <div className={styles.statValue}>{stats.unsubscribed}</div>
                <div className={styles.statLabel}>Unsubscribed</div>
              </div>
              <div {...statCardProps('bouncedComplained')}>
                <div className={styles.statValue}>{stats.bouncedComplained}</div>
                <div className={styles.statLabel}>Bounced / complained</div>
              </div>
              <div {...statCardProps('last7Days')}>
                <div className={styles.statValue}>{stats.last7Days}</div>
                <div className={styles.statLabel}>Last 7 days</div>
              </div>
              <div {...statCardProps('last30Days')}>
                <div className={styles.statValue}>{stats.last30Days}</div>
                <div className={styles.statLabel}>Last 30 days</div>
              </div>
              <div {...statCardProps('emailEngagement')}>
                <div className={styles.statValue}>{emailStats ? emailStats.totals.opened : '\u2014'}</div>
                <div className={styles.statLabel}>Email opens</div>
              </div>
              <div {...statCardProps('cyclesSoon')}>
                <div className={styles.statValue}>{stats.cyclesSoon}</div>
                <div className={styles.statLabel}>{FILTER_LABELS.cyclesSoon}</div>
              </div>
            </div>

            {activeFilter && <DetailPanel
              filter={activeFilter}
              filtered={activeFilter === 'active' && typeFilter
                ? subscribers.filter(s => STAT_FILTERS.active(s, now))
                : filteredSubscribers}
              total={subscribers.length}
              onClose={() => { setActiveFilter(null); setTypeFilter(null); }}
              activeTypeFilter={typeFilter}
              onTypeClick={(typeName) => setTypeFilter(prev => prev === typeName ? null : typeName)}
              unsubFromMap={unsubFromMap}
              emailStats={emailStats}
            />}
          </>
        );
      })()}

      {subscribers.length === 0 ? (
        <div className={styles.empty}>No registrations yet</div>
      ) : (
        <table className={styles.table}>
          <thead>
            <tr>
              <th style={{ width: '2rem' }}></th>
              <th onClick={() => handleSort('name')} style={{ cursor: 'pointer', whiteSpace: 'nowrap' }}>
                Name<span style={{ display: 'inline-block', width: '1em', textAlign: 'center' }}>
                  {sortColumn === 'name' ? (sortDirection === 'asc' ? <ArrowUp size={12} aria-label="ascending" /> : <ArrowDown size={12} aria-label="descending" />) : ''}
                </span>
              </th>
              <th onClick={() => handleSort('email')} style={{ cursor: 'pointer', whiteSpace: 'nowrap' }}>
                Email<span style={{ display: 'inline-block', width: '1em', textAlign: 'center' }}>
                  {sortColumn === 'email' ? (sortDirection === 'asc' ? <ArrowUp size={12} aria-label="ascending" /> : <ArrowDown size={12} aria-label="descending" />) : ''}
                </span>
              </th>
              <th onClick={() => handleSort('profile')} style={{ cursor: 'pointer', whiteSpace: 'nowrap' }}>
                Profile<span style={{ display: 'inline-block', width: '1em', textAlign: 'center' }}>
                  {sortColumn === 'profile' ? (sortDirection === 'asc' ? <ArrowUp size={12} aria-label="ascending" /> : <ArrowDown size={12} aria-label="descending" />) : ''}
                </span>
              </th>
              <th onClick={() => handleSort('authority')} style={{ cursor: 'pointer', whiteSpace: 'nowrap' }}>
                Authority<span style={{ display: 'inline-block', width: '1em', textAlign: 'center' }}>
                  {sortColumn === 'authority' ? (sortDirection === 'asc' ? <ArrowUp size={12} aria-label="ascending" /> : <ArrowDown size={12} aria-label="descending" />) : ''}
                </span>
              </th>
              <th onClick={() => handleSort('type')} style={{ cursor: 'pointer', whiteSpace: 'nowrap' }}>
                Type<span style={{ display: 'inline-block', width: '1em', textAlign: 'center' }}>
                  {sortColumn === 'type' ? (sortDirection === 'asc' ? <ArrowUp size={12} aria-label="ascending" /> : <ArrowDown size={12} aria-label="descending" />) : ''}
                </span>
              </th>
              <th onClick={() => handleSort('split')} style={{ cursor: 'pointer', whiteSpace: 'nowrap' }}>
                Split<span style={{ display: 'inline-block', width: '1em', textAlign: 'center' }}>
                  {sortColumn === 'split' ? (sortDirection === 'asc' ? <ArrowUp size={12} aria-label="ascending" /> : <ArrowDown size={12} aria-label="descending" />) : ''}
                </span>
              </th>
              <th onClick={() => handleSort('centers')} style={{ textAlign: 'center', cursor: 'pointer', whiteSpace: 'nowrap' }} title="Defined centers">
                Centers<span style={{ display: 'inline-block', width: '1em', textAlign: 'center' }}>
                  {sortColumn === 'centers' ? (sortDirection === 'asc' ? <ArrowUp size={12} aria-label="ascending" /> : <ArrowDown size={12} aria-label="descending" />) : ''}
                </span>
              </th>
              <th onClick={() => handleSort('shadow')} style={{ cursor: 'pointer', whiteSpace: 'nowrap' }}>
                #1 Shadow<span style={{ display: 'inline-block', width: '1em', textAlign: 'center' }}>
                  {sortColumn === 'shadow' ? (sortDirection === 'asc' ? <ArrowUp size={12} aria-label="ascending" /> : <ArrowDown size={12} aria-label="descending" />) : ''}
                </span>
              </th>
              <th onClick={() => handleSort('nextEmail')} style={{ textAlign: 'center', cursor: 'pointer', whiteSpace: 'nowrap' }}>
                Email<span style={{ display: 'inline-block', width: '1em', textAlign: 'center' }}>
                  {sortColumn === 'nextEmail' ? (sortDirection === 'asc' ? <ArrowUp size={12} aria-label="ascending" /> : <ArrowDown size={12} aria-label="descending" />) : ''}
                </span>
              </th>
              <th onClick={() => handleSort('status')} style={{ textAlign: 'center', width: '4rem', cursor: 'pointer', whiteSpace: 'nowrap' }}>
                Status<span style={{ display: 'inline-block', width: '1em', textAlign: 'center' }}>
                  {sortColumn === 'status' ? (sortDirection === 'asc' ? <ArrowUp size={12} aria-label="ascending" /> : <ArrowDown size={12} aria-label="descending" />) : ''}
                </span>
              </th>
              <th onClick={() => handleSort('created')} style={{ cursor: 'pointer', whiteSpace: 'nowrap' }}>
                Created<span style={{ display: 'inline-block', width: '1em', textAlign: 'center' }}>
                  {sortColumn === 'created' ? (sortDirection === 'asc' ? <ArrowUp size={12} aria-label="ascending" /> : <ArrowDown size={12} aria-label="descending" />) : ''}
                </span>
              </th>
              <th onClick={() => handleSort('lastActive')} style={{ cursor: 'pointer', whiteSpace: 'nowrap' }}>
                Active<span style={{ display: 'inline-block', width: '1em', textAlign: 'center' }}>
                  {sortColumn === 'lastActive' ? (sortDirection === 'asc' ? <ArrowUp size={12} aria-label="ascending" /> : <ArrowDown size={12} aria-label="descending" />) : ''}
                </span>
              </th>
            </tr>
          </thead>
          <tbody>
            {sortedSubscribers.map((subscriber) => {
              const engagement = getEngagementLabel(engagementMap[subscriber.id], subscribersFetchedAt);
              return (
              <tr
                key={subscriber.id}
                onClick={() => handleRowClick(subscriber.id)}
              >
                <td style={{ padding: '0.5rem', textAlign: 'center' }}>
                  <div style={{ display: 'flex', gap: '4px', alignItems: 'center', justifyContent: 'center' }}>
                    {subscriber.chart?.chart && (
                        <button
                          onClick={(e) => handleViewChart(subscriber.chart.chart, e)}
                          style={{
                            background: 'none',
                            border: 'none',
                            cursor: 'pointer',
                            padding: '4px',
                            display: 'flex',
                            alignItems: 'center',
                            opacity: 0.6
                          }}
                          title="View chart"
                        >
                          <Eye size={16} aria-hidden="true" />
                        </button>
                    )}
                    {subscriber.chart?.chart && (
                        <a
                          href={attractClientsHref(subscriber.id)}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          title={attractTitles[subscriber.id]}
                          aria-label={`Attract clients page for ${subscriber.first_name}`}
                          style={{ padding: '4px', display: 'flex', alignItems: 'center', opacity: 0.6, color: 'inherit' }}
                        >
                          <Magnet size={16} aria-hidden="true" />
                        </a>
                    )}
                    {freshCharts[subscriber.id] ? (
                      <button
                        onClick={(e) => handleSaveChart(subscriber.id, e)}
                        disabled={saving === subscriber.id}
                        style={{
                          background: 'none',
                          border: 'none',
                          cursor: saving === subscriber.id ? 'wait' : 'pointer',
                          padding: '4px',
                          display: 'flex',
                          alignItems: 'center',
                          opacity: saving === subscriber.id ? 0.3 : 0.6,
                          color: '#6A4BD6',
                        }}
                        title="Save refreshed chart"
                      >
                        <Save size={16} aria-hidden="true" />
                      </button>
                    ) : (
                      <button
                        onClick={(e) => handleRefreshChart(subscriber.id, e)}
                        disabled={refreshing === subscriber.id}
                        style={{
                          background: 'none',
                          border: 'none',
                          cursor: refreshing === subscriber.id ? 'wait' : 'pointer',
                          padding: '4px',
                          display: 'flex',
                          alignItems: 'center',
                          opacity: refreshing === subscriber.id ? 0.3 : 0.6
                        }}
                        title="Refresh chart from server"
                      >
                        <RefreshCw size={16} aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </td>
                <td>
                  {subscriber.first_name}{' '}
                  {subscriber.last_name ? subscriber.last_name : ''}
                </td>
                <td style={{ maxWidth: '12rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {subscriber.email}
                    </span>
                    <button
                      onClick={(e) => handleCopyEmail(subscriber.email, e)}
                      style={{
                        background: 'none',
                        border: 'none',
                        cursor: 'pointer',
                        padding: '2px',
                        opacity: 0.6,
                        flexShrink: 0,
                        display: 'flex',
                        alignItems: 'center'
                      }}
                      title={copiedEmail === subscriber.email ? 'Copied!' : 'Copy email'}
                    >
                      {copiedEmail === subscriber.email ? (
                        <Check size={14} aria-hidden="true" />
                      ) : (
                        <Copy size={14} aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </td>
                <td>
                  {subscriber.chart?.chart.profile
                    ? `${String(subscriber.chart.chart.profile)[0]}/${String(subscriber.chart.chart.profile)[1]}`
                    : '—'}
                </td>
                <td>
                  {subscriber.chart?.chart.authority !== undefined
                    ? innerAuthorityTypes[subscriber.chart.chart.authority]
                    : '—'}
                </td>
                <td style={{ whiteSpace: 'nowrap' }}>
                  {subscriber.chart
                    ? careerDesigns[subscriber.chart.chart.type]
                    : '-'}
                  {subscriber.chart?.chart.type === 4 && (
                    <>{' '}<a href={`/see-your-design/${subscriber.id}/lunar-cycle`} title="Lunar cycle" style={{ verticalAlign: 'middle', textDecoration: 'none' }}><Moon size={14} aria-hidden="true" /></a></>
                  )}
                </td>
                <td>{getSplitLabel(subscriber)}</td>
                <td style={{ textAlign: 'center' }}>{getDefinedCenterCount(subscriber) ?? '—'}</td>
                <td>{getFirstShadowLabel(subscriber)}</td>
                <td className={styles.nextEmail}>
                  {getNextEmailLabel(subscriber)}
                </td>
                <td className={subscriber.email_status === 'active' ? styles.statusOk : styles.statusBad}>
                  {subscriber.email_status === 'active' ? (
                    '✓'
                  ) : (
                    <span title={subscriber.email_status}>✗</span>
                  )}
                </td>
                <td>{formatDate(subscriber.created_at)}</td>
                <td className={engagement.stale ? styles.engagementStale : undefined}>
                  {engagement.label}
                  {engagement.opens > 0 && <span className={styles.engagementDot} title={`${engagement.opens} open${engagement.opens !== 1 ? 's' : ''}`}>{'\u00A0\u25CF'}</span>}
                  {engagement.clicks > 0 && <span className={styles.engagementClick} title={`${engagement.clicks} click${engagement.clicks !== 1 ? 's' : ''}`}>{'\u00A0\u2197'}</span>}
                </td>
              </tr>
              );
            })}
          </tbody>
        </table>
      )}

      {lightboxChart && (
        <ChartLightbox chart={lightboxChart} onClose={closeLightbox} />
      )}
    </div>
  );
}
