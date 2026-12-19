// Content service: the single source of data for route loaders. Every function returns plain
// data shaped for the UI and hides the HTTP details (paths, envelopes, 404 → null).
//
// Results are kept in a small in-memory cache so moving between pages doesn't refetch the
// same content, and concurrent callers share one in-flight request. The cache stores the
// final (selected) promise, so a cached call returns the *same* promise object — <Await>
// then renders it synchronously instead of flashing a placeholder. Failures are evicted
// immediately so a retry really retries.

import { ApiError, request } from './http';

const TTL_MS = 5 * 60 * 1000;
const MAX_ENTRIES = 50;
const cache = new Map(); // path -> { at, promise }
// After an edit in the admin area, skip the browser's HTTP cache too (revalidates via ETag).
let revalidateHttp = false;

/** Called after admin changes so the public pages show fresh content straight away. */
export function clearContentCache() {
  cache.clear();
  revalidateHttp = true;
}

function cached(path, select) {
  // On the server every request fetches fresh data: a shared cache there would leak one
  // visitor's timing into another's and hide admin edits for up to TTL_MS.
  if (import.meta.env.SSR) return request(path).then(select);
  const hit = cache.get(path);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.promise;

  const promise = request(path, revalidateHttp ? { cache: 'no-cache' } : undefined)
    .then(select)
    .catch((err) => {
      if (cache.get(path)?.promise === promise) cache.delete(path);
      throw err;
    });
  cache.set(path, { at: Date.now(), promise });
  if (cache.size > MAX_ENTRIES) cache.delete(cache.keys().next().value);
  return promise;
}

/** Resolves to null for 404s; rethrows anything else. */
const orNull = (promise) =>
  promise.catch((err) => {
    if (err instanceof ApiError && err.status === 404) return null;
    throw err;
  });

const qs = (params) => {
  const search = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== '') search.set(k, String(v));
  const s = search.toString();
  return s ? `?${s}` : '';
};

/* ---------- Solutions ---------- */

export const getSolutions = () => cached('/solutions', (r) => r.data);

/** `{ solution, index, prev, next, related }` or null. */
export const getSolution = (slug) =>
  orNull(cached(`/solutions/${encodeURIComponent(slug)}`, (r) => ({ solution: r.data, ...r.meta })));

/* ---------- Posts ---------- */

export const POSTS_PAGE_SIZE = 9;

/** `{ posts, page, pages, total, categories }` for the blog index. */
export const getPosts = ({ category, q, page = 1, limit = POSTS_PAGE_SIZE } = {}) =>
  cached(`/posts${qs({ category, q, page: page > 1 ? page : undefined, limit })}`, ({ data, meta }) => ({ posts: data, ...meta }));

export const getFeaturedPost = () => cached('/posts?featured=true&limit=1', (r) => r.data[0] ?? null);

/** `{ post, related }` or null. */
export const getPost = (slug) =>
  orNull(cached(`/posts/${encodeURIComponent(slug)}`, (r) => ({ post: r.data, related: r.meta?.related ?? [] })));

/* ---------- Small collections ---------- */

export const getCaseStudies = () => cached('/case-studies', (r) => r.data);
export const getTestimonials = () => cached('/testimonials', (r) => r.data);
export const getTeam = () => cached('/team', (r) => r.data);
