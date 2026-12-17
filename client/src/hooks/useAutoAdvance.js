import { useEffect, useState } from 'react';
import { useReducedMotion } from './useReducedMotion';

/**
 * Index that advances every `interval` ms. Paused when reduced motion is on; while the tab is
 * hidden it holds the current slide and re-arms. Any manual `setIndex` restarts the timer.
 */
export function useAutoAdvance(count, interval) {
  const [index, setIndex] = useState(0);
  const [rearm, setRearm] = useState(0);
  const reduce = useReducedMotion();

  useEffect(() => {
    if (reduce || count < 2) return undefined;
    const id = setTimeout(() => {
      if (document.visibilityState === 'visible') setIndex((i) => (i + 1) % count);
      else setRearm((n) => n + 1);
    }, interval);
    return () => clearTimeout(id);
  }, [index, rearm, count, interval, reduce]);

  return [index, setIndex];
}
