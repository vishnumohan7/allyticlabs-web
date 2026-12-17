import { useEffect, useRef, useState } from 'react';
import { onceInViewport } from '@/lib/viewport';

/**
 * Returns [ref, inView]. `inView` flips to true the first time the element is visible and stays true.
 * Kept in React state (not a classList toggle) so re-renders never wipe the "in" class.
 */
export function useInView(threshold = 0.12) {
  const ref = useRef(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || inView) return undefined;
    return onceInViewport(el, () => setInView(true), threshold);
  }, [inView, threshold]);

  return [ref, inView];
}
