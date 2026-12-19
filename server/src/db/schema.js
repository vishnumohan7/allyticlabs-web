import { sql } from 'drizzle-orm';
import { bigint, boolean, check, doublePrecision, index, integer, jsonb, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';

// Shared columns -------------------------------------------------------------
const id = () => integer('id').primaryKey().generatedAlwaysAsIdentity();
const timestamps = () => ({
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});
const ordering = () => ({
  sortOrder: integer('sort_order').notNull().default(0),
  isPublished: boolean('is_published').notNull().default(true),
});

// Content (read by the public site, managed by the admin area in Phase 4) ----

export const solutions = pgTable(
  'solutions',
  {
    id: id(),
    slug: text('slug').notNull(),
    title: text('title').notNull(),
    summary: text('summary').notNull(),
    intro: text('intro').notNull(),
    img: text('img').notNull(),
    industries: text('industries').array().notNull().default(sql`'{}'::text[]`),
    /** [{ title, text }] */
    capabilities: jsonb('capabilities').notNull().default([]),
    /** [{ title, text }] */
    useCases: jsonb('use_cases').notNull().default([]),
    deliverables: text('deliverables').array().notNull().default(sql`'{}'::text[]`),
    ...ordering(),
    ...timestamps(),
  },
  (t) => [uniqueIndex('solutions_slug_key').on(t.slug), index('solutions_order_idx').on(t.isPublished, t.sortOrder)],
);

export const posts = pgTable(
  'posts',
  {
    id: id(),
    slug: text('slug').notNull(),
    title: text('title').notNull(),
    excerpt: text('excerpt').notNull(),
    category: text('category').notNull(),
    img: text('img').notNull(),
    imgAlt: text('img_alt').notNull().default(''),
    readMinutes: integer('read_minutes').notNull().default(5),
    /** Article body in Markdown; rendered to sanitised HTML by the API. */
    bodyMarkdown: text('body_markdown').notNull().default(''),
    featured: boolean('featured').notNull().default(false),
    isSample: boolean('is_sample').notNull().default(false),
    status: text('status').notNull().default('draft'),
    publishedAt: timestamp('published_at', { withTimezone: true }),
    ...timestamps(),
  },
  (t) => [
    uniqueIndex('posts_slug_key').on(t.slug),
    index('posts_listing_idx').on(t.status, t.publishedAt.desc()),
    index('posts_category_idx').on(t.category),
    check('posts_status_check', sql`${t.status} in ('draft', 'published')`),
    check('posts_read_minutes_check', sql`${t.readMinutes} > 0`),
  ],
);

export const caseStudies = pgTable(
  'case_studies',
  {
    id: id(),
    slug: text('slug').notNull(),
    title: text('title').notNull(),
    category: text('category').notNull(),
    summary: text('summary').notNull(),
    img: text('img').notNull(),
    imgAlt: text('img_alt').notNull().default(''),
    result: text('result'),
    ...ordering(),
    ...timestamps(),
  },
  (t) => [uniqueIndex('case_studies_slug_key').on(t.slug)],
);

export const testimonials = pgTable('testimonials', {
  id: id(),
  quote: text('quote').notNull(),
  authorName: text('author_name').notNull(),
  authorRole: text('author_role').notNull().default(''),
  ...ordering(),
  ...timestamps(),
});

export const teamMembers = pgTable('team_members', {
  id: id(),
  name: text('name').notNull(),
  role: text('role').notNull(),
  bio: text('bio').notNull().default(''),
  img: text('img').notNull(),
  linkedinUrl: text('linkedin_url'),
  ...ordering(),
  ...timestamps(),
});

// Admin users -----------------------------------------------------------------

export const users = pgTable(
  'users',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    /** Stored lower-cased. */
    email: text('email').notNull(),
    name: text('name').notNull(),
    passwordHash: text('password_hash').notNull(),
    /** admin: everything; editor: content only (no leads, no users). */
    role: text('role').notNull().default('editor'),
    isActive: boolean('is_active').notNull().default(true),
    lastLoginAt: timestamp('last_login_at', { withTimezone: true }),
    ...timestamps(),
  },
  (t) => [uniqueIndex('users_email_key').on(t.email), check('users_role_check', sql`${t.role} in ('admin', 'editor')`)],
);

// Leads (written by the public site) ------------------------------------------

export const enquiries = pgTable(
  'enquiries',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    name: text('name').notNull(),
    email: text('email').notNull(),
    phone: text('phone'),
    service: text('service').notNull(),
    message: text('message').notNull(),
    status: text('status').notNull().default('new'),
    userAgent: text('user_agent'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('enquiries_created_idx').on(t.createdAt.desc()),
    check('enquiries_status_check', sql`${t.status} in ('new', 'contacted', 'closed', 'spam')`),
  ],
);

export const newsletterSubscribers = pgTable(
  'newsletter_subscribers',
  {
    id: id(),
    email: text('email').notNull(),
    status: text('status').notNull().default('subscribed'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    unsubscribedAt: timestamp('unsubscribed_at', { withTimezone: true }),
  },
  (t) => [
    // Emails are stored lower-cased by the service; the index enforces uniqueness.
    uniqueIndex('newsletter_subscribers_email_key').on(t.email),
    check('newsletter_status_check', sql`${t.status} in ('subscribed', 'unsubscribed')`),
  ],
);

// Analytics (Phase 5) ----------------------------------------------------------
// Privacy-friendly by design: no cookies, no IP addresses, no user agents, no visitor IDs.
// A row says "someone viewed /blog/x from google.com on a phone", nothing more.

const DEVICES = sql`('mobile', 'tablet', 'desktop')`;

export const pageViews = pgTable(
  'page_views',
  {
    id: bigint('id', { mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
    path: text('path').notNull(),
    // Host of an external referrer only (e.g. "www.google.com"); null for direct/internal visits.
    referrerHost: text('referrer_host'),
    device: text('device').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('page_views_created_at_idx').on(t.createdAt),
    check('page_views_device_check', sql`${t.device} in ${DEVICES}`),
  ],
);

/** Core Web Vitals reported by visitors' browsers (field data, not lab scores). */
export const webVitals = pgTable(
  'web_vitals',
  {
    id: bigint('id', { mode: 'number' }).primaryKey().generatedAlwaysAsIdentity(),
    name: text('name').notNull(),
    value: doublePrecision('value').notNull(),
    path: text('path').notNull(),
    device: text('device').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('web_vitals_name_created_at_idx').on(t.name, t.createdAt),
    check('web_vitals_name_check', sql`${t.name} in ('LCP', 'INP', 'CLS', 'FCP', 'TTFB')`),
    check('web_vitals_device_check', sql`${t.device} in ${DEVICES}`),
  ],
);
