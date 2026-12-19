// Browser smoke test: starts the real API (with a throwaway in-memory database) and the production
// build of the website, then loads every route and exercises the key interactions end to end.
// Usage: npm run build && npm run test:smoke   (uses the locally installed Google Chrome; set SMOKE_CHANNEL to override)
// Optional: SMOKE_SHOTS=/some/dir to save full-page screenshots.
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const PORT = 4179;
const API_PORT = 5059;
const BASE = `http://localhost:${PORT}`;
const ADMIN_EMAIL = 'smoke-admin@example.com';
const ADMIN_PASSWORD = 'smoke-test-password-123';
const SERVER_DIR = join(dirname(fileURLToPath(import.meta.url)), '../../server');
const SHOTS = process.env.SMOKE_SHOTS;
const failures = [];
const check = (cond, msg) => {
  if (!cond) failures.push(msg);
  console.log(`${cond ? '  ✓' : '  ✗'} ${msg}`);
};

const children = [];
const start = (cmd, args, opts, ready, label) => {
  const child = spawn(cmd, args, { stdio: 'pipe', ...opts });
  children.push(child);
  child.stderr.on('data', (d) => process.stderr.write(`[${label}] ${d}`));
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(`${label} did not start`)), 30000);
    child.on('exit', (code) => reject(new Error(`${label} exited early (code ${code})`)));
    child.stdout.on('data', (d) => ready(d.toString()) && (clearTimeout(t), resolve()));
  });
};
const uploadDir = mkdtempSync(join(tmpdir(), 'allyticlabs-smoke-uploads-'));
const stopAll = () => {
  children.forEach((c) => c.kill());
  rmSync(uploadDir, { recursive: true, force: true });
};
process.on('exit', stopAll);

// API: migrated and seeded on start; nothing is written to disk. Rate limits stay on (as in production).
await start(
  process.execPath,
  ['src/index.js'],
  // TRUST_PROXY=1: the web server forwards each visitor's IP, as in production.
  { cwd: SERVER_DIR, env: { ...process.env, NODE_ENV: 'development', PORT: String(API_PORT), PGLITE_DIR: ':memory:', LOG_LEVEL: 'info', DATABASE_URL: '', CORS_ORIGINS: BASE, TRUST_PROXY: '1', UPLOAD_DIR: uploadDir, ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_NAME: 'Smoke Admin' } },
  (out) => out.includes('listening') || out.includes(String(API_PORT)),
  'api',
);
// Website: the production web server (server-side rendering + /api pass-through to the API above).
await start(
  process.execPath,
  ['server.mjs'],
  { cwd: join(dirname(fileURLToPath(import.meta.url)), '..'), env: { ...process.env, NODE_ENV: 'production', PORT: String(PORT), API_ORIGIN: `http://localhost:${API_PORT}` } },
  (out) => out.includes('listening'),
  'web',
);

// A regular desktop user agent, set on the browser itself (a per-context override doesn't cover
// beacons sent while a page unloads): the API doesn't count "HeadlessChrome" visits in analytics.
const userAgent = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const browser = await chromium.launch({ channel: process.env.SMOKE_CHANNEL || 'chrome', headless: true, args: [`--user-agent=${userAgent}`] });
const context = await browser.newContext({ viewport: { width: 1366, height: 900 } });
const page = await context.newPage();
const errors = [];
let expectingErrors = false; // set while deliberately breaking requests
const record = (msg) => !expectingErrors && errors.push(msg);
page.on('pageerror', (e) => record(`pageerror: ${e.message}`));
page.on('console', (m) => m.type() === 'error' && record(`console: ${m.text()} (${m.location()?.url ?? ''})`));
page.on('response', (r) => r.status() >= 400 && record(`HTTP ${r.status()}: ${r.url()}`));
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

