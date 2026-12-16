import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

vi.mock('@/lib/db', () => ({ setAustinLocal: vi.fn() }));

import { setAustinLocal } from '@/lib/db';
import { POST } from '@/app/api/subscribers/[id]/austin/route';

const ID = '11111111-1111-4111-8111-111111111111';

function post(id: string, body: unknown) {
  return POST(
    new NextRequest(`http://localhost/api/subscribers/${id}/austin`, { method: 'POST', body: JSON.stringify(body) }),
    { params: Promise.resolve({ id }) },
  );
}

// The reader's own answer on the Austin page; the latest answer wins.
describe('POST /api/subscribers/[id]/austin', () => {
  beforeEach(() => {
    vi.mocked(setAustinLocal).mockReset().mockResolvedValue(true);
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  it('saves "in Austin"', async () => {
    const res = await post(ID, { local: true });
    expect(res.status).toBe(200);
    expect(setAustinLocal).toHaveBeenCalledWith(ID, true);
  });

  it('saves "not in Austin"', async () => {
    const res = await post(ID, { local: false });
    expect(res.status).toBe(200);
    expect(setAustinLocal).toHaveBeenCalledWith(ID, false);
  });

  it('refuses an answer that is not true or false', async () => {
    for (const body of [{}, { local: 'yes' }, null]) {
      expect((await post(ID, body)).status).toBe(400);
    }
    expect(setAustinLocal).not.toHaveBeenCalled();
  });

  it('refuses a malformed id', async () => {
    expect((await post('nope', { local: true })).status).toBe(400);
    expect(setAustinLocal).not.toHaveBeenCalled();
  });

  it('is 404 for an unknown subscriber, so the page can say so', async () => {
    vi.mocked(setAustinLocal).mockResolvedValue(false);
    expect((await post(ID, { local: true })).status).toBe(404);
  });

  it('is 500 and logs when saving fails', async () => {
    vi.mocked(setAustinLocal).mockRejectedValue(new Error('db down'));
    expect((await post(ID, { local: true })).status).toBe(500);
    expect(console.error).toHaveBeenCalled();
  });
});
