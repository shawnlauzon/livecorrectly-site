'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import styles from '../admin.module.css';
import { getAdminPassword } from '@/lib/admin-client-auth';
import { LeadMagnetsList } from './lead-magnets-list';

/** Lead magnets: personalized pages at their own address, written in the editor. */
export default function AdminLeadMagnetsPage() {
  const router = useRouter();

  useEffect(() => {
    if (!getAdminPassword()) router.push('/admin');
  }, [router]);

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <h1 className={styles.title}>Lead magnets</h1>
        <p className={styles.subtitle}>
          Personalized pages at their own address.{' '}
          <Link href="/admin" style={{ color: 'var(--grape)' }}>
            Back to subscribers
          </Link>
        </p>
      </div>
      <LeadMagnetsList />
    </div>
  );
}