const routes = [
  ['/', 'Transform your business with AI', 'AllyticLabs — AI-powered IT services'],
  ['/about', 'The minds behind the machines', 'About us — AllyticLabs'],
  ['/solutions/ai-document-processing', 'AI Document Processing', 'AI Document Processing — AllyticLabs'],
  ['/blog', 'Insights & articles', 'Blog — AllyticLabs'],
  ['/blog/ai-ml-mobile-apps', 'How AI & ML integration in mobile apps drives business growth', null],
  ['/blog/does-not-exist', 'Page not found.', 'Page not found — AllyticLabs'],
  ['/totally/unknown', 'Page not found.', 'Page not found — AllyticLabs'],
];

/** Fetches a page's raw HTML, as a crawler without JavaScript would see it. */
const fetchHtml = async (path) => {
  const res = await fetch(BASE + path, { redirect: 'manual' });
  return { status: res.status, html: await res.text(), headers: res.headers };
};
const attr = (html, re) => html.match(re)?.[1];

try {
  console.log('Server rendering');
  {
    const home = await fetchHtml('/');
    check(home.status === 200 && /<h1[^>]*aria-label="Transform your business with AI"/.test(home.html), 'home page HTML contains the headline (no JavaScript needed)');
    check(/<div id="root"><a class="skip-link"/.test(home.html), 'page content is rendered inside #root');
    check((home.html.match(/class="sc[ "]/g) ?? []).length === 6 && home.html.includes('class="tst"'), 'deferred sections (solutions, testimonials) are in the HTML');
    check(home.html.includes('window.__staticRouterHydrationData='), 'hydration data is embedded');
    check(/<head>[\s\S]*<title>AllyticLabs — AI-powered IT services<\/title>[\s\S]*<\/head>/.test(home.html), 'title is in <head>');
    check(attr(home.html, /<link rel="canonical" href="([^"]+)"/) === 'https://allyticlabs.com/', 'home has a canonical URL');
    check(home.html.includes('"@type":"Organization"'), 'home has Organization JSON-LD');
    check(/<link rel="preload" href="\/assets\/inter-tight-latin-wght-normal-[^"]+\.woff2" as="font"/.test(home.html), 'hero font is preloaded');
    check((home.headers.get('cache-control') ?? '').includes('max-age=0') && Boolean(home.headers.get('etag')), 'HTML is revalidated with an ETag');

    const post = await fetchHtml('/blog/ai-ml-mobile-apps');
    check(post.html.includes('<meta property="og:type" content="article"/>') && post.html.includes('"@type":"BlogPosting"'), 'article has og:type=article and BlogPosting JSON-LD');
    check(/<meta property="og:image" content="https:\/\/allyticlabs\.com\/assets\/[^"]+"/.test(post.html), 'article og:image is an absolute URL');
    check(/<head>[\s\S]*<link rel="stylesheet" crossorigin href="\/assets\/blog-[^"]+\.css">[\s\S]*<\/head>/.test(post.html), 'lazy page CSS is linked in <head> (no unstyled flash)');
    check(post.html.includes('<h2 id='), 'article body is in the HTML');
    check(/<picture><source type="image\/avif" srcSet="[^"]+ 480w, [^"]+ 800w, [^"]+ 1200w" sizes="[^"]+"\/><source type="image\/webp"/.test(post.html), 'article cover is responsive (AVIF/WebP srcset)');
    check(/--art-lg:image-set\(url\(&quot;\/assets\/banner-[^&]+\.avif&quot;\)/.test(home.html), 'banner art uses AVIF/WebP');

    const sol = await fetchHtml('/solutions/ai-document-processing');
    check(sol.html.includes('"@type":"Service"') && sol.html.includes('"@type":"BreadcrumbList"'), 'solution has Service + breadcrumb JSON-LD');
    check((await fetchHtml('/blog?q=ai')).html.includes('<meta name="robots" content="noindex, follow"/>'), 'search results are noindex');
    check((await fetchHtml('/blog?category=Security')).html.includes('href="https://allyticlabs.com/blog?category=Security"'), 'category view has its own canonical URL');
    check((await fetchHtml('/nope')).status === 404 && (await fetchHtml('/blog/nope')).status === 404, 'unknown pages answer 404');
    const moved = await fetchHtml('/solutions');
    check(moved.status === 301 && moved.headers.get('location') === '/#solutions', '/solutions redirects (301)');
    const robots = await fetchHtml('/robots.txt');
    check(robots.html.includes('Disallow: /admin') && robots.html.includes('Sitemap: https://allyticlabs.com/sitemap.xml'), 'robots.txt blocks /admin and points to the sitemap');
    const sitemap = await fetchHtml('/sitemap.xml');
    const locs = [...sitemap.html.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    check(sitemap.status === 200 && (sitemap.headers.get('content-type') ?? '').includes('xml'), 'sitemap.xml is served as XML');
    check(locs.includes('https://allyticlabs.com/solutions/ai-document-processing') && locs.includes('https://allyticlabs.com/blog/ai-ml-mobile-apps') && locs.includes('https://allyticlabs.com/about'), 'sitemap lists pages, solutions and articles');
    check(!locs.some((l) => l.includes('/admin')) && /<lastmod>\d{4}-\d{2}-\d{2}<\/lastmod>/.test(sitemap.html), 'sitemap has lastmod dates and no admin URLs');
    const admin = await fetchHtml('/admin/posts');
    check(admin.status === 200 && admin.html.includes('<div id="root"></div>') && admin.html.includes('noindex'), 'admin is served as a browser-only page');
  }

  console.log('Routes');
  for (const [path, h1, title] of routes) {
    await page.goto(BASE + path, { waitUntil: 'networkidle' });
    const text = (await page.locator('h1').first().getAttribute('aria-label')) ?? (await page.locator('h1').first().innerText());
    check(text.replace(/\s+/g, ' ').trim().toLowerCase() === h1.toLowerCase(), `${path} renders h1 "${h1}"`);
    if (title) check((await page.title()) === title, `${path} title is "${title}"`);
    const heads = await page.evaluate(() => [document.querySelectorAll('title').length, document.querySelectorAll('meta[name="description"]').length, document.querySelectorAll('link[rel="canonical"]').length]);
    check(heads[0] === 1 && heads[1] === 1 && heads[2] <= 1, `${path} has a single title/description/canonical after hydration (${heads})`);
    if (SHOTS) {
      // Scroll through so scroll-triggered reveals fire before the full-page capture.
      await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 400) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 60)); } });
      await page.waitForTimeout(1200);
      await page.screenshot({ path: join(SHOTS, `${path === '/' ? 'home' : path.replace(/\W+/g, '_')}.png`), fullPage: true });
    }
  }

  console.log('Content from the API');
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  check((await page.locator('#work .case:not(.cta):not(.case-ph)').count()) === 3, 'home shows 3 case studies');
  check((await page.locator('.tst blockquote').count()) === 1 && (await page.locator('.tst .dots button').count()) === 2, 'home shows the testimonial carousel (2 quotes)');
  check((await page.locator('#insights .post h3').count()) === 1, 'home shows the featured post');
  check((await page.locator('footer h4:text("Solutions") + ul li').count()) === 5, 'footer lists 5 solutions');
  await page.goto(BASE + '/about', { waitUntil: 'networkidle' });
  check((await page.locator('.team .tm').count()) === 8, 'about page shows 8 team members');
  await page.goto(BASE + '/blog/ai-ml-mobile-apps', { waitUntil: 'networkidle' });
  check((await page.locator('.meta-row time').getAttribute('datetime')) === '2024-07-09', 'post shows its publish date (<time datetime>)');
  check((await page.locator('.meta-row').innerText()).includes('6 min read'), 'post shows reading time');
  check((await page.locator('.bgrid .bcard').count()) === 3, 'post shows 3 related articles');

  console.log('Resilience');
  // The first page load is rendered on the server; break the API for the browser's next navigation.
  await page.goto(BASE + '/about', { waitUntil: 'networkidle' });
  expectingErrors = true;
  await page.route('**/api/case-studies', (route) => route.fulfill({ status: 503, contentType: 'application/json', body: '{"error":{"code":"UNAVAILABLE","message":"Down for maintenance."}}' }));
  await page.locator('header a.logo').click();
  await page.waitForURL(BASE + '/');
  await page.locator('#work .load-error').waitFor({ timeout: 5000 }).catch(() => {});
  check((await page.locator('#work .load-error').count()) === 1, 'a failing section shows its own error');
  check((await page.locator('.sc').count()) === 6, 'the rest of the page still renders');
  await page.unroute('**/api/case-studies');
  await page.locator('#work .load-error button').click();
  await page.locator('#work .case:not(.cta):not(.case-ph)').first().waitFor({ timeout: 5000 }).catch(() => {});
  check((await page.locator('#work .case:not(.cta):not(.case-ph)').count()) === 3, '"Try again" reloads the failed section');
  expectingErrors = false;

  console.log('Home interactions');
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1200);
  if (SHOTS) await page.screenshot({ path: join(SHOTS, 'home_hero.png') });
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  check((await page.locator('.sc').count()) === 6, 'solutions grid shows 6 cards');
  await page.getByRole('button', { name: 'Retail & e-commerce' }).click();
  await page.waitForTimeout(700);
  check((await page.locator('.sc:not(.hide)').count()) === 4, 'filtering by Retail leaves 4 cards');
  await page.getByRole('button', { name: 'Send enquiry' }).click();
  check((await page.locator('.f.bad').count()) === 3, 'empty contact form flags 3 required fields');
  await page.getByLabel('Full name').fill('Test User');
  await page.getByLabel('Work email').fill('test@example.com');
  await page.getByLabel('Tell us about your project').fill('Smoke test');
  await page.getByLabel('Phone').fill('call me maybe');
  expectingErrors = true; // the 400 below is the point of the check
  await page.getByRole('button', { name: 'Send enquiry' }).click();
  await page.locator('.f.bad').first().waitFor({ timeout: 5000 });
  expectingErrors = false;
  check(
    (await page.locator('.f.bad').count()) === 1 && (await page.locator('.f.bad .err').innerText()).includes('Phone'),
    'server-side validation error is shown on the Phone field',
  );
  await page.getByLabel('Phone').fill('+91 98470 00000');
  await page.getByRole('button', { name: 'Send enquiry' }).click();
  await page.locator('.form-msg:not(.error)').waitFor({ timeout: 5000 });
  check((await page.locator('.form-msg').innerText()).startsWith('Thanks!'), 'valid contact form shows confirmation');
  await page.locator('.ft .nl input').fill('reader@example.com');
  await page.locator('.ft .nl button').click();
  await page.waitForFunction(() => document.querySelector('.ft .nl-msg')?.textContent.trim(), null, { timeout: 5000 });
  check((await page.locator('.ft .nl-msg').innerText()).startsWith('Thanks!'), 'footer newsletter confirms sign-up');

  console.log('Navigation');
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.locator('header .nav').getByRole('link', { name: 'Blog' }).click();
  await page.waitForURL('**/blog');
  check((await page.locator('h1').innerText()).toLowerCase().includes('insights'), 'header Blog link navigates client-side');
  check((await page.locator('link[rel="canonical"]').getAttribute('href')) === 'https://allyticlabs.com/blog' && (await page.locator('link[rel="canonical"]').count()) === 1, 'client-side navigation updates the canonical URL');
  await page.locator('header .nav').getByRole('link', { name: 'Contact' }).click();
  await page.waitForURL('**/#contact');
  await page.waitForTimeout(600);
  const contactTop = await page.locator('#contact').evaluate((el) => el.getBoundingClientRect().top);
  check(contactTop >= 0 && contactTop < 200, `cross-page hash link scrolls to #contact (top=${Math.round(contactTop)})`);
  await page.goBack();
  await page.waitForURL('**/blog');
  check(true, 'back button returns to /blog');

  await page.goto(BASE + '/blog', { waitUntil: 'networkidle' });
  check((await page.locator('.feat').count()) === 1 && (await page.locator('.bgrid .bcard').count()) === 5, 'blog shows featured post + 5 more');
  await page.getByRole('button', { name: 'Security' }).click();
  await page.waitForURL('**/blog?category=Security', { timeout: 3000 }).catch(() => {});
  await page.waitForLoadState('networkidle');
  check(page.url().endsWith('/blog?category=Security'), 'blog category filter is reflected in the URL');
  check((await page.locator('.bcard').count()) === 1 && (await page.locator('.feat').count()) === 0, 'Security filter shows 1 article (server-side)');
  await page.getByRole('button', { name: 'All' }).click();
  await page.getByPlaceholder('Search articles').pressSequentially('predictive', { delay: 30 });
  await page.waitForURL('**/blog?q=predictive', { timeout: 3000 }).catch(() => {});
  await page.waitForLoadState('networkidle');
  check(page.url().endsWith('/blog?q=predictive'), 'search is debounced into the URL');
  check((await page.locator('.bcard').count()) === 1, 'search "predictive" finds 1 article');
  check((await page.getByPlaceholder('Search articles').inputValue()) === 'predictive', 'search box keeps the typed text');
  await page.getByRole('button', { name: 'Analytics' }).click();
  await page.waitForURL('**/blog?q=predictive&category=Analytics', { timeout: 3000 }).catch(() => {});
  await page.getByPlaceholder('Search articles').fill('zzzz');
  await page.locator('.empty').waitFor({ timeout: 3000 }).catch(() => {});
  check((await page.locator('.empty').count()) === 1, 'search with no matches shows empty state');
  await page.goBack(); // undoes the Analytics filter (and the search typed after it)
  await page.waitForURL('**/blog?q=predictive', { timeout: 3000 }).catch(() => {});
  await page.waitForLoadState('networkidle');
  check((await page.getByPlaceholder('Search articles').inputValue()) === 'predictive', 'back button restores the search text');

  console.log('Admin');
  const dialogs = [];
  page.on('dialog', (d) => {
    dialogs.push(d.message());
    // Accept deletes; dismiss the first unsaved-changes prompt so we can check it kept us on the page.
    if (d.message().startsWith('You have unsaved changes') && dialogs.filter((m) => m.startsWith('You have unsaved')).length === 1) d.dismiss();
    else d.accept();
  });
  // Signed out: the page's data request runs in parallel with the session check, so its 401 is expected.
  expectingErrors = true;
  await page.goto(BASE + '/admin', { waitUntil: 'networkidle' });
  expectingErrors = false;
  check(new URL(page.url()).pathname === '/admin/login', 'admin redirects to sign-in when signed out');
  check((await page.locator('meta[name="robots"]').getAttribute('content'))?.includes('noindex'), 'admin pages are noindex');
  expectingErrors = true; // 401 and 400 responses below are expected
  await page.getByLabel('Email').fill(ADMIN_EMAIL);
  await page.getByLabel('Password').fill('wrong-password-123');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.locator('.adm-alert').waitFor({ timeout: 5000 });
  check((await page.locator('.adm-alert').innerText()).includes('incorrect'), 'wrong password shows an error');
  if (SHOTS) await page.screenshot({ path: join(SHOTS, 'admin_login.png'), fullPage: false });
  await page.getByLabel('Password').fill(ADMIN_PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForURL('**/admin', { timeout: 5000 }).catch(() => {});
  check((await page.locator('h1').innerText()).startsWith('Welcome back'), 'signs in to the dashboard');
  check((await page.locator('.adm-stat', { hasText: 'Published posts' }).locator('b').innerText()) === '6', 'dashboard shows post counts');
  check((await page.locator('.adm-stat', { hasText: 'New enquiries' }).locator('b').innerText()) === '1', 'dashboard shows the new enquiry from the contact form');
  check(Number((await page.locator('.adm-traffic-sum b').first().innerText()).replace(/\D/g, '')) > 10, 'dashboard shows page views recorded by the website');
  check((await page.locator('.adm-ranked', { hasText: 'Top pages' }).locator('li').count()) >= 5, 'dashboard lists top pages');
  check(!(await page.locator('.adm-ranked', { hasText: 'Top pages' }).innerText()).includes('/totally/unknown'), 'error pages are not counted as page views');
  check((await page.locator('.adm-vitals li:not(.none)').count()) >= 2, 'dashboard shows Core Web Vitals from real page loads');
  await page.locator('.adm-range').getByRole('link', { name: '7 days' }).click();
  await page.waitForURL('**/admin?days=7');
  await page.locator('.adm-bars span').nth(6).waitFor({ timeout: 5000 }).catch(() => {});
  check((await page.locator('.adm-bars span').count()) === 7, 'traffic period can be switched to 7 days');
  if (SHOTS) await page.screenshot({ path: join(SHOTS, 'admin_dashboard.png'), fullPage: true });

  await page.locator('.adm-side nav').getByRole('link', { name: 'Posts' }).click();
  await page.waitForURL('**/admin/posts');
  check((await page.locator('.adm-table tbody tr').count()) === 6, 'posts list shows 6 posts');
  if (SHOTS) await page.screenshot({ path: join(SHOTS, 'admin_posts.png'), fullPage: true });
  await page.getByRole('link', { name: '+ New post' }).click();
  await page.waitForURL('**/admin/posts/new');
  await page.getByRole('button', { name: 'Create post' }).click();
  await page.locator('.adm-field.has-error').first().waitFor({ timeout: 5000 });
  check((await page.locator('.adm-field.has-error').count()) >= 5, 'empty post shows server-side field errors');
  check((await page.evaluate(() => document.activeElement?.name)) === 'title', 'focus moves to the first invalid field');
  check((await page.locator('.adm-field.has-error', { hasText: 'URL slug' }).locator('.adm-error').innerText()) === 'Slug is required.', 'each field shows its most relevant error');
  if (SHOTS) await page.screenshot({ path: join(SHOTS, 'admin_post_errors.png'), fullPage: false });
  expectingErrors = false;

  await page.getByLabel('Title').fill('Smoke test article');
  check((await page.getByLabel('URL slug').inputValue()) === 'smoke-test-article', 'slug follows the title');
  await page.getByLabel('Excerpt').fill('Created by the smoke test.');
  await page.getByLabel('Category').fill('Development');
  await page.getByLabel('Status').selectOption('published');
  const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAEklEQVR4nGP4z8CAFWEXHbQSACj/P8Fu7N9hAAAAAElFTkSuQmCC', 'base64');
  await page.locator('.adm-image input[type=file]').setInputFiles({ name: 'cover.png', mimeType: 'image/png', buffer: PNG });
  await page.locator('.adm-image .thumb img').waitFor({ timeout: 10000 });
  check((await page.locator('.adm-image .thumb img').getAttribute('src')).startsWith('/uploads/'), 'image upload shows the uploaded WebP');
  await page.locator('.adm-md textarea').fill('## First part\n\nHello **world**.\n\n## Second part\n\n> A callout');
  await page.getByRole('tab', { name: 'Preview' }).click();
  await page.locator('.adm-md-preview h2').first().waitFor({ timeout: 5000 });
  check((await page.locator('.adm-md-preview h2').count()) === 2, 'Markdown preview renders headings');
  await page.getByRole('tab', { name: 'Write' }).click();
  await page.getByRole('button', { name: 'Create post' }).click();
  await page.waitForURL(/\/admin\/posts\/\d+\?created=1/, { timeout: 5000 }).catch(() => {});
  check((await page.locator('.adm-status').innerText()).includes('saved'), 'creating a post saves and opens it');
  if (SHOTS) await page.screenshot({ path: join(SHOTS, 'admin_post_edit.png'), fullPage: true });
  const editUrl = page.url();

  await page.getByLabel('Title').fill('Smoke test article (edited)');
  await page.locator('.adm-side nav').getByRole('link', { name: 'Team' }).click();
  await page.waitForTimeout(300);
  check(dialogs.some((m) => m.startsWith('You have unsaved')) && page.url() === editUrl, 'unsaved changes prompt keeps you on the page');
  await page.keyboard.press(process.platform === 'darwin' ? 'Meta+s' : 'Control+s');
  await page.locator('.adm-status', { hasText: 'saved' }).waitFor({ timeout: 5000 }).catch(() => {});
  check((await page.locator('h1').innerText()) === 'Smoke test article (edited)', 'Cmd/Ctrl+S saves changes');

  const site = await context.newPage();
  await site.goto(BASE + '/blog/smoke-test-article', { waitUntil: 'networkidle' });
  check((await site.locator('h1').innerText()).toLowerCase() === 'smoke test article (edited)', 'published post appears on the website');
  check((await site.locator('.toc a').count()) === 2 && (await site.locator('.prose blockquote').count()) === 1, 'article renders Markdown (contents + callout)');
  check((await site.locator('.cover img').getAttribute('src')).startsWith('/uploads/'), 'article uses the uploaded cover image');
  check(/-480\.webp 480w, .+-960\.webp 960w, .+-1600\.webp 1600w$/.test(await site.locator('.cover source').getAttribute('srcset')), 'uploaded cover has a responsive srcset');
  check(await site.locator('.cover img').evaluate((img) => img.complete && img.naturalWidth > 0), 'uploaded cover loads');
  await site.close();

  await page.locator('.adm-side nav').getByRole('link', { name: 'Enquiries' }).click();
  await page.waitForURL('**/admin/enquiries');
  check((await page.locator('.adm-enquiry').count()) === 1 && (await page.locator('.adm-enquiry .msg').innerText()) === 'Smoke test', 'enquiries list shows the contact form message');
  await page.locator('.adm-enquiry select').selectOption('contacted');
  await page.waitForLoadState('networkidle');
  await page.reload({ waitUntil: 'networkidle' });
  check((await page.locator('.adm-enquiry select').inputValue()) === 'contacted', 'enquiry status change is saved');
  if (SHOTS) await page.screenshot({ path: join(SHOTS, 'admin_enquiries.png'), fullPage: false });
  if (SHOTS) {
    await page.goto(BASE + '/admin/solutions/1', { waitUntil: 'networkidle' });
    await page.screenshot({ path: join(SHOTS, 'admin_solution_edit.png'), fullPage: true });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(BASE + '/admin/posts', { waitUntil: 'networkidle' });
    await page.screenshot({ path: join(SHOTS, 'admin_mobile.png') });
    await page.setViewportSize({ width: 1366, height: 900 });
  }

  await page.goto(editUrl.split('?')[0], { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'Delete' }).click();
  await page.waitForURL('**/admin/posts?deleted=1', { timeout: 5000 }).catch(() => {});
  check((await page.locator('.adm-table tbody tr').count()) === 6, 'deleting a post returns to the list');

  await page.getByRole('button', { name: 'Sign out' }).click();
  await page.waitForURL('**/admin/login');
  expectingErrors = true;
  await page.goto(BASE + '/admin/posts', { waitUntil: 'networkidle' });
  expectingErrors = false;
  check(page.url().endsWith('/admin/login?next=%2Fadmin%2Fposts'), 'after signing out, admin pages require sign-in again');
  await page.setViewportSize({ width: 1366, height: 900 });

  console.log('Mobile');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'Open menu' }).click();
  check(await page.locator('#mnav').evaluate((el) => el.classList.contains('open')), 'burger opens mobile menu');
  await page.locator('#mnav').getByRole('link', { name: 'About' }).click();
  await page.waitForURL('**/about');
  check(!(await page.locator('#mnav').evaluate((el) => el.classList.contains('open'))), 'mobile menu closes after navigating');
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  check(overflow <= 0, `no horizontal overflow on mobile (${overflow}px)`);
  if (SHOTS) await page.screenshot({ path: join(SHOTS, 'mobile_about.png'), fullPage: false });

  console.log('Errors');
  const unexpected = errors.filter((e) => !/does-not-exist|totally\/unknown/.test(e));
  check(unexpected.length === 0, `no console/page/network errors${unexpected.length ? `:\n      ${unexpected.join('\n      ')}` : ''}`);
} catch (err) {
  failures.push(err.message);
  console.error(err);
} finally {
  await browser.close();
  stopAll();
}

console.log(failures.length ? `\n${failures.length} check(s) failed` : '\nAll smoke checks passed');
process.exit(failures.length ? 1 : 0);
