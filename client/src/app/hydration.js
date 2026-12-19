// Moving loader data from the server render to the browser.
//
// Loaders return some values un-awaited (promises rendered with <Await>) so slow sections never
// block a page. Promises can't be sent as JSON, so the server settles them first: resolved values
// are sent as-is and failures as a small marker that the browser turns back into a rejected
// promise. <Await> then renders exactly what the server rendered (content or the section's error).

import { isRouteErrorResponse } from 'react-router';
import { ApiError } from '@/services/http';

const DEFERRED_ERROR = '__deferredError';
const isThenable = (v) => v && typeof v.then === 'function';

const errorInfo = (err) =>
  err?.name === 'ApiError'
    ? { message: err.message, status: err.status, code: err.code }
    : { message: 'Something went wrong.', status: 500, code: 'INTERNAL' };

/** Server: a JSON-safe copy of `loaderData` with every top-level promise settled. */
export async function settleLoaderData(loaderData) {
  const out = {};
  await Promise.all(
    Object.entries(loaderData ?? {}).map(async ([routeId, value]) => {
      if (!value || typeof value !== 'object' || Array.isArray(value)) {
        out[routeId] = value;
        return;
      }
      const entries = await Promise.all(
        Object.entries(value).map(async ([key, v]) => {
          if (!isThenable(v)) return [key, v];
          try {
            return [key, await v];
          } catch (err) {
            return [key, { [DEFERRED_ERROR]: errorInfo(err) }];
          }
        }),
      );
      out[routeId] = Object.fromEntries(entries);
    }),
  );
  return out;
}

/**
 * Server: puts the settled values back into `loaderData` so <Await> renders them straight away.
 * (A pending promise makes React stream the section later, with an inline script to swap it in.)
 * Failed values stay as promises: <Await> renders their error state.
 */
export function applySettled(loaderData, settled) {
  for (const [routeId, value] of Object.entries(settled)) {
    const target = loaderData[routeId];
    if (!target || typeof target !== 'object' || Array.isArray(target)) continue;
    for (const [key, v] of Object.entries(value ?? {})) {
      if (isThenable(target[key]) && !(v && typeof v === 'object' && DEFERRED_ERROR in v)) target[key] = v;
    }
  }
}

/** Server: route errors in the shape React Router's browser router understands (plus ApiError). */
export function serializeErrors(errors) {
  if (!errors) return null;
  const out = {};
  for (const [routeId, err] of Object.entries(errors)) {
    if (isRouteErrorResponse(err)) out[routeId] = { ...err, __type: 'RouteErrorResponse' };
    else if (err?.name === 'ApiError') out[routeId] = { __type: 'ApiError', ...errorInfo(err) };
    else out[routeId] = { __type: 'Error', message: 'Something went wrong.' };
  }
  return out;
}

/** Browser: restores deferred failures and ApiErrors in place, before the router is created. */
export function reviveHydrationData(data) {
  for (const value of Object.values(data?.loaderData ?? {})) {
    if (!value || typeof value !== 'object') continue;
    for (const [key, v] of Object.entries(value)) {
      if (v && typeof v === 'object' && DEFERRED_ERROR in v) {
        const { message, status, code } = v[DEFERRED_ERROR];
        const rejected = Promise.reject(new ApiError(message, { status, code }));
        rejected.catch(() => {}); // handled by <Await>; don't report as unhandled
        value[key] = rejected;
      }
    }
  }
  for (const [routeId, err] of Object.entries(data?.errors ?? {})) {
    if (err?.__type === 'ApiError') data.errors[routeId] = new ApiError(err.message, { status: err.status, code: err.code });
  }
  return data;
}

/** Escapes JSON for safe inclusion inside an inline <script>. */
export const scriptSafeJson = (value) =>
  JSON.stringify(value).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');

// True from page load until the first render has hydrated the server HTML. Components use it to
// keep server-rendered content visible instead of re-hiding it for an entrance animation.
let hydrating = typeof window !== 'undefined' && Boolean(window.__staticRouterHydrationData);
export const isHydrating = () => typeof window === 'undefined' || hydrating;
export const markHydrated = () => {
  hydrating = false;
};
