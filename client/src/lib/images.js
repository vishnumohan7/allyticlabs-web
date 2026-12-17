// Resolves content image names (e.g. "case-web.jpg") to fingerprinted build URLs.
// Vite emits each file with a content hash, so they can be served with a 1-year immutable cache.
const files = import.meta.glob('../assets/img/*.{jpg,jpeg,png,webp,avif,svg}', {
  eager: true,
  query: '?url',
  import: 'default',
});

const byName = Object.fromEntries(
  Object.entries(files).map(([path, url]) => [path.slice(path.lastIndexOf('/') + 1), url]),
);

// Uploaded images live on the API server; prefix them when the API is on another domain.
const API_ORIGIN = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

/** Bundled image name → hashed URL; uploads (/uploads/…) and absolute URLs pass through. */
export function imageUrl(name) {
  if (!name) return '';
  if (name.startsWith('/uploads/')) return API_ORIGIN + name;
  if (/^(https?:)?\/\//.test(name) || name.startsWith('/')) return name;
  const url = byName[name];
  if (!url && import.meta.env.DEV) console.warn(`[images] Unknown image: ${name}`);
  return url ?? '';
}
