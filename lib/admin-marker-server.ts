import { cookies } from 'next/headers';
import { isAdminRequest } from '@/lib/admin-marker';

/** True when the page is being viewed in the admin browser (see lib/admin-marker.ts). */
export async function isAdminBrowser(): Promise<boolean> {
  return isAdminRequest({ cookies: await cookies() });
}
