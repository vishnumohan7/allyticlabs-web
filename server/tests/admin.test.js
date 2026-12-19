import sharp from 'sharp';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { createTestContext, TEST_PASSWORD } from './helpers.js';

let ctx;
let admin;
let editor;
beforeAll(async () => {
  ctx = await createTestContext();
  admin = await ctx.signIn('admin');
  editor = await ctx.signIn('editor');
});
afterAll(async () => {
  await ctx.close();
});

const newPost = {
  slug: 'hello-admin',
  title: 'Hello from the admin',
  excerpt: 'Written in the admin area.',
  category: 'Development',
  img: 'blog-ai-ml.jpg',
  bodyMarkdown: '## First section\n\nSome **bold** text.\n\n<script>alert(1)</script>\n\n## Second section\n\n- one\n- two',
  status: 'draft',
};

describe('auth', () => {
  it('signs in, reports the current user and signs out', async () => {
    await ctx.users.create({ email: 'Mixed@Example.com', name: 'Mixed', password: TEST_PASSWORD, role: 'editor' });
    const agent = request.agent(ctx.app);
    const login = await agent.post('/api/auth/login').send({ email: 'mixed@example.COM', password: TEST_PASSWORD });
    expect(login.status).toBe(200);
    expect(login.body.data).toMatchObject({ email: 'mixed@example.com', role: 'editor' });
    expect(login.body.data.passwordHash).toBeUndefined();

    const cookie = login.headers['set-cookie'][0];
    expect(cookie).toMatch(/^al_session=/);
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Strict/i);
    expect(cookie).toMatch(/Path=\/api/);

    expect((await agent.get('/api/auth/me')).body.data.email).toBe('mixed@example.com');
    expect((await agent.post('/api/auth/logout')).status).toBe(204);
    expect((await agent.get('/api/auth/me')).body).toEqual({ data: null });
  });

  it('gives the same answer for a wrong password and an unknown email', async () => {
    const wrong = await request(ctx.app).post('/api/auth/login').send({ email: 'admin1@example.com', password: 'nope-nope-nope' });
    const unknown = await request(ctx.app).post('/api/auth/login').send({ email: 'ghost@example.com', password: 'nope-nope-nope' });
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrong.body).toEqual(unknown.body);
    expect(wrong.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('rejects tampered or missing session cookies', async () => {
    expect((await request(ctx.app).get('/api/admin/stats')).status).toBe(401);
    const res = await request(ctx.app).get('/api/admin/stats').set('Cookie', 'al_session=eyJhbGciOiJIUzI1NiJ9.e30.invalid');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('blocks state-changing requests from other origins', async () => {
    const res = await admin.post('/api/admin/posts').set('Origin', 'https://evil.example').send(newPost);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('BAD_ORIGIN');
  });

  it('locks out deactivated users immediately', async () => {
    const agent = await ctx.signIn('editor');
    const { users } = await import('../src/db/schema.js');
    const { like } = await import('drizzle-orm');
    await ctx.database.db.update(users).set({ isActive: false }).where(like(users.email, 'editor3@%'));
    expect((await agent.get('/api/admin/stats')).status).toBe(401);
  });

  it('rate-limits repeated failed sign-ins', async () => {
    const limited = await createTestContext({ rateLimit: true });
    try {
      let res;
      for (let i = 0; i < 11; i++) res = await request(limited.app).post('/api/auth/login').send({ email: 'x@example.com', password: 'wrong-password' });
      expect(res.status).toBe(429);
    } finally {
      await limited.close();
    }
  });
});

describe('roles', () => {
  it('lets editors manage content but not leads', async () => {
    expect((await editor.get('/api/admin/posts')).status).toBe(200);
    expect((await editor.get('/api/admin/enquiries')).status).toBe(403);
    expect((await editor.get('/api/admin/subscribers')).status).toBe(403);
    const stats = await editor.get('/api/admin/stats');
    expect(stats.body.data.posts).toBeDefined();
    expect(stats.body.data.enquiries).toBeUndefined();
  });

  it('gives admins dashboard lead counts', async () => {
    const stats = await admin.get('/api/admin/stats');
    expect(stats.body.data).toMatchObject({ posts: { published: 6, draft: 0 }, solutions: 6, enquiries: { new: 0 }, subscribers: 0 });
  });
});

describe('posts (admin)', () => {
  let id;

  it('creates a draft that stays off the public site', async () => {
    const res = await editor.post('/api/admin/posts').send(newPost);
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ slug: 'hello-admin', status: 'draft', publishedAt: null, readMinutes: 1 });
    id = res.body.data.id;
    expect((await request(ctx.app).get('/api/posts/hello-admin')).status).toBe(404);
  });

  it('publishes it with sanitised, rendered Markdown', async () => {
    const res = await editor.put(`/api/admin/posts/${id}`).send({ ...newPost, status: 'published' });
    expect(res.status).toBe(200);
    expect(res.body.data.publishedAt).toBeTruthy();

    const pub = await request(ctx.app).get('/api/posts/hello-admin');
    expect(pub.status).toBe(200);
    expect(pub.body.data.bodyHtml).toContain('<strong>bold</strong>');
    expect(pub.body.data.bodyHtml).not.toContain('<script');
    expect(pub.body.data.toc.map((t) => t.id)).toEqual(['first-section', 'second-section']);
  });

  it('reports invalid fields and duplicate slugs per field', async () => {
    const bad = await editor.post('/api/admin/posts').send({ ...newPost, slug: 'Not A Slug!', title: '', img: 'javascript:alert(1)' });
    expect(bad.status).toBe(400);
    expect(bad.body.error.details.map((d) => d.field).sort()).toEqual(['img', 'slug', 'title']);

    const dup = await editor.post('/api/admin/posts').send(newPost);
    expect(dup.status).toBe(409);
    expect(dup.body.error.details).toEqual([{ field: 'slug', message: expect.stringContaining('already used') }]);
  });

  it('ignores fields the client may not set', async () => {
    const res = await editor.put(`/api/admin/posts/${id}`).send({ ...newPost, id: 999, readMinutes: 99, createdAt: '2000-01-01T00:00:00Z' });
    expect(res.body.data.id).toBe(id);
    expect(res.body.data.readMinutes).toBe(1);
  });

  it('lists, searches and deletes', async () => {
    const list = await editor.get('/api/admin/posts?q=hello');
    expect(list.body.data.map((p) => p.slug)).toEqual(['hello-admin']);
    expect(list.body.data[0].bodyMarkdown).toBeUndefined();
    expect((await editor.delete(`/api/admin/posts/${id}`)).status).toBe(204);
    expect((await editor.get(`/api/admin/posts/${id}`)).status).toBe(404);
  });

  it('previews Markdown with the public renderer', async () => {
    const res = await editor.post('/api/admin/markdown/preview').send({ markdown: '## Hi\n\n[x](javascript:alert(1))' });
    expect(res.body.data.html).toContain('<h2 id="hi">Hi</h2>');
    expect(res.body.data.html).not.toContain('javascript:');
  });
});

describe('other content (admin)', () => {
  it('updates a solution and the public API reflects it', async () => {
    const { body } = await editor.get('/api/admin/solutions?q=document');
    const [{ id }] = body.data;
    const full = (await editor.get(`/api/admin/solutions/${id}`)).body.data;
    const { slug, summary, intro, img, industries, capabilities, useCases, deliverables, sortOrder, isPublished } = full;
    const res = await editor
      .put(`/api/admin/solutions/${id}`)
      .send({ slug, title: 'AI Document Processing 2.0', summary, intro, img, industries, capabilities, useCases, deliverables, sortOrder, isPublished });
    expect(res.status).toBe(200);
    expect((await request(ctx.app).get(`/api/solutions/${slug}`)).body.data.title).toBe('AI Document Processing 2.0');
  });

  it('validates nested fields and allowed values', async () => {
    const res = await editor.post('/api/admin/solutions').send({
      slug: 'new-one', title: 'New', summary: 'S', intro: 'I', img: 'x.jpg', industries: ['mars'], capabilities: [{ title: '', text: 'x' }],
    });
    expect(res.status).toBe(400);
    expect(res.body.error.details.map((d) => d.field).sort()).toEqual(['capabilities.0.title', 'industries.0']);
  });

  it('hides unpublished team members from the public site', async () => {
    const created = await editor.post('/api/admin/team').send({ name: 'Hidden Person', role: 'Engineer', img: 'team-1.jpg', isPublished: false, linkedinUrl: '' });
    expect(created.status).toBe(201);
    expect(created.body.data.linkedinUrl).toBeNull();
    const team = await request(ctx.app).get('/api/team');
    expect(team.body.data.map((m) => m.name)).not.toContain('Hidden Person');
  });

  it('rejects non-https LinkedIn links', async () => {
    const res = await editor.post('/api/admin/team').send({ name: 'X', role: 'Y', img: 'team-1.jpg', linkedinUrl: 'javascript:alert(1)' });
    expect(res.status).toBe(400);
    expect(res.body.error.details[0].field).toBe('linkedinUrl');
  });
});

describe('leads (admin)', () => {
  it('lists enquiries with counts and updates their status', async () => {
    await request(ctx.app).post('/api/enquiries').send({ name: 'Grace', email: 'grace@example.com', service: 'Machine Learning', message: 'Hi' });
    const list = await admin.get('/api/admin/enquiries?status=new');
    expect(list.status).toBe(200);
    expect(list.body.meta.counts.new).toBe(1);
    const [enquiry] = list.body.data;
    const res = await admin.patch(`/api/admin/enquiries/${enquiry.id}`).send({ status: 'contacted' });
    expect(res.body.data.status).toBe('contacted');
    expect((await admin.patch(`/api/admin/enquiries/${enquiry.id}`).send({ status: 'lost' })).status).toBe(400);
  });

  it('exports subscribers as CSV, guarding against spreadsheet formulas', async () => {
    await request(ctx.app).post('/api/newsletter').send({ email: 'reader@example.com' });
    const { newsletterSubscribers } = await import('../src/db/schema.js');
    await ctx.database.db.insert(newsletterSubscribers).values({ email: '=cmd@example.com' });
    const res = await admin.get('/api/admin/subscribers/export.csv');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/text\/csv/);
    expect(res.headers['content-disposition']).toMatch(/attachment; filename="subscribers-/);
    expect(res.text).toMatch(/^email,subscribed_at\r\n/);
    expect(res.text).toContain('reader@example.com,');
    expect(res.text).toContain("'=cmd@example.com");
  });
});

describe('uploads', () => {
  it('resizes, converts to WebP and serves the image', async () => {
    const png = await sharp({ create: { width: 3000, height: 1500, channels: 3, background: '#ff8866' } }).png().toBuffer();
    const res = await editor.post('/api/admin/uploads').attach('file', png, { filename: '../../evil.png', contentType: 'image/png' });
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ width: 1600, height: 800, url: expect.stringMatching(/^\/uploads\/\d{4}\/\d{2}\/[\w-]+-1600\.webp$/) });
    expect(existsSync(join(ctx.uploadDir, res.body.data.url.replace('/uploads/', '')))).toBe(true);
    const file = res.body.data.url.replace('/uploads/', '');
    expect(file).toMatch(/-1600\.webp$/);
    for (const w of [960, 480]) expect(existsSync(join(ctx.uploadDir, file.replace('-1600.webp', `-${w}.webp`)))).toBe(true);

    const served = await request(ctx.app).get(res.body.data.url);
    expect(served.status).toBe(200);
    expect(served.headers['content-type']).toBe('image/webp');
    expect(served.headers['cache-control']).toMatch(/immutable/);
    expect(served.headers['cross-origin-resource-policy']).toBe('cross-origin');
  });

  it('rejects files that are not images', async () => {
    const fake = await editor.post('/api/admin/uploads').attach('file', Buffer.from('<?php echo 1;'), { filename: 'x.png', contentType: 'image/png' });
    expect(fake.status).toBe(400);
    expect(fake.body.error.code).toBe('INVALID_IMAGE');
    const svg = await editor.post('/api/admin/uploads').attach('file', Buffer.from('<svg/>'), { filename: 'x.svg', contentType: 'image/svg+xml' });
    expect(svg.status).toBe(415);
  });

  it('requires a signed-in user', async () => {
    const res = await request(ctx.app).post('/api/admin/uploads').attach('file', Buffer.from('x'), 'x.png');
    expect(res.status).toBe(401);
  });

  it('returns JSON 404s for missing upload files', async () => {
    const res = await request(ctx.app).get('/uploads/2026/01/missing.webp');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});
