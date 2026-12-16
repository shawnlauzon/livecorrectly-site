'use client';

import { useSyncExternalStore } from 'react';
import { PenLine } from 'lucide-react';
import Link from 'next/link';
import { getAdminPassword } from '@/lib/admin-client-auth';
import styles from './AdminEditLink.module.css';

interface AdminEditLinkProps {
  href: string;
}

function subscribe(onChange: () => void) {
  window.addEventListener('storage', onChange);
  return () => window.removeEventListener('storage', onChange);
}

/**
 * Edit (pencil) link into /admin, shown only when an admin password is stored
 * in this browser. Presence is enough — it's a shortcut, and the editor itself
 * enforces auth on every API call. Renders nothing on the server so the static
 * page is identical for every visitor.
 */
export default function AdminEditLink({ href }: AdminEditLinkProps) {
  const isAdmin = useSyncExternalStore(
    subscribe,
    () => getAdminPassword() !== null,
    () => false,
  );

  if (!isAdmin) return null;

  return (
    <Link href={href} className={styles.edit} aria-label="Edit" title="Edit">
      <PenLine size={18} className={styles.icon} aria-hidden="true" />
    </Link>
  );
}
