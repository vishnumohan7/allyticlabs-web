import { useRef } from 'react';
import { useScrollFrame } from '@/hooks/useScrollFrame';
import { ICON_PATHS } from '@/components/ui/iconPaths';

const CIRCUMFERENCE = 157.1; // 2πr for r = 25

/** Floating button with a ring that fills as the page scrolls. Updates the DOM directly (no re-renders). */
export function BackToTop() {
  const btn = useRef(null);
  const ring = useRef(null);

  useScrollFrame(() => {
    const y = window.scrollY;
    const max = document.documentElement.scrollHeight - window.innerHeight;
    btn.current?.classList.toggle('show', y > 600);
    if (ring.current) ring.current.style.strokeDashoffset = String(CIRCUMFERENCE * (1 - Math.min(1, max > 0 ? y / max : 0)));
  });

  return (
    <button ref={btn} type="button" className="totop" aria-label="Back to top" onClick={() => window.scrollTo({ top: 0 })}>
      <svg className="ring" width="54" height="54" viewBox="0 0 54 54" aria-hidden="true">
        <circle cx="27" cy="27" r="25" fill="none" stroke="rgba(255,255,255,.15)" strokeWidth="2" />
        <circle ref={ring} cx="27" cy="27" r="25" fill="none" stroke="#EE9479" strokeWidth="2" strokeDasharray={CIRCUMFERENCE} strokeDashoffset={CIRCUMFERENCE} transform="rotate(-90 27 27)" />
      </svg>
      <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={ICON_PATHS.up} />
      </svg>
    </button>
  );
}
