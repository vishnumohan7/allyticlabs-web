import { useEffect, useRef } from 'react';

/**
 * Runs `onFrame` at most once per animation frame while the page scrolls or resizes (and once on mount).
 * The handler should write to the DOM via refs rather than set React state, to avoid re-rendering on scroll.
 */
export function useScrollFrame(onFrame) {
  const handler = useRef(onFrame);
  useEffect(() => {
    handler.current = onFrame;
  });

  useEffect(() => {
    let frame = 0;
    const tick = () => {
      frame = 0;
      handler.current();
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(tick);
    };
    tick();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, []);
}
