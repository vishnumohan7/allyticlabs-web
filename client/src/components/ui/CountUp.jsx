import { useEffect, useRef, useState } from 'react';
import { onceInViewport } from '@/lib/viewport';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { isHydrating } from '@/app/hydration';

/** Counts from 0 to `to` with an ease-out curve when scrolled into view. Writes to the DOM directly. */
export function CountUp({ to, duration = 1600 }) {
  const ref = useRef(null);
  const reduce = useReducedMotion();
  // Server HTML shows the real number; the browser resets it to 0 only if it will animate.
  const [initial] = useState(() => (isHydrating() ? to : 0));

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    let frame = 0;
    const r = el.getBoundingClientRect();
    if (el.textContent !== '0' && r.top < window.innerHeight && r.bottom > 0) return undefined; // already showing, on screen
    el.textContent = '0';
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
      <span ref={ref} aria-hidden="true">{initial}</span>
      <span className="sr-only">{to}</span>
    </>
  );
}
