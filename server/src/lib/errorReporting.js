// Optional error tracking (Sentry). Without SENTRY_DSN nothing is loaded and reportError is a no-op.
// Only unexpected failures are reported (5xx, crashes); no request bodies, cookies or IPs are sent.

let sentry = null;

/** Loads and starts the SDK when a DSN is configured. Returns true when reporting is on. */
export async function initErrorReporting({ dsn, environment, release }) {
  if (!dsn) return false;
  sentry = await import('@sentry/node');
  sentry.init({
    dsn,
    environment,
    release,
    sendDefaultPii: false,
    tracesSampleRate: 0,
    // Keep events free of personal data even if an integration attaches request details.
    beforeSend(event) {
      if (event.request) {
        delete event.request.cookies;
        delete event.request.data;
        if (event.request.headers) event.request.headers = { 'user-agent': event.request.headers['user-agent'] };
      }
      delete event.user;
      return event;
    },
  });
  return true;
}

/** Reports an unexpected error with a little context (request id, route). */
export function reportError(err, context = {}) {
  sentry?.captureException(err, { extra: context });
}

/** Waits (briefly) for queued events to be sent, e.g. before the process exits. */
export async function flushErrorReports(timeoutMs = 2000) {
  await sentry?.flush(timeoutMs);
}
