// Thin fetch wrapper used by every service. All API calls go through here so that
// base URL, JSON handling, timeouts and error shape are defined in one place.

const BASE_URL = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
export const API_MODE = import.meta.env.VITE_API_MODE === 'live' ? 'live' : 'mock';

export class ApiError extends Error {
  constructor(message, { status = 0, details } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

export async function request(path, { method = 'GET', body, signal, timeout = 15000 } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new DOMException('Request timed out', 'TimeoutError')), timeout);
  const onAbort = () => controller.abort(signal.reason);
  signal?.addEventListener('abort', onAbort, { once: true });

  try {
    const res = await fetch(`${BASE_URL}/api${path}`, {
      method,
      headers: body ? { 'Content-Type': 'application/json', Accept: 'application/json' } : { Accept: 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
      credentials: 'same-origin',
    });
    const isJson = res.headers.get('content-type')?.includes('application/json');
    const payload = isJson ? await res.json() : null;
    if (!res.ok) {
      throw new ApiError(payload?.message || `Request failed (${res.status})`, { status: res.status, details: payload?.errors });
    }
    return payload;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    if (err?.name === 'TimeoutError') throw new ApiError('The server took too long to respond. Please try again.');
    if (err?.name === 'AbortError') throw err;
    throw new ApiError('Could not reach the server. Check your connection and try again.');
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }
}

/** Simulated latency for mock mode, so loading states are exercised during development. */
export const mockDelay = (ms = 600) => new Promise((r) => setTimeout(r, ms));
