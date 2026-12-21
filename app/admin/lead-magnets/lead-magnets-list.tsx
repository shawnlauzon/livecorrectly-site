'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import styles from '../admin.module.css';
import { leadMagnetAdminHref } from '@/lib/newsletter/lead-magnet';
import { getAdminPassword } from '@/lib/admin-client-auth';

interface LeadMagnetInfo {
  number: number;
  title: string;
  slug: string | null;
  updatedAt: string;
}

function formatEdited(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

const buttonStyle = {
  fontFamily: 'var(--body)',
  fontSize: '0.75rem',
  fontWeight: 600,
  padding: '6px 16px',
  background: 'var(--action)',
  color: '#fff',
  border: 'none',
  borderRadius: '4px',
} as const;

/**
 * The lead magnets: "New lead magnet" and the list. Each opens in the editor
 * at its own admin address; they're never sent, so there's nothing to
 * schedule or reorder here.
 */
export function LeadMagnetsList() {
  const router = useRouter();
  const [leadMagnets, setLeadMagnets] = useState<LeadMagnetInfo[] | null>(null);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchLeadMagnets = useCallback(async () => {
    const pwd = getAdminPassword();
    if (!pwd) return;
    try {
      const res = await fetch('/api/admin/lead-magnets', {
        headers: { Authorization: `Bearer ${pwd}` },
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? `HTTP ${res.status}`);
        return;
      }
      setLeadMagnets(data.leadMagnets);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load lead magnets');
    }
  }, []);

  useEffect(() => {
    void (async () => { await fetchLeadMagnets(); })();
  }, [fetchLeadMagnets]);

  const handleCreate = async () => {
    const pwd = getAdminPassword();
    if (!pwd) return;
    setCreating(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/lead-magnets', {
        method: 'POST',
        headers: { Authorization: `Bearer ${pwd}` },
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? `HTTP ${res.status}`);
        return;
      }
      router.push(leadMagnetAdminHref(data.number));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create');
    } finally {
      setCreating(false);
    }
  };

  return (
    <section>
      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '0.75rem' }}>
        <button
          onClick={handleCreate}
          disabled={creating}
          style={{ ...buttonStyle, cursor: creating ? 'wait' : 'pointer', opacity: creating ? 0.6 : 1 }}
        >
          New lead magnet
        </button>
      </div>

      {error && (
        <p style={{ fontFamily: 'var(--body)', fontSize: '0.875rem', color: 'var(--plum)', margin: '0 0 0.75rem' }}>
          Error: {error}
        </p>
      )}

      {leadMagnets && leadMagnets.length > 0 && (
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Title</th>
              <th>Address</th>
              <th style={{ width: '10rem' }}>Last edited</th>
            </tr>
          </thead>
          <tbody>
            {leadMagnets.map(lm => (
              <tr key={lm.number}>
                <td>
                  <Link href={leadMagnetAdminHref(lm.number)} style={{ color: 'var(--action)' }}>
                    {lm.title}
                  </Link>
                </td>
                <td>
                  {lm.slug ? (
                    <a href={`/${lm.slug}`} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--action)' }}>
                      /{lm.slug}
                    </a>
                  ) : (
                    <span style={{ color: 'var(--ink-soft)' }}>No address yet</span>
                  )}
                </td>
                <td>{formatEdited(lm.updatedAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {leadMagnets && leadMagnets.length === 0 && (
        <div className={styles.empty}>No lead magnets yet</div>
      )}
    </section>
  );
}
