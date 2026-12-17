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
  { cwd: SERVER_DIR, env: { ...process.env, NODE_ENV: 'development', PORT: String(API_PORT), PGLITE_DIR: ':memory:', LOG_LEVEL: 'info', DATABASE_URL: '', CORS_ORIGINS: BASE, UPLOAD_DIR: uploadDir, ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_NAME: 'Smoke Admin' } },
  (out) => out.includes('listening') || out.includes(String(API_PORT)),
  'api',
);
// Website: `vite preview` proxies /api to the API above (preview inherits server.proxy).
await start(
  'npx',
  ['vite', 'preview', '--port', String(PORT), '--strictPort'],
  { env: { ...process.env, API_PROXY_TARGET: `http://localhost:${API_PORT}` } },
  (out) => out.includes(String(PORT)),
  'web',
);

const browser = await chromium.launch({ channel: process.env.SMOKE_CHANNEL || 'chrome', headless: true });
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

try {
  console.log('Routes');
  for (const [path, h1, title] of routes) {
    await page.goto(BASE + path, { waitUntil: 'networkidle' });
    const text = (await page.locator('h1').first().getAttribute('aria-label')) ?? (await page.locator('h1').first().innerText());
    check(text.replace(/\s+/g, ' ').trim().toLowerCase() === h1.toLowerCase(), `${path} renders h1 "${h1}"`);
    if (title) check((await page.title()) === title, `${path} title is "${title}"`);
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
  expectingErrors = true;
  await page.route('**/api/case-studies', (route) => route.fulfill({ status: 503, contentType: 'application/json', body: '{"error":{"code":"UNAVAILABLE","message":"Down for maintenance."}}' }));
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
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
