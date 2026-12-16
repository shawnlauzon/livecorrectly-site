'use client';

import { useCallback, useEffect, useState } from 'react';

/**
 * Full-screen editing: the email body and the preview cover the whole
 * screen, with the browser itself in full screen (no tabs or toolbar).
 * "Exit full screen" leaves. If the browser leaves full screen by itself
 * (its own Esc), the mode leaves with it rather than covering a normal window.
 */
export function useFocusMode() {
  const [active, setActive] = useState(false);

  const enter = useCallback(() => {
    setActive(true);
    const root = document.documentElement;
    if (document.fullscreenElement || !root.requestFullscreen) return;
    // Must run in the click itself: browsers only allow full screen from a user action.
    root.requestFullscreen().catch((err: unknown) => {
      // The browser refused (e.g. a permissions policy). The mode still
      // covers the page, just with the browser's tabs showing.
      console.warn('Full screen unavailable:', err);
    });
  }, []);

  const exit = useCallback(() => setActive(false), []);

  useEffect(() => {
    if (!active) return;
    const onFullscreenChange = () => {
      if (!document.fullscreenElement) setActive(false);
    };
    // The page behind keeps its own scroll position and doesn't scroll.
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', onFullscreenChange);
      document.body.style.overflow = overflow;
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
