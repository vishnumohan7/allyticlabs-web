// Optional browser error tracking (Sentry), switched on by VITE_SENTRY_DSN at build time.
// The SDK is a separate chunk that only loads when a DSN is set (production builds only).
// Errors that happen before it has loaded are queued and sent once it is ready.

const DSN = import.meta.env.VITE_SENTRY_DSN;
const enabled = Boolean(DSN) && import.meta.env.PROD;
let sentry = null;
const queue = [];

/** Reports an unexpected error (not "API unavailable" messages, which users already see). */
export function reportError(error, context) {
  if (!enabled) return;
  if (sentry) sentry.captureException(error, context ? { extra: context } : undefined);
  else queue.push([error, context]);
}

export function startErrorReporting() {
  if (!enabled) return;
  const early = (e) => reportError(e.reason ?? e.error ?? e.message);
  window.addEventListener('error', early);
  window.addEventListener('unhandledrejection', early);

  import('@sentry/browser')
    .then((S) => {
      window.removeEventListener('error', early);
      window.removeEventListener('unhandledrejection', early);
      S.init({
        dsn: DSN,
        environment: import.meta.env.VITE_SENTRY_ENVIRONMENT || 'production',
        release: import.meta.env.VITE_RELEASE || undefined,
        sendDefaultPii: false,
        tracesSampleRate: 0,
        // Browser extensions and third-party noise.
        denyUrls: [/extensions?\//i, /^chrome:\/\//i, /^moz-extension:\/\//i, /^safari-(web-)?extension:/i],
      });
      sentry = S;
      for (const [error, context] of queue.splice(0)) reportError(error, context);
    })
    .catch(() => {});
}
