import { useEffect, useRef } from 'react';
import { onceInViewport } from '@/lib/viewport';
import { useReducedMotion } from '@/hooks/useReducedMotion';

/** Counts from 0 to `to` with an ease-out curve when scrolled into view. Writes to the DOM directly. */
export function CountUp({ to, duration = 1600 }) {
  const ref = useRef(null);
  const reduce = useReducedMotion();

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    let frame = 0;
    const stop = onceInViewport(el, () => {
      const d = reduce ? 1 : duration;
      const t0 = performance.now();
      const step = (t) => {
        const p = Math.min(1, (t - t0) / d);
        el.textContent = String(Math.round(to * (1 - (1 - p) ** 3)));
        if (p < 1) frame = requestAnimationFrame(step);
      };
      frame = requestAnimationFrame(step);
    }, 0.6);
    return () => {
      stop();
      cancelAnimationFrame(frame);
    };
  }, [to, duration, reduce]);

  // Real value for screen readers; the animated digits are visual only.
  return (
    <>
      <span ref={ref} aria-hidden="true">0</span>
      <span className="sr-only">{to}</span>
    </>
  );
}
