import { describe, it, expect, vi } from 'vitest';
import fakeResponse from '@/public/fake-mmi-response.json';
import { resolveLeadMagnetReader } from '@/lib/newsletter/lead-magnet-reader';
import type { Subscriber } from '@/lib/types/subscriber';
import type { ChartRecord } from '@/lib/types/chart';

const LINK_ID = '11111111-1111-4111-8111-111111111111';
const COOKIE_ID = '22222222-2222-4222-8222-222222222222';

function subscriber(overrides: Partial<Subscriber> = {}): Subscriber {
  return {
    id: LINK_ID,
    first_name: 'Ada',
    last_name: 'Lovelace',
    email_status: 'active',
    chart: fakeResponse as unknown as ChartRecord,
    ...overrides,
  } as Subscriber;
}

function store(...subs: Subscriber[]) {
  return async (id: string) => subs.find((s) => s.id === id) ?? null;
}

describe('resolveLeadMagnetReader', () => {
  it('is null with no id at all', async () => {
    expect(await resolveLeadMagnetReader({ linkId: null, rememberedId: null }, store(subscriber()))).toBeNull();
  });

  it('is null when the subscriber is not found', async () => {
    expect(await resolveLeadMagnetReader({ linkId: LINK_ID, rememberedId: null }, store())).toBeNull();
  });

  it('knows a reader from the link', async () => {
    const reader = await resolveLeadMagnetReader({ linkId: LINK_ID, rememberedId: null }, store(subscriber()));
    expect(reader?.fromLink).toBe(true);
    expect(reader?.subscriber.id).toBe(LINK_ID);
    expect(reader?.chart).toBeDefined();
  });

  it('knows a reader from the cookie', async () => {
    const reader = await resolveLeadMagnetReader(
      { linkId: null, rememberedId: COOKIE_ID },
      store(subscriber({ id: COOKIE_ID })),
    );
    expect(reader?.fromLink).toBe(false);
    expect(reader?.subscriber.id).toBe(COOKIE_ID);
  });

  it('link wins over remembered', async () => {
    const reader = await resolveLeadMagnetReader(
      { linkId: LINK_ID, rememberedId: COOKIE_ID },
      store(subscriber(), subscriber({ id: COOKIE_ID, first_name: 'Grace' })),
    );
    expect(reader?.subscriber.id).toBe(LINK_ID);
    expect(reader?.fromLink).toBe(true);
  });

  it('does not fall back to the cookie when the link id is unknown', async () => {
    const reader = await resolveLeadMagnetReader(
      { linkId: LINK_ID, rememberedId: COOKIE_ID },
      store(subscriber({ id: COOKIE_ID })),
    );
    expect(reader).toBeNull();
  });

  it('name is first and last', async () => {
    const reader = await resolveLeadMagnetReader({ linkId: LINK_ID, rememberedId: null }, store(subscriber()));
    expect(reader?.name).toBe('Ada Lovelace');
  });

  it('no last name → first name only', async () => {
    const reader = await resolveLeadMagnetReader(
      { linkId: LINK_ID, rememberedId: null },
      store(subscriber({ last_name: null })),
    );
    expect(reader?.name).toBe('Ada');
  });

  it('no chart → null', async () => {
    const sub = subscriber({ chart: null as unknown as ChartRecord });
    expect(await resolveLeadMagnetReader({ linkId: LINK_ID, rememberedId: null }, store(sub))).toBeNull();
  });

  it.each(['bounced', 'complained'] as const)('%s via cookie → null', async (status) => {
    const sub = subscriber({ id: COOKIE_ID, email_status: status });
    expect(await resolveLeadMagnetReader({ linkId: null, rememberedId: COOKIE_ID }, store(sub))).toBeNull();
  });

  it.each(['bounced', 'complained'] as const)('%s via link → reader', async (status) => {
    const sub = subscriber({ email_status: status });
    const reader = await resolveLeadMagnetReader({ linkId: LINK_ID, rememberedId: null }, store(sub));
    expect(reader?.subscriber.id).toBe(LINK_ID);
  });

  it('unsubscribed via cookie is still known', async () => {
    const sub = subscriber({ id: COOKIE_ID, email_status: 'unsubscribed' });
    expect(await resolveLeadMagnetReader({ linkId: null, rememberedId: COOKIE_ID }, store(sub))).not.toBeNull();
  });

  it('a stored chart that cannot be read → null, and logged', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const sub = subscriber({ chart: {} as ChartRecord });
    expect(await resolveLeadMagnetReader({ linkId: LINK_ID, rememberedId: null }, store(sub))).toBeNull();
    expect(error).toHaveBeenCalled();
    error.mockRestore();
  });
});
