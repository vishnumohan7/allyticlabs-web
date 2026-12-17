import { asc, desc } from 'drizzle-orm';
import { z } from 'zod';
import { caseStudies, posts, solutions, teamMembers, testimonials } from '../../db/schema.js';
import { readingMinutes } from '../../lib/markdown.js';

// Field helpers: messages are written for the admin form, shown next to the field. -------------
const required = (label, max) =>
  z.string({ error: `${label} is required.` }).trim().min(1, `${label} is required.`).max(max, `${label} is too long (${max} characters max).`);
const optional = (label, max) => z.string().trim().max(max, `${label} is too long (${max} characters max).`).default('');
const slug = z
  .string({ error: 'Slug is required.' })
  .trim()
  .toLowerCase()
  .min(1, 'Slug is required.')
  .max(80, 'Slug is too long (80 characters max).')
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase letters, numbers and single dashes (e.g. my-first-post).');
// An uploaded image (/uploads/…), a bundled image file name (seed content) or an https URL.
const image = z
  .string({ error: 'Please add an image.' })
  .trim()
  .min(1, 'Please add an image.')
  .max(500)
  .regex(/^(\/uploads\/[\w/.-]+|[\w.-]+\.(?:jpe?g|png|webp|avif|gif)|https:\/\/\S+)$/i, 'Please upload an image or use an https:// link.');
const pair = z.object({ title: required('Title', 120), text: required('Text', 1000) });
const listing = {
  sortOrder: z.coerce.number().int('Use a whole number.').min(0).max(10_000).default(0),
  isPublished: z.boolean().default(true),
};

// Keys of INDUSTRIES in client/src/content/solutions.js
export const INDUSTRY_KEYS = ['health', 'finance', 'insurance', 'retail', 'manufacturing', 'public', 'realestate'];

const postSchema = z
  .object({
    slug,
    title: required('Title', 200),
    excerpt: required('Excerpt', 400),
    category: required('Category', 60),
    img: image,
    imgAlt: optional('Image description', 300),
    bodyMarkdown: required('Article text', 100_000),
    featured: z.boolean().default(false),
    isSample: z.boolean().default(false),
    status: z.enum(['draft', 'published'], { error: 'Choose draft or published.' }).default('draft'),
    publishedAt: z.iso.datetime({ offset: true, error: 'Enter a valid date.' }).nullable().default(null),
  })
  .transform(({ publishedAt, ...post }) => ({
    ...post,
    readMinutes: readingMinutes(post.bodyMarkdown),
    // Publishing without a date publishes now; a future date schedules the post.
    publishedAt: publishedAt ? new Date(publishedAt) : post.status === 'published' ? new Date() : null,
  }));

/** Admin-managed collections: table, list view columns, ordering, search and validation. */
export const RESOURCES = {
  posts: {
    label: 'Post',
    table: posts,
    schema: postSchema,
    listColumns: {
      id: posts.id, slug: posts.slug, title: posts.title, category: posts.category, img: posts.img, status: posts.status,
      featured: posts.featured, isSample: posts.isSample, publishedAt: posts.publishedAt, updatedAt: posts.updatedAt,
    },
    orderBy: [desc(posts.updatedAt), desc(posts.id)],
    search: [posts.title, posts.slug, posts.category],
  },
  solutions: {
    label: 'Solution',
    table: solutions,
    schema: z.object({
      slug,
      title: required('Title', 120),
      summary: required('Summary', 400),
      intro: required('Introduction', 2000),
      img: image,
      industries: z.array(z.enum(INDUSTRY_KEYS)).max(INDUSTRY_KEYS.length).default([]),
      capabilities: z.array(pair).max(12, 'Up to 12 capabilities.').default([]),
      useCases: z.array(pair).max(12, 'Up to 12 use cases.').default([]),
      deliverables: z.array(required('Deliverable', 200)).max(20, 'Up to 20 deliverables.').default([]),
      ...listing,
    }),
    listColumns: { id: solutions.id, slug: solutions.slug, title: solutions.title, img: solutions.img, sortOrder: solutions.sortOrder, isPublished: solutions.isPublished, updatedAt: solutions.updatedAt },
    orderBy: [asc(solutions.sortOrder), asc(solutions.id)],
    search: [solutions.title, solutions.slug],
  },
  'case-studies': {
    label: 'Case study',
    table: caseStudies,
    schema: z.object({
      slug,
      title: required('Title', 120),
      category: required('Category', 60),
      summary: required('Summary', 600),
      img: image,
      imgAlt: optional('Image description', 300),
      result: z.string().trim().max(120, 'Result is too long (120 characters max).').nullable().default(null).transform((v) => v || null),
      ...listing,
    }),
    listColumns: { id: caseStudies.id, slug: caseStudies.slug, title: caseStudies.title, category: caseStudies.category, img: caseStudies.img, sortOrder: caseStudies.sortOrder, isPublished: caseStudies.isPublished, updatedAt: caseStudies.updatedAt },
    orderBy: [asc(caseStudies.sortOrder), asc(caseStudies.id)],
    search: [caseStudies.title, caseStudies.category],
  },
  testimonials: {
    label: 'Testimonial',
    table: testimonials,
    schema: z.object({
      quote: required('Quote', 1000),
      authorName: required('Name', 120),
      authorRole: optional('Role', 120),
      ...listing,
    }),
    listColumns: { id: testimonials.id, quote: testimonials.quote, authorName: testimonials.authorName, authorRole: testimonials.authorRole, sortOrder: testimonials.sortOrder, isPublished: testimonials.isPublished, updatedAt: testimonials.updatedAt },
    orderBy: [asc(testimonials.sortOrder), asc(testimonials.id)],
    search: [testimonials.authorName, testimonials.quote],
  },
  team: {
    label: 'Team member',
    table: teamMembers,
    schema: z.object({
      name: required('Name', 120),
      role: required('Role', 120),
      bio: optional('Bio', 1000),
      img: image,
      linkedinUrl: z
        .union([z.literal(''), z.url({ protocol: /^https$/, error: 'Use a full https:// link.' })])
        .nullable()
        .default(null)
        .transform((v) => v || null),
      ...listing,
    }),
    listColumns: { id: teamMembers.id, name: teamMembers.name, role: teamMembers.role, img: teamMembers.img, sortOrder: teamMembers.sortOrder, isPublished: teamMembers.isPublished, updatedAt: teamMembers.updatedAt },
    orderBy: [asc(teamMembers.sortOrder), asc(teamMembers.id)],
    search: [teamMembers.name, teamMembers.role],
  },
};
