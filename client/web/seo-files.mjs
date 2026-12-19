// sitemap.xml and robots.txt for the web server. The API lists the content; this module knows the
// public site address and URL layout (the same layout as src/app/router.jsx).

const xml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const day = (iso) => (iso ? new Date(iso).toISOString().slice(0, 10) : undefined);
const newest = (rows) => rows.reduce((max, r) => (r.updatedAt > max ? r.updatedAt : max), '') || undefined;

/** Builds sitemap.xml from the API's `/api/sitemap` data. */
export function buildSitemap(siteUrl, { solutions = [], posts = [] }) {
  const latestPost = newest(posts);
  const categories = [...new Set(posts.map((p) => p.category))].sort();
  const urls = [
    { path: '/', lastmod: newest([...solutions, ...posts]), priority: '1.0' },
    { path: '/about', priority: '0.6' },
    { path: '/blog', lastmod: latestPost, priority: '0.8' },
    ...categories.map((c) => ({
      path: `/blog?category=${encodeURIComponent(c)}`,
      lastmod: newest(posts.filter((p) => p.category === c)),
      priority: '0.4',
    })),
    ...solutions.map((s) => ({ path: `/solutions/${s.slug}`, lastmod: s.updatedAt, priority: '0.8' })),
    ...posts.map((p) => ({ path: `/blog/${p.slug}`, lastmod: p.updatedAt, priority: '0.7' })),
  ];
  const body = urls
    .map(({ path, lastmod, priority }) =>
      [
        '  <url>',
        `    <loc>${xml(siteUrl + path)}</loc>`,
        lastmod && `    <lastmod>${day(lastmod)}</lastmod>`,
        `    <priority>${priority}</priority>`,
        '  </url>',
      ]
        .filter(Boolean)
        .join('\n'),
    )
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`;
}

export const buildRobots = (siteUrl) =>
  ['User-agent: *', 'Allow: /', 'Disallow: /admin', 'Disallow: /api/', '', `Sitemap: ${siteUrl}/sitemap.xml`, ''].join('\n');
