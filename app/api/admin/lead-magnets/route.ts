import { NextRequest, NextResponse } from 'next/server';
import { checkAdminPassword } from '@/lib/admin-auth';
import { createLeadMagnet, getLeadMagnets } from '@/lib/db';

/** Lead magnets belong to the one publication, like newsletter issues. */
const PUBLICATION_ID = 1;

function unauthorized(request: NextRequest): NextResponse | null {
  const authHeader = request.headers.get('authorization');
  if (!authHeader || !checkAdminPassword(authHeader.replace('Bearer ', ''))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  return null;
}

/**
 * GET /api/admin/lead-magnets
 *
 * The publication's lead magnets, for the list on its admin page.
 * Returns: { leadMagnets: Array<{ number, title, slug, updatedAt }> }
 *
 * Auth: Bearer <ADMIN_PASSWORD>
 */
export async function GET(request: NextRequest) {
  const denied = unauthorized(request);
  if (denied) return denied;

  try {
    const leadMagnets = await getLeadMagnets(PUBLICATION_ID);
    return NextResponse.json({
      leadMagnets: leadMagnets.map(lm => ({
        number: lm.number,
        title: lm.subject,
        slug: lm.slug,
        updatedAt: lm.updatedAt,
      })),
    });
  } catch (error) {
    console.error('[admin/lead-magnets] GET error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

/**
 * POST /api/admin/lead-magnets
 *
 * Create a blank lead magnet; the admin page then opens it in the editor.
 * Returns: { number }
 *
 * Auth: Bearer <ADMIN_PASSWORD>
 */
export async function POST(request: NextRequest) {
  const denied = unauthorized(request);
  if (denied) return denied;

  try {
    const number = await createLeadMagnet(PUBLICATION_ID);
    return NextResponse.json({ number });
  } catch (error) {
    console.error('[admin/lead-magnets] POST error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
