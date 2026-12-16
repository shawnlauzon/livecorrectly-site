'use client';

import { useCallback, useEffect, useState } from 'react';

/**
 * Full-screen editing: the email body and the preview cover the whole
 * screen. Escape leaves, unless something in the editor already used that
 * Escape (the slash menu or a bubble menu closing calls preventDefault).
 */
export function useFocusMode() {
  const [active, setActive] = useState(false);
  const enter = useCallback(() => setActive(true), []);
  const exit = useCallback(() => setActive(false), []);

  useEffect(() => {
    if (!active) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented) setActive(false);
    };
    // The page behind keeps its own scroll position and doesn't scroll.
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = overflow;
    };
  }, [active]);

  return { active, enter, exit };
}
