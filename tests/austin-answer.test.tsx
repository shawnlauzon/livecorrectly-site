// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import * as React from 'react';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';

vi.mock('@/lib/analytics', () => ({ track: vi.fn() }));

import { track } from '@/lib/analytics';
import AustinAnswer from '@/app/(public)/austin/AustinAnswer';
import { AUSTIN_COPY } from '@/app/(public)/austin/copy';
import { SOULPRENEURS_EVENTS_URL } from '@/lib/site-url';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const ID = '11111111-1111-4111-8111-111111111111';

describe('AustinAnswer', () => {
  let container: HTMLDivElement;
  let root: Root;
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.mocked(track).mockReset();
    fetchMock = vi.fn(async () => new Response('{"ok":true}'));
    vi.stubGlobal('fetch', fetchMock);
    vi.spyOn(console, 'error').mockImplementation(() => {});
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    act(() => root.render(<AustinAnswer subscriberId={ID} />));
  });
  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  });

  const button = (text: string) =>
    [...container.querySelectorAll('button')].find((b) => b.textContent === text)!;
  const press = async (text: string) => {
    await act(async () => button(text).click());
  };

  it('saves nothing until a button is pressed', () => {
    expect(fetchMock).not.toHaveBeenCalled();
    expect(button(AUSTIN_COPY.yes)).toBeTruthy();
    expect(button(AUSTIN_COPY.no)).toBeTruthy();
  });

  it('"in Austin" saves true, tracks it and links to the events', async () => {
    await press(AUSTIN_COPY.yes);
    expect(fetchMock).toHaveBeenCalledWith(`/api/subscribers/${ID}/austin`, expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({ local: true }),
    }));
    expect(track).toHaveBeenCalledWith('austin_local_answer', { local: true });
    expect(container.textContent).toContain(AUSTIN_COPY.yesThanks);
    expect(container.querySelector(`a[href="${SOULPRENEURS_EVENTS_URL}"]`)).not.toBeNull();
  });

  it('"not in Austin" saves false and says thanks', async () => {
    await press(AUSTIN_COPY.no);
    expect(fetchMock).toHaveBeenCalledWith(`/api/subscribers/${ID}/austin`, expect.objectContaining({
      body: JSON.stringify({ local: false }),
    }));
    expect(track).toHaveBeenCalledWith('austin_local_answer', { local: false });
    expect(container.textContent).toContain(AUSTIN_COPY.noThanks);
    expect(container.querySelector(`a[href="${SOULPRENEURS_EVENTS_URL}"]`)).toBeNull();
  });

  it('on failure: shows an error, keeps the buttons, tracks nothing', async () => {
    fetchMock.mockResolvedValue(new Response('{}', { status: 500 }));
    await press(AUSTIN_COPY.yes);
    expect(container.textContent).toContain(AUSTIN_COPY.error);
    expect(button(AUSTIN_COPY.yes)).toBeTruthy();
    expect(track).not.toHaveBeenCalled();
    expect(console.error).toHaveBeenCalled();
  });
});
