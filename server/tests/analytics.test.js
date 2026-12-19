import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { pageViews, webVitals } from '../src/db/schema.js';
import { createAnalyticsService, rateVital } from '../src/modules/analytics/analytics.service.js';
import { createTestContext } from './helpers.js';

let ctx;
beforeAll(async () => {
  ctx = await createTestContext();
});
afterAll(async () => {
  await ctx.close();
});

const BROWSER = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const send = (body, headers = {}) =>
  request(ctx.app).post('/api/metrics').set('User-Agent', BROWSER).set('Host', 'allyticlabs.com').set(headers).send(body);
const rows = async (table) => ctx.database.db.select().from(table);

describe('POST /api/metrics', () => {
  it('records a page view with only the path, device and external referrer host', async () => {
    const res = await send({ type: 'pageview', path: '/blog/x?utm_source=mail&email=a@b.c#top', device: 'mobile', referrer: 'https://www.google.com/search?q=private' });
    expect(res.status).toBe(204);
    const [row] = await rows(pageViews);
    expect(row).toMatchObject({ path: '/blog/x', device: 'mobile', referrerHost: 'www.google.com' });
    expect(Object.keys(row).sort()).toEqual(['createdAt', 'device', 'id', 'path', 'referrerHost']); // nothing else is stored
  });

  it('drops internal and non-web referrers', async () => {
    await send({ type: 'pageview', path: '/about', device: 'desktop', referrer: 'https://allyticlabs.com/blog' });
    await send({ type: 'pageview', path: '/about', device: 'desktop', referrer: 'android-app://com.example' });
    const about = (await rows(pageViews)).filter((r) => r.path === '/about');
    expect(about).toHaveLength(2);
    expect(about.every((r) => r.referrerHost === null)).toBe(true);
  });

  it.each([
    ['Do Not Track', { DNT: '1' }],
    ['Global Privacy Control', { 'Sec-GPC': '1' }],
    ['a crawler', { 'User-Agent': 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)' }],
    ['Lighthouse', { 'User-Agent': 'Mozilla/5.0 Chrome-Lighthouse' }],
    ['a headless test browser', { 'User-Agent': 'Mozilla/5.0 HeadlessChrome/131.0' }],
  ])('accepts but does not store visits with %s', async (_label, headers) => {
    const before = (await rows(pageViews)).length;
    expect((await send({ type: 'pageview', path: '/', device: 'desktop' }, headers)).status).toBe(204);
    expect(await rows(pageViews)).toHaveLength(before);
  });

  it('ignores admin pages', async () => {
    const before = (await rows(pageViews)).length;
    await send({ type: 'pageview', path: '/admin/posts', device: 'desktop' });
    expect(await rows(pageViews)).toHaveLength(before);
  });

  it('accepts beacons sent as text/plain', async () => {
    const res = await request(ctx.app)
      .post('/api/metrics')
      .set('User-Agent', BROWSER)
      .set('Content-Type', 'text/plain;charset=UTF-8')
      .send(JSON.stringify({ type: 'vitals', path: '/', device: 'tablet', metrics: [{ name: 'TTFB', value: 300 }] }));
    expect(res.status).toBe(204);
    expect((await rows(webVitals)).some((r) => r.name === 'TTFB' && r.device === 'tablet')).toBe(true);
  });

  it('validates events', async () => {
    expect((await send({ type: 'pageview', path: 'no-slash', device: 'desktop' })).status).toBe(400);
    expect((await send({ type: 'pageview', path: '/', device: 'fridge' })).status).toBe(400);
    expect((await send({ type: 'vitals', path: '/', device: 'desktop', metrics: [{ name: 'FID', value: 10 }] })).status).toBe(400);
    expect((await send({ type: 'vitals', path: '/', device: 'desktop', metrics: [{ name: 'LCP', value: -1 }] })).status).toBe(400);
    expect((await send({ type: 'other' })).status).toBe(400);
  });

  it('records Core Web Vitals', async () => {
    const res = await send({ type: 'vitals', path: '/', device: 'desktop', metrics: [{ name: 'LCP', value: 1200 }, { name: 'CLS', value: 0.02 }] });
    expect(res.status).toBe(204);
    const stored = (await rows(webVitals)).filter((r) => r.device === 'desktop');
    expect(stored.map((r) => [r.name, r.value]).sort()).toEqual([['CLS', 0.02], ['LCP', 1200]]);
  });
});

describe('GET /api/admin/analytics', () => {
  it('requires sign-in', async () => {
    expect((await request(ctx.app).get('/api/admin/analytics')).status).toBe(401);
  });

  it('summarises traffic and vitals for editors and admins', async () => {
    for (const value of [1000, 2000, 3000, 5000]) await send({ type: 'vitals', path: '/', device: 'mobile', metrics: [{ name: 'LCP', value }] });
    const editor = await ctx.signIn('editor');
    const res = await editor.get('/api/admin/analytics?days=7');
    expect(res.status).toBe(200);
    const s = res.body.data;
    expect(s.days).toBe(7);
    expect(s.daily).toHaveLength(7);
    expect(s.totalViews).toBe(3);
    expect(s.daily.at(-1).views).toBe(3);
    expect(s.topPages[0]).toEqual({ path: '/about', views: 2 });
    expect(s.referrers).toEqual([{ host: 'www.google.com', views: 1 }]);
    expect(s.devices).toEqual({ mobile: 1, tablet: 0, desktop: 2 });
    const lcp = s.vitals.find((v) => v.name === 'LCP');
    // LCP samples 1200, 1000, 2000, 3000, 5000 → p75 = 3000 → "needs improvement"
    expect(lcp).toEqual({ name: 'LCP', p75: 3000, samples: 5, rating: 'needs-improvement' });
    expect(s.vitals.find((v) => v.name === 'INP')).toEqual({ name: 'INP', p75: null, samples: 0, rating: null });
  });

  it('only accepts 7, 30 or 90 days', async () => {
    const admin = await ctx.signIn('admin');
    expect((await admin.get('/api/admin/analytics?days=365')).status).toBe(400);
  });
});

describe('analytics retention', () => {
  it('deletes rows older than about 13 months', async () => {
    const old = new Date(Date.now() - 500 * 86_400_000);
    await ctx.database.db.insert(pageViews).values({ path: '/old', device: 'desktop', createdAt: old });
    await ctx.database.db.insert(webVitals).values({ name: 'LCP', value: 1, path: '/old', device: 'desktop', createdAt: old });
    expect(await createAnalyticsService(ctx.database.db).prune()).toBe(2);
    expect((await rows(pageViews)).some((r) => r.path === '/old')).toBe(false);
  });

  it('rates vitals with the Core Web Vitals thresholds', () => {
    expect(rateVital('INP', 200)).toBe('good');
    expect(rateVital('CLS', 0.2)).toBe('needs-improvement');
    expect(rateVital('TTFB', 2000)).toBe('poor');
  });
});
