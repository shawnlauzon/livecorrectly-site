import { NextRequest, NextResponse } from 'next/server';
import { checkAdminPassword } from '@/lib/admin-auth';
import { loadAllNewsletterIssues } from '@/lib/newsletter/loader';
import { WELCOME_SERIES_LENGTH } from '@/lib/email/welcome';

/**
 * GET /api/admin/newsletters/issues
 *
 * Lightweight endpoint returning every newsletter issue's number, subject,
 * one-off flag and web slug. Used on demand by the editor's pickers: the
 * conditional node's newsletter condition and the link box's "Link to an
 * issue" list.
 */
export async function GET(request: NextRequest) {
  const authHeader = request.headers.get('authorization');
  if (!authHeader) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const password = authHeader.replace('Bearer ', '');
  if (!checkAdminPassword(password)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const all = await loadAllNewsletterIssues();
  const issues: { number: number; subject: string; oneOff: boolean; slug: string | null }[] = [];

  for (const [num, raw] of all) {
    if (num <= WELCOME_SERIES_LENGTH) continue;
    issues.push({ number: num, subject: raw.subject, oneOff: raw.oneOff, slug: raw.slug });
  }

  issues.sort((a, b) => a.number - b.number);

  return NextResponse.json({ issues });
}
