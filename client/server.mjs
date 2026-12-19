// Web server for the website: server-side renders the public pages, serves the built assets and
// forwards /api and /uploads to the Express API, so the browser talks to one origin.
//
//   npm run build && npm start        production (dist/)
//   npm run dev:ssr                    development with Vite (hot reload + SSR)
//
// Environment: PORT (4173), API_ORIGIN (http://localhost:5050), TRUST_PROXY (0: number of proxies
// in front of this server, e.g. 1 behind a load balancer).
import http from 'node:http';
import https from 'node:https';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import express from 'express';
import compression from 'compression';
import { buildRobots, buildSitemap } from './web/seo-files.mjs';

const DEV = process.argv.includes('--dev');
const ROOT = dirname(fileURLToPath(import.meta.url));
// client/.env (optional): variables already set in the environment win.
if (existsSync(join(ROOT, '.env'))) process.loadEnvFile(join(ROOT, '.env'));
const PORT = Number(process.env.PORT) || (DEV ? 5173 : 4173);
const API_ORIGIN = (process.env.API_ORIGIN || process.env.API_PROXY_TARGET || 'http://localhost:5050').replace(/\/$/, '');
const TRUST_PROXY = Number(process.env.TRUST_PROXY) || 0;
// Public site address for the sitemap: the same variable the build uses for canonical URLs.
const SITE_URL = (process.env.VITE_SITE_URL || 'https://allyticlabs.com').replace(/\/$/, '');

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', TRUST_PROXY);

app.get('/healthz', (_req, res) => res.type('text').send('ok'));

/* ---------- API pass-through ---------- */

/** X-Forwarded-For with this hop appended, so the API (TRUST_PROXY ≥ 1) sees the visitor's IP. */
const forwardedFor = (req) => [req.headers['x-forwarded-for'], req.socket.remoteAddress].filter(Boolean).join(', ');

function proxyToApi(req, res) {
  const target = new URL(req.originalUrl, API_ORIGIN);
  const client = target.protocol === 'https:' ? https : http;
  const upstream = client.request(
    target,
    {
      method: req.method,
      headers: {
        ...req.headers,
        host: target.host,
        'x-forwarded-for': forwardedFor(req),
        'x-forwarded-proto': req.protocol,
        'x-forwarded-host': req.get('host'),
      },
    },
    (up) => {
      res.writeHead(up.statusCode ?? 502, up.headers);
      up.pipe(res);
    },
  );
  upstream.on('error', (err) => {
    console.error(`[web] API request failed: ${err.message}`);
    if (res.headersSent) return res.destroy();
    res.status(502).json({ error: { code: 'BAD_GATEWAY', message: 'The server is unavailable. Please try again shortly.' } });
  });
  req.pipe(upstream);
}
// Before compression: API responses arrive already compressed and are streamed through untouched.
app.use(['/api', '/uploads'], proxyToApi);

app.use(compression());

/* ---------- robots.txt and sitemap.xml ---------- */

app.get('/robots.txt', (_req, res) => {
  res.set('Cache-Control', 'public, max-age=3600').type('text/plain').send(buildRobots(SITE_URL));
});

app.get('/sitemap.xml', async (req, res) => {
  try {
    const upstream = await fetch(`${API_ORIGIN}/api/sitemap`, {
      headers: { accept: 'application/json', 'x-forwarded-for': forwardedFor(req) },
      signal: AbortSignal.timeout(10_000),
    });
    if (!upstream.ok) throw new Error(`API answered ${upstream.status}`);
    const { data } = await upstream.json();
    res.set('Cache-Control', 'public, max-age=300, stale-while-revalidate=3600').type('application/xml').send(buildSitemap(SITE_URL, data));
  } catch (err) {
    console.error(`[web] sitemap failed: ${err.message}`);
    // 503 tells crawlers to come back later rather than drop the sitemap.
    res.status(503).set('Retry-After', '300').type('text/plain').send('Sitemap temporarily unavailable');
  }
});

/* ---------- Security headers for everything we serve ---------- */

app.use((_req, res, next) => {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'X-Frame-Options': 'SAMEORIGIN',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  });
  next();
});

/* ---------- Rendering ---------- */

let vite;
let getTemplate;
let getRenderer;
let manifest = {};

