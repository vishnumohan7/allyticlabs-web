// Browser smoke test: loads every route of the production build and exercises the key interactions.
// Usage: npm run build && npm run test:smoke   (uses the locally installed Google Chrome; set SMOKE_CHANNEL to override)
// Optional: SMOKE_SHOTS=/some/dir to save full-page screenshots.
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright-core';

const PORT = 4179;
const BASE = `http://localhost:${PORT}`;
const SHOTS = process.env.SMOKE_SHOTS;
const failures = [];
const check = (cond, msg) => {
  if (!cond) failures.push(msg);
  console.log(`${cond ? '  ✓' : '  ✗'} ${msg}`);
};

const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
await new Promise((resolve, reject) => {
  const t = setTimeout(() => reject(new Error('preview server did not start')), 20000);
  server.stdout.on('data', (d) => d.toString().includes(String(PORT)) && (clearTimeout(t), resolve()));
});

const browser = await chromium.launch({ channel: process.env.SMOKE_CHANNEL || 'chrome', headless: true });
const context = await browser.newContext({ viewport: { width: 1366, height: 900 } });
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
page.on('console', (m) => m.type() === 'error' && errors.push(`console: ${m.text()}`));
page.on('response', (r) => r.status() >= 400 && errors.push(`HTTP ${r.status()}: ${r.url()}`));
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
  await page.getByRole('button', { name: 'Send enquiry' }).click();
  await page.locator('.form-msg').waitFor({ timeout: 5000 });
  check((await page.locator('.form-msg').innerText()).startsWith('Thanks!'), 'valid contact form shows confirmation');
  await page.locator('.ft .nl input').fill('reader@example.com');
  await page.locator('.ft .nl button').click();
  await page.waitForTimeout(700);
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
  await page.getByRole('button', { name: 'Security' }).click();
  await page.waitForURL('**/blog?category=Security', { timeout: 3000 }).catch(() => {});
  check(page.url().endsWith('/blog?category=Security'), 'blog category filter is reflected in the URL');
  check((await page.locator('.bcard').count()) === 1, 'Security filter shows 1 article');
  await page.getByPlaceholder('Search articles').fill('zzzz');
  await page.waitForTimeout(300);
  check((await page.locator('.empty').count()) === 1, 'search with no matches shows empty state');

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
  server.kill();
}

console.log(failures.length ? `\n${failures.length} check(s) failed` : '\nAll smoke checks passed');
process.exit(failures.length ? 1 : 0);
