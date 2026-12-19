// Content images. Each bundled photo is built (vite-imagetools + sharp) into AVIF and WebP copies at
// a few widths, so browsers download the smallest file that fills the slot. Every file name has a
// content hash, so all of them can be cached for a year.
//
// Images are referenced by name ("case-web.jpg") from API content; uploads (/uploads/…) and
// absolute URLs pass through.

// Original JPGs: the <img> fallback, and social previews (og:image), where JPG is safest.
const originals = import.meta.glob('../assets/img/*.{jpg,jpeg,png,webp,avif,svg}', {
  eager: true,
  query: '?url',
  import: 'default',
});

// Widths per family follow how large each is shown (never wider than the source: no upscaling).
// (Glob options must be literals: Vite reads them at build time.)
const pictures = {
  ...import.meta.glob('../assets/img/team-*.jpg', { eager: true, import: 'default', query: '?w=160;320;600&format=avif;webp&as=picture' }),
  ...import.meta.glob('../assets/img/step-*.jpg', { eager: true, import: 'default', query: '?w=480;960&format=avif;webp&as=picture' }),
  ...import.meta.glob(['../assets/img/about.jpg', '../assets/img/{blog,case,sol}-*.jpg'], {
    eager: true,
    import: 'default',
    query: '?w=480;800;1200&format=avif;webp&as=picture',
  }),
};

const fileName = (path) => path.slice(path.lastIndexOf('/') + 1);
const byName = Object.fromEntries(Object.entries(originals).map(([path, url]) => [fileName(path), url]));
const pictureByName = Object.fromEntries(Object.entries(pictures).map(([path, pic]) => [fileName(path), pic]));

// Uploaded images live on the API server; prefix them when the API is on another domain.
const API_ORIGIN = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

/** Bundled image name → hashed URL of the original; uploads (/uploads/…) and absolute URLs pass through. */
export function imageUrl(name) {
  if (!name) return '';
  if (name.startsWith('/uploads/')) return API_ORIGIN + name;
  if (/^(https?:)?\/\//.test(name) || name.startsWith('/')) return name;
  const url = byName[name];
  if (!url && import.meta.env.DEV) console.warn(`[images] Unknown image: ${name}`);
  return url ?? '';
}

// Uploads saved since Phase 5 have 960px and 480px copies next to the 1600px file
// (see server/src/modules/admin/uploads.routes.js); older uploads are a single file.
const UPLOAD_SET = /-1600\.webp$/;

/**
 * Responsive sources for an image: `{ sources: [{ type, srcSet }], src }`.
 * Images without variants return just `{ sources: [], src }`.
 */
export function imageSources(name) {
  const pic = pictureByName[name];
  if (pic) {
    return {
      sources: [
        { type: 'image/avif', srcSet: pic.sources.avif },
        { type: 'image/webp', srcSet: pic.sources.webp },
      ],
      src: byName[name] ?? pic.img.src,
    };
  }
  const src = imageUrl(name);
  if (name?.startsWith('/uploads/') && UPLOAD_SET.test(name)) {
    const at = (w) => `${src.replace(UPLOAD_SET, `-${w}.webp`)} ${w}w`;
    return { sources: [{ type: 'image/webp', srcSet: [at(480), at(960), at(1600)].join(', ') }], src };
  }
  return { sources: [], src };
}
