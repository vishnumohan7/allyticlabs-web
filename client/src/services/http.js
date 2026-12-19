// Thin fetch wrapper used by every service. All API calls go through here so that
// base URL, JSON handling, timeouts and error shape are defined in one place.
//
// API contract: success → `{ data, meta? }`; failure → `{ error: { code, message, details? } }`
// where `details` is `[{ field, message }]` for validation errors.

const BASE_URL = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

// During server-side rendering there is no page origin to resolve relative URLs against, so the
// SSR entry points requests at the API directly and adds per-request headers (the visitor's IP,
// so the API rate-limits visitors individually rather than the web server as a whole).
let server = null;
/** SSR only: `{ baseUrl, headers: () => object }`. */
export function configureServerRequests(config) {
  server = config;
}

export class ApiError extends Error {
  constructor(message, { status = 0, code = 'NETWORK_ERROR', details } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }

  /** `{ field: message }` for validation errors (first message per field). */
  get fieldErrors() {
    const out = {};
    for (const d of this.details ?? []) if (d?.field && !out[d.field]) out[d.field] = d.message;
    return out;
  }
}

const FALLBACK_MESSAGES = {
  429: 'Too many requests — please wait a few minutes and try again.',
  500: 'Something went wrong on our side. Please try again shortly.',
};

export const API_BASE = BASE_URL;

/** Performs a request and returns the parsed `{ data, meta }` envelope. */
export async function request(path, { method = 'GET', body, signal, timeout = 15000, cache } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new DOMException('Request timed out', 'TimeoutError')), timeout);
  const onAbort = () => controller.abort(signal.reason);
  signal?.addEventListener('abort', onAbort, { once: true });

  try {
    // FormData (file uploads) sets its own multipart Content-Type; everything else is JSON.
    const isForm = typeof FormData !== 'undefined' && body instanceof FormData;
    const headers = body && !isForm ? { 'Content-Type': 'application/json', Accept: 'application/json' } : { Accept: 'application/json' };
    if (server) Object.assign(headers, server.headers?.());
    const res = await fetch(`${server ? server.baseUrl : BASE_URL}/api${path}`, {
      method,
      headers,
      body: body ? (isForm ? body : JSON.stringify(body)) : undefined,
      cache,
      signal: controller.signal,
      // The admin session cookie must also travel when the API lives on another domain.
      credentials: BASE_URL ? 'include' : 'same-origin',
    });
    const isJson = res.headers.get('content-type')?.includes('application/json');
    const payload = isJson ? await res.json().catch(() => null) : null;
    if (!res.ok) {
      const e = payload?.error;
      const message = (res.status === 429 && FALLBACK_MESSAGES[429]) || e?.message || FALLBACK_MESSAGES[res.status >= 500 ? 500 : 0] || `Request failed (${res.status})`;
      throw new ApiError(message, { status: res.status, code: e?.code || `HTTP_${res.status}`, details: e?.details });
    }
    return payload ?? { data: null }; // e.g. 204 No Content
  } catch (err) {
    if (err instanceof ApiError) throw err;
    if (signal?.aborted) throw err; // caller cancelled (e.g. navigation) — let the router ignore it
    if (err?.name === 'TimeoutError' || controller.signal.reason?.name === 'TimeoutError') {
      throw new ApiError('The server took too long to respond. Please try again.', { code: 'TIMEOUT' });
    }
    throw new ApiError('Could not reach the server. Check your connection and try again.');
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }
}
