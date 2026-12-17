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

/** Absolute URLs (e.g. from a CMS/API in Phase 2) pass through untouched. */
export function imageUrl(name) {
  if (!name) return '';
  if (/^(https?:)?\/\//.test(name) || name.startsWith('/')) return name;
  const url = byName[name];
  if (!url && import.meta.env.DEV) console.warn(`[images] Unknown image: ${name}`);
  return url ?? '';
}
