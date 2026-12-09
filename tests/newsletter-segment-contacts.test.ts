import { describe, it, expect, vi } from 'vitest';

const contactsList = vi.fn();
vi.mock('../lib/resend/contacts', () => ({
  getResendClient: () => ({ contacts: { list: contactsList } }),
}));
vi.mock('../lib/db', () => ({ deleteNewsletterSegment: vi.fn() }));

import { listSegmentContacts } from '../lib/newsletter/segments';

const contact = (email: string, unsubscribed = false) =>
  ({ id: email, email, first_name: email, last_name: null, unsubscribed });

describe('listSegmentContacts', () => {
  it('leaves out contacts who unsubscribed, bounced or were suppressed after joining', async () => {
    contactsList.mockResolvedValueOnce({
      data: { data: [contact('a@x.com'), contact('gone@x.com', true), contact('b@x.com')], has_more: false },
      error: null,
    });
    const contacts = await listSegmentContacts('seg');
    expect(contacts.map(c => c.email)).toEqual(['a@x.com', 'b@x.com']);
  });

  it('pages past an unsubscribed contact at the end of a page', async () => {
    contactsList
      .mockResolvedValueOnce({ data: { data: [contact('a@x.com'), contact('gone@x.com', true)], has_more: true }, error: null })
      .mockResolvedValueOnce({ data: { data: [contact('b@x.com')], has_more: false }, error: null });
    const contacts = await listSegmentContacts('seg');
    expect(contacts.map(c => c.email)).toEqual(['a@x.com', 'b@x.com']);
    expect(contactsList).toHaveBeenLastCalledWith({ segmentId: 'seg', limit: 100, after: 'gone@x.com' });
  });
});
