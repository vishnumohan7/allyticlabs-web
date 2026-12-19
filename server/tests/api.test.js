import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { count, eq } from 'drizzle-orm';
import { enquiries, newsletterSubscribers, posts } from '../src/db/schema.js';
import { createTestContext } from './helpers.js';

let ctx;
beforeAll(async () => {
  ctx = await createTestContext();
});
afterAll(async () => {
  await ctx.close();
});

const validEnquiry = {
  name: 'Ada Lovelace',
  email: 'ada@example.com',
  phone: '+91 98765 43210',
  service: 'Machine Learning',
  message: 'We would like a demand forecasting model.',
};

describe('platform', () => {
  it('reports health with database status', async () => {
    const res = await request(ctx.app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: 'ok', db: 'up' });
    expect(res.headers['cache-control']).toBe('no-store');
  });

  it('sets security headers, a request id and hides the framework', async () => {
    const res = await request(ctx.app).get('/api/health');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-request-id']).toMatch(/^[\w-]{8,}$/);
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('echoes a valid incoming X-Request-Id', async () => {
    const res = await request(ctx.app).get('/api/health').set('X-Request-Id', 'abc12345-trace');
    expect(res.headers['x-request-id']).toBe('abc12345-trace');
  });

  it('allows the configured origin via CORS and ignores others', async () => {
    const ok = await request(ctx.app).get('/api/solutions').set('Origin', 'http://localhost:5173');
    expect(ok.headers['access-control-allow-origin']).toBe('http://localhost:5173');
    const other = await request(ctx.app).get('/api/solutions').set('Origin', 'https://evil.example');
    expect(other.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('returns a JSON 404 for unknown routes', async () => {
    const res = await request(ctx.app).get('/api/nope');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('rejects malformed JSON with a 400', async () => {
    const res = await request(ctx.app).post('/api/enquiries').set('Content-Type', 'application/json').send('{"name":');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_JSON');
  });

  it('rejects oversized bodies with a 413', async () => {
    const res = await request(ctx.app).post('/api/enquiries').send({ ...validEnquiry, message: 'x'.repeat(30_000) });
    expect(res.status).toBe(413);
  });
});

describe('solutions', () => {
  it('lists published solutions in order, without detail fields', async () => {
    const res = await request(ctx.app).get('/api/solutions');
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(6);
    expect(res.body.data[0]).toMatchObject({ slug: 'ai-document-processing', title: 'AI Document Processing' });
    expect(res.body.data[0].intro).toBeUndefined();
    expect(res.headers['cache-control']).toMatch(/public, max-age=60/);
  });

  it('returns 304 when the ETag matches', async () => {
    const first = await request(ctx.app).get('/api/solutions');
    const second = await request(ctx.app).get('/api/solutions').set('If-None-Match', first.headers.etag);
    expect(second.status).toBe(304);
  });

  it('returns a solution with prev/next (wrapping) and related', async () => {
    const res = await request(ctx.app).get('/api/solutions/ai-document-processing');
    expect(res.status).toBe(200);
    expect(res.body.data.capabilities[0]).toEqual({ title: 'Smart data extraction', text: expect.any(String) });
    expect(res.body.meta).toMatchObject({ index: 0, prev: { slug: 'smart-commerce' }, next: { slug: 'predictive-analytics' } });
    expect(res.body.meta.related).toHaveLength(3);
  });

  it('404s for an unknown solution', async () => {
    const res = await request(ctx.app).get('/api/solutions/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.body.error).toEqual({ code: 'NOT_FOUND', message: 'Solution not found' });
  });
});

describe('posts', () => {
  it('lists posts newest first without bodies, with categories and pagination meta', async () => {
    const res = await request(ctx.app).get('/api/posts');
    expect(res.status).toBe(200);
    expect(res.body.data[0].slug).toBe('ai-ml-mobile-apps'); // the only dated post sorts first
    expect(res.body.data[0].body).toBeUndefined();
    expect(res.body.meta).toMatchObject({ page: 1, limit: 12, total: 6, pages: 1 });
    expect(res.body.meta.categories).toEqual(['AI & ML', 'Analytics', 'Development', 'Marketing', 'Security']);
  });

  it('filters by category, featured and search text', async () => {
    const byCat = await request(ctx.app).get('/api/posts').query({ category: 'Security' });
    expect(byCat.body.data.map((p) => p.slug)).toEqual(['cyber-security-basics']);
    const featured = await request(ctx.app).get('/api/posts').query({ featured: 'true', limit: 1 });
    expect(featured.body.data.map((p) => p.slug)).toEqual(['ai-ml-mobile-apps']);
    const search = await request(ctx.app).get('/api/posts').query({ q: 'RETAIL' });
    expect(search.body.data.map((p) => p.slug)).toEqual(['predictive-analytics-retail']);
  });

  it('treats LIKE wildcards in search literally', async () => {
    const res = await request(ctx.app).get('/api/posts').query({ q: '%' });
    expect(res.body.data).toHaveLength(0);
  });

  it('paginates', async () => {
    const res = await request(ctx.app).get('/api/posts').query({ limit: 4, page: 2 });
    expect(res.body.data).toHaveLength(2);
    expect(res.body.meta).toMatchObject({ page: 2, pages: 2, total: 6 });
  });

  it('validates query parameters', async () => {
    const res = await request(ctx.app).get('/api/posts').query({ limit: 500 });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details[0].field).toBe('limit');
  });

  it('returns a full article (rendered HTML + table of contents) with related posts, same category first', async () => {
    const res = await request(ctx.app).get('/api/posts/ai-ml-mobile-apps');
    expect(res.status).toBe(200);
    expect(res.body.data.bodyMarkdown).toBeUndefined();
    expect(res.body.data.bodyHtml).toContain('<h2 id="why-ai-belongs-in-your-app">Why AI belongs in your app</h2>');
    expect(res.body.data.bodyHtml).toContain('<li>');
    expect(res.body.data.toc).toHaveLength(4);
    expect(res.body.data.toc[0]).toEqual({ id: 'why-ai-belongs-in-your-app', text: 'Why AI belongs in your app' });
    expect(res.body.meta.related).toHaveLength(3);
    expect(res.body.meta.related[0].category).toBe('AI & ML');
  });

  it('hides drafts and future-dated posts', async () => {
    await ctx.database.db.update(posts).set({ status: 'draft' }).where(eq(posts.slug, 'data-driven-marketing'));
    await ctx.database.db.update(posts).set({ publishedAt: new Date(Date.now() + 86_400_000) }).where(eq(posts.slug, 'web-vs-mobile-app'));
    const list = await request(ctx.app).get('/api/posts');
    expect(list.body.data.map((p) => p.slug)).not.toContain('data-driven-marketing');
    expect(list.body.data.map((p) => p.slug)).not.toContain('web-vs-mobile-app');
    expect((await request(ctx.app).get('/api/posts/data-driven-marketing')).status).toBe(404);
    await ctx.database.db.update(posts).set({ status: 'published' }).where(eq(posts.slug, 'data-driven-marketing'));
    await ctx.database.db.update(posts).set({ publishedAt: null }).where(eq(posts.slug, 'web-vs-mobile-app'));
  });
});

describe('content collections', () => {
  it.each([
    ['/api/case-studies', 3],
    ['/api/testimonials', 2],
    ['/api/team', 8],
  ])('GET %s returns %i items', async (path, n) => {
    const res = await request(ctx.app).get(path);
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(n);
  });
});

describe('sitemap', () => {
  it('lists published solutions and live, non-sample posts with their last change', async () => {
    const res = await request(ctx.app).get('/api/sitemap');
    expect(res.status).toBe(200);
    const { solutions, posts: postRows } = res.body.data;
    expect(solutions).toHaveLength(6);
    expect(solutions[0]).toEqual({ slug: expect.any(String), updatedAt: expect.any(String) });
    const [{ total: liveRealPosts }] = await ctx.database.db
      .select({ total: count() })
      .from(posts)
      .where(eq(posts.isSample, false));
    expect(postRows).toHaveLength(liveRealPosts);
    expect(postRows.every((p) => p.slug && p.category && p.updatedAt)).toBe(true);
  });
});

describe('enquiries', () => {
  it('stores a valid enquiry and emails the team', async () => {
    const res = await request(ctx.app).post('/api/enquiries').set('User-Agent', 'vitest').send(validEnquiry);
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ received: true, id: expect.stringMatching(/^[0-9a-f-]{36}$/) });
    const [row] = await ctx.database.db.select().from(enquiries).where(eq(enquiries.id, res.body.data.id));
    expect(row).toMatchObject({ name: 'Ada Lovelace', service: 'Machine Learning', status: 'new', userAgent: 'vitest' });
    await new Promise((r) => setTimeout(r, 10));
    expect(ctx.sent.at(-1)).toMatchObject({ to: 'team@example.com', replyTo: 'ada@example.com', subject: 'New enquiry: Machine Learning — Ada Lovelace' });
  });

  it('trims input and stores an empty phone as null', async () => {
    const res = await request(ctx.app).post('/api/enquiries').send({ ...validEnquiry, name: '  Grace  ', phone: '' });
    const [row] = await ctx.database.db.select().from(enquiries).where(eq(enquiries.id, res.body.data.id));
    expect(row.name).toBe('Grace');
    expect(row.phone).toBeNull();
  });

  it('returns field-level validation errors', async () => {
    const res = await request(ctx.app).post('/api/enquiries').send({ name: '', email: 'nope', service: 'Gardening', message: '' });
    expect(res.status).toBe(400);
    const fields = res.body.error.details.map((d) => d.field).sort();
    expect(fields).toEqual(['email', 'message', 'name', 'service']);
  });

  it('rejects header-injection attempts in the name', async () => {
    const res = await request(ctx.app).post('/api/enquiries').send({ ...validEnquiry, name: 'Eve\r\nBcc: victim@example.com' });
    expect(res.status).toBe(400);
  });

  it('silently discards honeypot submissions', async () => {
    const before = (await ctx.database.db.select({ n: count() }).from(enquiries))[0].n;
    const res = await request(ctx.app).post('/api/enquiries').send({ ...validEnquiry, website: 'http://spam.example' });
    expect(res.status).toBe(201);
    expect(res.body.data).toEqual({ received: true });
    const after = (await ctx.database.db.select({ n: count() }).from(enquiries))[0].n;
    expect(after).toBe(before);
  });
});

describe('newsletter', () => {
  it('subscribes idempotently and normalises the email', async () => {
    const a = await request(ctx.app).post('/api/newsletter').send({ email: ' Reader@Example.com ' });
    const b = await request(ctx.app).post('/api/newsletter').send({ email: 'reader@example.com' });
    expect(a.status).toBe(200);
    expect(b.body).toEqual({ data: { subscribed: true } });
    const rows = await ctx.database.db.select().from(newsletterSubscribers).where(eq(newsletterSubscribers.email, 'reader@example.com'));
    expect(rows).toHaveLength(1);
  });

  it('rejects an invalid email', async () => {
    const res = await request(ctx.app).post('/api/newsletter').send({ email: 'not-an-email' });
    expect(res.status).toBe(400);
  });
});

describe('rate limiting', () => {
  it('limits enquiries per client', async () => {
    const limited = await createTestContext({ rateLimit: true });
    try {
      for (let i = 0; i < 5; i++) {
        expect((await request(limited.app).post('/api/enquiries').send(validEnquiry)).status).toBe(201);
      }
      const res = await request(limited.app).post('/api/enquiries').send(validEnquiry);
      expect(res.status).toBe(429);
      expect(res.body.error.code).toBe('RATE_LIMITED');
      expect(res.headers.ratelimit).toBeDefined();
    } finally {
      await limited.close();
    }
  });
});