if (DEV) {
  const { createServer } = await import('vite');
  vite = await createServer({ root: ROOT, server: { middlewareMode: true }, appType: 'custom' });
  app.use(vite.middlewares);
  getTemplate = (url) => vite.transformIndexHtml(url, readFileSync(join(ROOT, 'index.html'), 'utf8'));
  getRenderer = async () => {
    const mod = await vite.ssrLoadModule('/src/entry-server.jsx');
    mod.setup({ apiOrigin: API_ORIGIN });
    return mod;
  };
} else {
  const DIST = join(ROOT, 'dist');
  const template = readFileSync(join(DIST, 'client/index.html'), 'utf8');
  manifest = JSON.parse(readFileSync(join(DIST, 'client/.vite/manifest.json'), 'utf8'));
  const renderer = await import(pathToFileURL(join(DIST, 'server/entry-server.js')).href);
  renderer.setup({ apiOrigin: API_ORIGIN });
  getTemplate = async () => template;
  getRenderer = async () => renderer;

  // Fingerprinted build output: cache for a year. Everything else in public/: an hour.
  app.use('/assets', express.static(join(DIST, 'client/assets'), { immutable: true, maxAge: '1y', index: false, fallthrough: false }));
  app.use(express.static(join(DIST, 'client'), { index: false, maxAge: '1h' }));
}

/** <link> tags for the CSS and JS of the matched lazy routes (from Vite's build manifest). */
function routeAssetTags(modules, template) {
  const css = new Set();
  const js = new Set();
  const visit = (key) => {
    const chunk = manifest[key];
    if (!chunk || js.has(chunk.file)) return;
    js.add(chunk.file);
    chunk.css?.forEach((f) => css.add(f));
    chunk.imports?.forEach(visit);
  };
  modules.forEach(visit);
  const tags = [];
  // Skip what the template already loads (entry script, its CSS and shared chunks).
  const fresh = (f) => !template.includes(`/${f}"`);
  for (const f of css) if (fresh(f)) tags.push(`<link rel="stylesheet" crossorigin href="/${f}">`);
  for (const f of js) if (fresh(f)) tags.push(`<link rel="modulepreload" crossorigin href="/${f}">`);
  return tags.join('');
}

const fill = (template, parts) => template.replace(/<!--app-(head|body|data)-->/g, (_m, key) => parts[key] ?? '');

// Browser-only pages (admin) and the fallback when rendering fails: the app starts in the browser.
const SHELL_HEAD = '<!--ssr-head--><title>AllyticLabs</title><meta name="robots" content="noindex, nofollow"><!--/ssr-head-->';

async function sendShell(req, res, status = 200) {
  const template = await getTemplate(req.originalUrl);
  res.status(status).set('Cache-Control', 'no-store').type('html').send(fill(template, { head: SHELL_HEAD }));
}

app.get(['/admin', '/admin/*path'], (req, res, next) => sendShell(req, res).catch(next));

app.get('/{*path}', async (req, res, next) => {
  const controller = new AbortController();
  res.on('close', () => controller.abort());
  try {
    const [template, renderer] = await Promise.all([getTemplate(req.originalUrl), getRenderer()]);
    const request = new Request(`${req.protocol}://${req.get('host')}${req.originalUrl}`, {
      headers: { accept: req.get('accept') ?? 'text/html' },
      signal: controller.signal,
    });
    const result = await renderer.render(request, { forwardedFor: forwardedFor(req) });

    if (result.redirect) {
      return res.redirect(result.redirect.status, result.redirect.headers.get('Location') ?? '/');
    }
    const html = fill(template, {
      // The page's own tags are marked so the browser can drop them when React takes over <head>.
      head: `${routeAssetTags(result.modules, template)}<!--ssr-head-->${result.head}<!--/ssr-head-->`,
      body: result.body,
      data: result.script,
    });
    // Always revalidate (ETag → 304 when unchanged); a CDN may keep it briefly and refresh in the background.
    res
      .status(result.status)
      .set('Cache-Control', 'public, max-age=0, s-maxage=60, stale-while-revalidate=300')
      .type('html')
      .send(html);
  } catch (err) {
    if (controller.signal.aborted) return undefined;
    vite?.ssrFixStacktrace(err);
    console.error('[web] render failed:', err);
    // The browser can still render the page (and show a proper error if the API is down).
    return sendShell(req, res, 500).catch(next);
  }
});

app.use((req, res) => res.status(405).type('text').send('Method not allowed'));

app.listen(PORT, () => {
  console.log(`[web] ${DEV ? 'development' : 'production'} server listening on http://localhost:${PORT} (API: ${API_ORIGIN})`);
});
