import { useEffect, useRef, useState } from 'react';
import { onceInViewport } from '@/lib/viewport';
import { isHydrating } from '@/app/hydration';

const onScreen = (el) => {
  const r = el.getBoundingClientRect();
  return r.top < window.innerHeight && r.bottom > 0;
};

/**
 * Returns [ref, state] for scroll-triggered entrance animations:
 * - 'static': rendered visible, no animation (server render, and server HTML already on screen
 *   when the page hydrates; hiding it then would flash, and delay the page's largest paint)
 * - 'hidden': waiting to scroll into view
 * - 'in': has entered the viewport (stays 'in')
 * Kept in React state (not a classList toggle) so re-renders never wipe the classes.
 */
export function useInView(threshold = 0.12) {
  const ref = useRef(null);
  const [state, setState] = useState(() => (isHydrating() ? 'static' : 'hidden'));

  useEffect(() => {
    const el = ref.current;
    if (!el || state === 'in') return undefined;
    if (state === 'static') {
      // Hydrated from server HTML: only content that is still off-screen gets the animation.
      if (!onScreen(el)) setState('hidden');
      return undefined;
    }
    return onceInViewport(el, () => setState('in'), threshold);
  }, [state, threshold]);

  return [ref, state];
}
