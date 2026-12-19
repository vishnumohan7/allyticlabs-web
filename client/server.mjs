// Web server for the website: server-side renders the public pages, serves the built assets and
// forwards /api and /uploads to the Express API, so the browser talks to one origin.
//
//   npm run build && npm start        production (dist/)
//   npm run dev:ssr                    development with Vite (hot reload + SSR)
//
// Environment: PORT (4173), API_ORIGIN (http://localhost:5050), TRUST_PROXY (0: number of proxies
// in front of this server, e.g. 1 behind a load balancer). See client/.env.example.
import { createHash } from 'node:crypto';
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
// A bare "host:port" (e.g. a Render private service's internal address) means plain HTTP.
const API_ORIGIN = (process.env.API_ORIGIN || process.env.API_PROXY_TARGET || 'http://localhost:5050')
  .replace(/^(?!https?:\/\/)/, 'http://')
  .replace(/\/$/, '');
const TRUST_PROXY = Number(process.env.TRUST_PROXY) || 0;
// Public site address for the sitemap: the same variable the build uses for canonical URLs.
const SITE_URL = (process.env.VITE_SITE_URL || 'https://allyticlabs.com').replace(/\/$/, '');

// Optional error tracking for server-side render failures (Sentry); off without SENTRY_DSN.
let sentry = null;
if (process.env.SENTRY_DSN) {
  sentry = await import('@sentry/node');
  sentry.init({
    dsn: process.env.SENTRY_DSN,
    environment: process.env.SENTRY_ENVIRONMENT || process.env.NODE_ENV || 'production',
    release: process.env.SENTRY_RELEASE || undefined,
    sendDefaultPii: false,
    tracesSampleRate: 0,
  });
}

/** One JSON line per event on stdout/stderr (what hosting platforms collect). */
const log = (level, msg, fields = {}) =>
  (level === 'error' ? console.error : console.log)(JSON.stringify({ time: new Date().toISOString(), level, msg, ...fields }));

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', TRUST_PROXY);

// Liveness: the process is up. Readiness: it can render pages (the API and its database answer).
// Point uptime monitoring at /readyz.
app.get('/healthz', (_req, res) => res.set('Cache-Control', 'no-store').type('text').send('ok'));
app.get('/readyz', async (_req, res) => {
  res.set('Cache-Control', 'no-store');
  try {
    const api = await fetch(`${API_ORIGIN}/api/health`, { signal: AbortSignal.timeout(5000) });
    const body = await api.json().catch(() => ({}));
    res.status(api.ok ? 200 : 503).json({ status: api.ok ? 'ok' : 'degraded', api: body?.data ?? body });
  } catch (err) {
    res.status(503).json({ status: 'unavailable', error: err.message });
  }
});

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
    log('error', 'API request failed', { path: req.originalUrl, error: err.message });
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
    log('error', 'sitemap failed', { error: err.message });
    // 503 tells crawlers to come back later rather than drop the sitemap.
    res.status(503).set('Retry-After', '300').type('text/plain').send('Sitemap temporarily unavailable');
  }
});

/* ---------- Security headers for everything we serve ---------- */

app.use((req, res, next) => {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'X-Frame-Options': 'DENY',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
    'Cross-Origin-Opener-Policy': 'same-origin',
  });
  // HTTPS only from here on. req.secure honours X-Forwarded-Proto from TRUST_PROXY proxies.
  if (req.secure) res.set('Strict-Transport-Security', 'max-age=31536000');
  next();
});

// Content-Security-Policy for HTML pages. Scripts: our own files, plus the page's inline hydration
// data by hash (hashes, unlike nonces, stay valid when a CDN caches the page). Styles allow inline
// because React renders style attributes. Images may come from https: (article images by URL).
const originOf = (url) => {
  try {
    return url ? new URL(url).origin : '';
  } catch {
    return '';
  }
};
const EXTRA_ORIGINS = [originOf(process.env.VITE_API_URL), originOf(process.env.VITE_SENTRY_DSN)].filter(Boolean).join(' ');
// Inline <script> bodies that execute (JSON-LD data blocks don't, so CSP ignores them).
const inlineScripts = (html) =>
  [...html.matchAll(/<script(?![^>]*\bsrc=)(?![^>]*application\/ld\+json)[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]).filter(Boolean);
const sha256 = (text) => `'sha256-${createHash('sha256').update(text).digest('base64')}'`;
function contentSecurityPolicy(inlineScripts, secure) {
  return [
    "default-src 'self'",
    `script-src 'self' ${inlineScripts.map(sha256).join(' ')}`.trim(),
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "font-src 'self'",
    `connect-src 'self' ${EXTRA_ORIGINS}`.trim(),
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
    ...(secure ? ['upgrade-insecure-requests'] : []),
  ].join('; ');
}
// Vite's dev server injects its own inline scripts, so the policy is production-only.
const setCsp = (req, res, inlineScripts = []) => !DEV && res.set('Content-Security-Policy', contentSecurityPolicy(inlineScripts, req.secure));

// Access log for pages (assets and API calls are left to the CDN / API logs).
app.use((req, res, next) => {
  if (req.path.startsWith('/assets/') || req.path === '/healthz') return next();
  const start = process.hrtime.bigint();
  res.on('finish', () => {
    const ms = Number(process.hrtime.bigint() - start) / 1e6;
    log(res.statusCode >= 500 ? 'error' : 'info', 'request', { method: req.method, path: req.originalUrl, status: res.statusCode, ms: Math.round(ms), ip: req.ip });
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
  setCsp(req, res);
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
    setCsp(req, res, inlineScripts(html));
    // Always revalidate (ETag → 304 when unchanged); a CDN may keep it briefly and refresh in the background.
    res
      .status(result.status)
      .set('Cache-Control', 'public, max-age=0, s-maxage=60, stale-while-revalidate=300')
      .type('html')
      .send(html);
  } catch (err) {
    if (controller.signal.aborted) return undefined;
    vite?.ssrFixStacktrace(err);
    log('error', 'render failed', { path: req.originalUrl, error: err.stack ?? String(err) });
    sentry?.captureException(err, { extra: { path: req.path } });
    // The browser can still render the page (and show a proper error if the API is down).
    return sendShell(req, res, 500).catch(next);
  }
});

app.use((req, res) => res.status(405).type('text').send('Method not allowed'));

const server = app.listen(PORT, () => {
  console.log(`[web] ${DEV ? 'development' : 'production'} server listening on http://localhost:${PORT} (API: ${API_ORIGIN})`);
});
server.on('error', (err) => {
  log('error', err.code === 'EADDRINUSE' ? `Port ${PORT} is already in use. Set PORT to a free port.` : 'server failed to start', { error: err.message });
  process.exit(1);
});
// Idle connections outlive typical load-balancer timeouts (60s), avoiding sporadic 502s.
server.keepAliveTimeout = 65_000;
server.headersTimeout = 66_000;

// Graceful shutdown: stop accepting connections, let in-flight requests finish (max 10s).
let stopping = false;
for (const signal of ['SIGTERM', 'SIGINT']) {
  process.on(signal, () => {
    if (stopping) return;
    stopping = true;
    log('info', `${signal} received, shutting down`);
    setTimeout(() => process.exit(1), 10_000).unref();
    server.close(async () => {
      await sentry?.flush(2000);
      process.exit(0);
    });
    server.closeIdleConnections();
    vite?.close();
  });
}
