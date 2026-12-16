'use client';

import { useCallback, useEffect, useState } from 'react';

/** The Keyboard Lock API (Chrome, Edge); not in TypeScript's DOM types. */
type KeyboardLock = { lock(keys: string[]): Promise<void>; unlock(): void };
const keyboardLock = () => (navigator as Navigator & { keyboard?: KeyboardLock }).keyboard;

/**
 * Full-screen editing: the email body and the preview cover the whole
 * screen, with the browser itself in full screen (no tabs or toolbar).
 *
 * Esc: browsers normally keep Esc to leave full screen, and the page never
 * sees it. Where Keyboard Lock exists (Chrome, Edge) we take Esc, so a quick
 * Esc reaches the page: it closes an editor menu if one is open (the slash
 * menu and link form call preventDefault), otherwise it leaves. Holding Esc
 * still leaves, the browser's own way out. Elsewhere (Safari, Firefox) Esc
 * always leaves, and we follow the browser out of full screen.
 */
export function useFocusMode() {
  const [active, setActive] = useState(false);

  const enter = useCallback(() => {
    setActive(true);
    const root = document.documentElement;
    if (document.fullscreenElement || !root.requestFullscreen) return;
    // Must run in the click itself: browsers only allow full screen from a user action.
    root.requestFullscreen()
      .then(() => keyboardLock()?.lock(['Escape']))
      .catch((err: unknown) => {
        // The browser refused (e.g. a permissions policy). The mode still
        // covers the page, just with the browser's tabs showing.
        console.warn('Full screen unavailable:', err);
      });
  }, []);

  const exit = useCallback(() => setActive(false), []);

  useEffect(() => {
    if (!active) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented) setActive(false);
    };
    // The browser left full screen on its own (held Esc, or Esc without Keyboard Lock)
    const onFullscreenChange = () => {
      if (!document.fullscreenElement) setActive(false);
    };
    // The page behind keeps its own scroll position and doesn't scroll.
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('fullscreenchange', onFullscreenChange);
      document.body.style.overflow = overflow;
      keyboardLock()?.unlock();
      if (document.fullscreenElement) {
        document.exitFullscreen().catch((err: unknown) => {
          // Already leaving (e.g. the browser beat us to it): nothing to undo.
          console.warn('Leaving full screen failed:', err);
        });
      }
    };
  }, [active]);

  return { active, enter, exit };
}
