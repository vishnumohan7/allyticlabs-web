import { Router } from 'express';
import { and, count, desc, eq, ilike, or, sql } from 'drizzle-orm';
import { z } from 'zod';
import { caseStudies, enquiries, newsletterSubscribers, posts, solutions, teamMembers, testimonials } from '../../db/schema.js';
import { notFound } from '../../lib/errors.js';
import { likePattern } from '../../lib/sql.js';
import { validate } from '../../middleware/validate.js';

export const ENQUIRY_STATUSES = ['new', 'contacted', 'closed', 'spam'];
const SUBSCRIBER_STATUSES = ['subscribed', 'unsubscribed'];

const paging = {
  q: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).max(1000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
};

async function paginate(db, table, { where, orderBy, page, limit }) {
  const [items, [{ total }]] = await Promise.all([
    db.select().from(table).where(where).orderBy(...orderBy).limit(limit).offset((page - 1) * limit),
    db.select({ total: count() }).from(table).where(where),
  ]);
  return { items, meta: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) } };
}

async function countBy(db, column, table) {
  const rows = await db.select({ key: column, n: count() }).from(table).groupBy(column);
  return Object.fromEntries(rows.map((r) => [r.key, r.n]));
}

/** Protects spreadsheet apps from formula injection (=, +, -, @ at the start of a cell). */
const csvCell = (v) => {
  let s = v == null ? '' : v instanceof Date ? v.toISOString() : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** GET / (filters: status, q) · PATCH /:id { status } */
export function enquiriesAdminRouter({ db }) {
  const router = Router();

  router.get('/', validate({ query: z.object({ status: z.enum(ENQUIRY_STATUSES).optional(), ...paging }) }), async (req, res) => {
    const { status, q, page, limit } = req.valid.query;
    const where = and(
      status ? eq(enquiries.status, status) : undefined,
      q ? or(ilike(enquiries.name, likePattern(q)), ilike(enquiries.email, likePattern(q)), ilike(enquiries.message, likePattern(q))) : undefined,
    );
    const [{ items, meta }, counts] = await Promise.all([
      paginate(db, enquiries, { where, orderBy: [desc(enquiries.createdAt)], page, limit }),
      countBy(db, enquiries.status, enquiries),
    ]);
    res.json({ data: items, meta: { ...meta, counts } });
  });

  router.patch(
    '/:id',
    validate({ params: z.object({ id: z.uuid() }), body: z.object({ status: z.enum(ENQUIRY_STATUSES, { error: 'Unknown status.' }) }) }),
    async (req, res) => {
      const [row] = await db.update(enquiries).set({ status: req.valid.body.status }).where(eq(enquiries.id, req.valid.params.id)).returning();
      if (!row) throw notFound('Enquiry');
      res.json({ data: row });
    },
  );

  return router;
}

/** GET / (filters: status, q) · GET /export.csv · PATCH /:id { status } */
export function subscribersAdminRouter({ db }) {
  const router = Router();

  router.get('/', validate({ query: z.object({ status: z.enum(SUBSCRIBER_STATUSES).optional(), ...paging }) }), async (req, res) => {
    const { status, q, page, limit } = req.valid.query;
    const where = and(status ? eq(newsletterSubscribers.status, status) : undefined, q ? ilike(newsletterSubscribers.email, likePattern(q)) : undefined);
    const [{ items, meta }, counts] = await Promise.all([
      paginate(db, newsletterSubscribers, { where, orderBy: [desc(newsletterSubscribers.createdAt)], page, limit }),
      countBy(db, newsletterSubscribers.status, newsletterSubscribers),
    ]);
    res.json({ data: items, meta: { ...meta, counts } });
  });

  router.get('/export.csv', async (_req, res) => {
    const rows = await db
      .select({ email: newsletterSubscribers.email, subscribedAt: newsletterSubscribers.createdAt })
      .from(newsletterSubscribers)
      .where(eq(newsletterSubscribers.status, 'subscribed'))
      .orderBy(newsletterSubscribers.createdAt);
    const csv = ['email,subscribed_at', ...rows.map((r) => `${csvCell(r.email)},${csvCell(r.subscribedAt)}`)].join('\r\n');
    res.set('Content-Type', 'text/csv; charset=utf-8');
    res.set('Content-Disposition', `attachment; filename="subscribers-${new Date().toISOString().slice(0, 10)}.csv"`);
    res.send(`${csv}\r\n`);
  });

  router.patch(
    '/:id',
    validate({ params: z.object({ id: z.coerce.number().int().positive() }), body: z.object({ status: z.enum(SUBSCRIBER_STATUSES, { error: 'Unknown status.' }) }) }),
    async (req, res) => {
      const { status } = req.valid.body;
      const [row] = await db
        .update(newsletterSubscribers)
        .set({ status, unsubscribedAt: status === 'unsubscribed' ? sql`now()` : null })
        .where(eq(newsletterSubscribers.id, req.valid.params.id))
        .returning();
      if (!row) throw notFound('Subscriber');
      res.json({ data: row });
    },
  );

  return router;
}

/** Dashboard counts. Lead numbers are only included for admins. */
export async function dashboardStats(db, { includeLeads }) {
  const total = async (table) => (await db.select({ n: count() }).from(table))[0].n;
  const [postCounts, solutionsN, caseStudiesN, teamN, testimonialsN, enquiryCounts, subscriberCounts] = await Promise.all([
    countBy(db, posts.status, posts),
    total(solutions),
    total(caseStudies),
    total(teamMembers),
    total(testimonials),
    includeLeads ? countBy(db, enquiries.status, enquiries) : null,
    includeLeads ? countBy(db, newsletterSubscribers.status, newsletterSubscribers) : null,
  ]);
  return {
    posts: { published: postCounts.published ?? 0, draft: postCounts.draft ?? 0 },
    solutions: solutionsN,
    caseStudies: caseStudiesN,
    team: teamN,
    testimonials: testimonialsN,
    ...(includeLeads && {
      enquiries: { new: enquiryCounts.new ?? 0, total: Object.values(enquiryCounts).reduce((a, b) => a + b, 0) },
      subscribers: subscriberCounts.subscribed ?? 0,
    }),
  };
}
