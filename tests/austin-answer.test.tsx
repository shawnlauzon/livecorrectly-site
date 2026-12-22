// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import * as React from 'react';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';

vi.mock('@/lib/analytics', () => ({ track: vi.fn() }));

import { track } from '@/lib/analytics';
import AustinAnswer from '@/app/(public)/austin/AustinAnswer';
import { AUSTIN_COPY } from '@/app/(public)/austin/copy';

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
    act(() => root.render(<AustinAnswer subscriberId={ID} saved={null} />));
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

  it('promises the email is never given or sold to anyone', () => {
    expect(AUSTIN_COPY.intro).toMatch(/never given or sold/);
  });

  it('saves nothing until a button is pressed', () => {
    expect(fetchMock).not.toHaveBeenCalled();
    expect(button(AUSTIN_COPY.yes)).toBeTruthy();
    expect(button(AUSTIN_COPY.no)).toBeTruthy();
  });

  it('"yes" saves true, tracks it and confirms the Austin emails', async () => {
    await press(AUSTIN_COPY.yes);
    expect(fetchMock).toHaveBeenCalledWith(`/api/subscribers/${ID}/austin`, expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({ local: true }),
    }));
    expect(track).toHaveBeenCalledWith('austin_local_answer', { local: true });
    expect(container.textContent).toContain(AUSTIN_COPY.yesThanks);
    // Consent to Austin emails, not a link to one event series
    expect(container.querySelector('a')).toBeNull();
  });

  it('"not in Austin" saves false and says thanks', async () => {
    await press(AUSTIN_COPY.no);
    expect(fetchMock).toHaveBeenCalledWith(`/api/subscribers/${ID}/austin`, expect.objectContaining({
      body: JSON.stringify({ local: false }),
    }));
    expect(track).toHaveBeenCalledWith('austin_local_answer', { local: false });
    expect(container.textContent).toContain(AUSTIN_COPY.noThanks);
  });

  it('on failure: shows an error, keeps the buttons, tracks nothing', async () => {
    fetchMock.mockResolvedValue(new Response('{}', { status: 500 }));
    await press(AUSTIN_COPY.yes);
    expect(container.textContent).toContain(AUSTIN_COPY.error);
    expect(button(AUSTIN_COPY.yes)).toBeTruthy();
    expect(track).not.toHaveBeenCalled();
    expect(console.error).toHaveBeenCalled();
  });

  it('after answering, offers to change it, and saves the new answer', async () => {
    await press(AUSTIN_COPY.yes);
    await press(AUSTIN_COPY.change);
    await press(AUSTIN_COPY.no);
    expect(fetchMock).toHaveBeenLastCalledWith(`/api/subscribers/${ID}/austin`, expect.objectContaining({
      body: JSON.stringify({ local: false }),
    }));
    expect(container.textContent).toContain(AUSTIN_COPY.noThanks);
  });
});

describe('AustinAnswer with an answer already saved', () => {
  let container: HTMLDivElement;
  let root: Root;
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    fetchMock = vi.fn(async () => new Response('{"ok":true}'));
    vi.stubGlobal('fetch', fetchMock);
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });
  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  });

  const render = (saved: boolean) => act(() => root.render(<AustinAnswer subscriberId={ID} saved={saved} />));
  const buttons = () => [...container.querySelectorAll('button')].map((b) => b.textContent);

  it('shows a saved yes, without the question buttons', () => {
    render(true);
    expect(container.textContent).toContain(AUSTIN_COPY.answeredYes);
    expect(buttons()).toEqual([AUSTIN_COPY.change]);
  });

  it('shows a saved no', () => {
    render(false);
    expect(container.textContent).toContain(AUSTIN_COPY.answeredNo);
  });

  it('"Change my answer" brings the buttons back, saving nothing yet', async () => {
    render(true);
    await act(async () => [...container.querySelectorAll('button')][0].click());
    expect(buttons()).toEqual([AUSTIN_COPY.yes, AUSTIN_COPY.no]);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
