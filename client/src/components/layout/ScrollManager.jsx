import { useEffect, useLayoutEffect, useRef } from 'react';
import { useLocation, useNavigationType } from 'react-router';

/**
 * Scroll behaviour for client-side navigation:
 *  - back/forward restores the previous scroll position
 *  - links with a #hash scroll to that element (smoothly when staying on the same page)
 *  - new pages start at the top
 */
export function ScrollManager() {
  const location = useLocation();
  const navType = useNavigationType();
  const positions = useRef(new Map());
  const prevPath = useRef(null);

  useEffect(() => {
    if ('scrollRestoration' in window.history) window.history.scrollRestoration = 'manual';
  }, []);

  // Remember the scroll position for the current history entry.
  useEffect(() => {
    const key = location.key;
    const save = () => positions.current.set(key, window.scrollY);
    window.addEventListener('scroll', save, { passive: true });
    return () => window.removeEventListener('scroll', save);
  }, [location.key]);

  useLayoutEffect(() => {
    const samePage = prevPath.current === location.pathname;
    prevPath.current = location.pathname;

    if (navType === 'POP') {
      const y = positions.current.get(location.key);
      if (y != null) {
        window.scrollTo({ top: y, behavior: 'instant' });
        return;
      }
    }
    if (location.hash) {
      const el = document.getElementById(decodeURIComponent(location.hash.slice(1)));
      if (el) {
        // CSS `scroll-behavior` (and prefers-reduced-motion) decides smoothness for same-page jumps.
        el.scrollIntoView(samePage ? { block: 'start' } : { block: 'start', behavior: 'instant' });
        return;
      }
    }
    if (!samePage) window.scrollTo({ top: 0, behavior: 'instant' });
  }, [location, navType]);

  return null;
}
