// Privacy-friendly analytics: page views and Core Web Vitals go to our own API (/api/metrics).
// No cookies, no storage, no identifiers, no third-party scripts. Visitors with Do Not Track or
// Global Privacy Control switched on send nothing. The admin area is never tracked.
// Production builds only, so local development doesn't fill the numbers.
import { API_BASE } from '@/services/http';

const ENDPOINT = `${API_BASE}/api/metrics`;

const optedOut = () => navigator.doNotTrack === '1' || window.doNotTrack === '1' || navigator.globalPrivacyControl === true;
const tracked = (path) => !path.startsWith('/admin');
const device = () => (window.innerWidth < 768 ? 'mobile' : window.innerWidth < 1024 ? 'tablet' : 'desktop');

function send(payload) {
  // text/plain keeps it a "simple" request (no CORS preflight if the API is on another domain).
  const body = JSON.stringify(payload);
  if (navigator.sendBeacon?.(ENDPOINT, new Blob([body], { type: 'text/plain' }))) return;
  fetch(ENDPOINT, { method: 'POST', body, headers: { 'Content-Type': 'text/plain' }, keepalive: true, credentials: 'omit' }).catch(() => {});
}

/** Field Core Web Vitals for this page load, sent when the page is hidden (tab switch, close, navigation away). */
async function trackVitals() {
  const path = window.location.pathname;
  const deviceType = device();
  const latest = new Map(); // name -> value (CLS and INP update over the page's lifetime)
  const { onCLS, onFCP, onINP, onLCP, onTTFB } = await import('web-vitals');
  for (const on of [onCLS, onFCP, onINP, onLCP, onTTFB]) on((metric) => latest.set(metric.name, metric.value));

  // Registered after web-vitals' own listeners, so their final values are in before we send.
  const flush = () => {
    if (!latest.size) return;
    send({ type: 'vitals', path, device: deviceType, metrics: [...latest].map(([name, value]) => ({ name, value })) });
    latest.clear();
  };
  document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && flush());
  window.addEventListener('pagehide', flush);
}

/** Starts tracking: the landing page now, then each client-side navigation. */
export function startAnalytics(router) {
  if (!import.meta.env.PROD || optedOut()) return;

  let last = null;
  const pageView = (pathname, referrer) => {
    // Error pages (404s, failed loads) aren't page views.
    if (!tracked(pathname) || pathname === last || router.state.errors) return;
    last = pathname;
    send({ type: 'pageview', path: pathname, device: device(), referrer });
  };

  // Only an external referrer is useful (and the API keeps just its host).
  const ref = document.referrer && !document.referrer.startsWith(window.location.origin) ? document.referrer : undefined;
  pageView(window.location.pathname, ref);
  router.subscribe((state) => {
    if (state.navigation.state === 'idle') pageView(state.location.pathname);
  });

  if (tracked(window.location.pathname)) trackVitals().catch(() => {});
}
