// What the admin area manages, described as data. ResourceList and ResourceEdit are generic and
// read everything (columns, fields, defaults, links) from here. Keep field names and limits in
// step with server/src/modules/admin/resources.js, which is the source of truth for validation.
import { data } from 'react-router';
import { INDUSTRIES } from '@/content/solutions';

const listing = [
  { name: 'sortOrder', label: 'Sort order', type: 'number', help: 'Lower numbers are shown first.', width: 'third' },
  { name: 'isPublished', label: 'Published', type: 'checkbox', help: 'Unpublished items are hidden from the website.', width: 'third' },
];

export const RESOURCES = {
  posts: {
    label: 'Posts',
    singular: 'post',
    titleOf: (p) => p.title,
    publicUrl: (p) => (p.status === 'published' ? `/blog/${p.slug}` : null),
    columns: ['image', 'title', 'category', 'status', 'updatedAt'],
    empty: { title: '', slug: '', excerpt: '', category: '', img: '', imgAlt: '', bodyMarkdown: '', status: 'draft', publishedAt: null, featured: false, isSample: false },
    fields: [
      { name: 'title', label: 'Title', type: 'text', max: 200, required: true },
      { name: 'slug', label: 'URL slug', type: 'slug', from: 'title', prefix: '/blog/', required: true },
      { name: 'excerpt', label: 'Excerpt', type: 'textarea', rows: 2, max: 400, required: true, help: 'Shown on cards and in search results.' },
      { name: 'category', label: 'Category', type: 'text', max: 60, required: true, suggestions: ['AI & ML', 'Analytics', 'Development', 'Marketing', 'Security'], width: 'half' },
      { name: 'status', label: 'Status', type: 'select', options: [['draft', 'Draft'], ['published', 'Published']], width: 'quarter' },
      { name: 'publishedAt', label: 'Publish date', type: 'datetime', help: 'Empty = now when published. A future date schedules it.', width: 'quarter' },
      { name: 'img', label: 'Cover image', type: 'image', required: true },
      { name: 'imgAlt', label: 'Image description (alt text)', type: 'text', max: 300, help: 'Describe the image for people using screen readers.' },
      { name: 'bodyMarkdown', label: 'Article', type: 'markdown', required: true },
      { name: 'featured', label: 'Featured', type: 'checkbox', help: 'Shown large on the home page and at the top of the blog.', width: 'half' },
      { name: 'isSample', label: 'Sample post', type: 'checkbox', help: 'Marks placeholder content.', width: 'half' },
    ],
  },
  solutions: {
    label: 'Solutions',
    singular: 'solution',
    titleOf: (s) => s.title,
    publicUrl: (s) => (s.isPublished ? `/solutions/${s.slug}` : null),
    columns: ['image', 'title', 'sortOrder', 'isPublished', 'updatedAt'],
    empty: { title: '', slug: '', summary: '', intro: '', img: '', industries: [], capabilities: [], useCases: [], deliverables: [], sortOrder: 0, isPublished: true },
    fields: [
      { name: 'title', label: 'Title', type: 'text', max: 120, required: true },
      { name: 'slug', label: 'URL slug', type: 'slug', from: 'title', prefix: '/solutions/', required: true },
      { name: 'summary', label: 'Summary', type: 'textarea', rows: 2, max: 400, required: true, help: 'One or two sentences for cards.' },
      { name: 'intro', label: 'Introduction', type: 'textarea', rows: 4, max: 2000, required: true, help: '"The challenge we solve" on the solution page.' },
      { name: 'img', label: 'Image', type: 'image', required: true },
      { name: 'industries', label: 'Industries', type: 'checkboxes', options: Object.entries(INDUSTRIES), help: 'Used by the filter on the home page.' },
      { name: 'capabilities', label: 'Key capabilities', type: 'pairs', max: 12, itemLabel: 'capability' },
      { name: 'useCases', label: 'Use cases', type: 'pairs', max: 12, itemLabel: 'use case' },
      { name: 'deliverables', label: 'What you get', type: 'strings', max: 20, itemLabel: 'deliverable' },
      ...listing,
    ],
  },
  'case-studies': {
    label: 'Case studies',
    singular: 'case study',
    titleOf: (c) => c.title,
    publicUrl: (c) => (c.isPublished ? '/#work' : null),
    columns: ['image', 'title', 'category', 'isPublished', 'updatedAt'],
    empty: { title: '', slug: '', category: '', summary: '', img: '', imgAlt: '', result: '', sortOrder: 0, isPublished: true },
    fields: [
      { name: 'title', label: 'Title', type: 'text', max: 120, required: true },
      { name: 'slug', label: 'Slug', type: 'slug', from: 'title', required: true },
      { name: 'category', label: 'Category', type: 'text', max: 60, required: true, suggestions: ['Web development', 'App development', 'AI & ML', 'Software'], width: 'half' },
      { name: 'result', label: 'Result', type: 'text', max: 120, help: 'A short outcome, e.g. "+38% online sales".', width: 'half' },
      { name: 'summary', label: 'Summary', type: 'textarea', rows: 3, max: 600, required: true },
      { name: 'img', label: 'Image', type: 'image', required: true },
      { name: 'imgAlt', label: 'Image description (alt text)', type: 'text', max: 300 },
      ...listing,
    ],
  },
  testimonials: {
    label: 'Testimonials',
    singular: 'testimonial',
    titleOf: (t) => t.authorName,
    publicUrl: (t) => (t.isPublished ? '/' : null),
    columns: ['authorName', 'quote', 'isPublished', 'updatedAt'],
    empty: { quote: '', authorName: '', authorRole: '', sortOrder: 0, isPublished: true },
    fields: [
      { name: 'authorName', label: 'Name', type: 'text', max: 120, required: true, width: 'half' },
      { name: 'authorRole', label: 'Role and company', type: 'text', max: 120, width: 'half' },
      { name: 'quote', label: 'Quote', type: 'textarea', rows: 4, max: 1000, required: true },
      ...listing,
    ],
  },
  team: {
    label: 'Team',
    singular: 'team member',
    titleOf: (m) => m.name,
    publicUrl: (m) => (m.isPublished ? '/about#team' : null),
    columns: ['image', 'name', 'role', 'isPublished', 'updatedAt'],
    empty: { name: '', role: '', bio: '', img: '', linkedinUrl: '', sortOrder: 0, isPublished: true },
    fields: [
      { name: 'name', label: 'Name', type: 'text', max: 120, required: true, width: 'half' },
      { name: 'role', label: 'Role', type: 'text', max: 120, required: true, width: 'half' },
      { name: 'bio', label: 'Short bio', type: 'textarea', rows: 3, max: 1000 },
      { name: 'img', label: 'Portrait', type: 'image', required: true, aspect: '4 / 5' },
      { name: 'linkedinUrl', label: 'LinkedIn URL', type: 'url', placeholder: 'https://www.linkedin.com/in/…', help: 'Optional.' },
      ...listing,
    ],
  },
};

/** Navigation order in the sidebar. `admin: true` entries are hidden from editors. */
export const NAV = [
  { to: '/admin', label: 'Dashboard', end: true },
  ...Object.entries(RESOURCES).map(([key, r]) => ({ to: `/admin/${key}`, label: r.label })),
  { to: '/admin/enquiries', label: 'Enquiries', admin: true },
  { to: '/admin/subscribers', label: 'Subscribers', admin: true },
];

/** Config for the :resource route param, or a 404. */
export function resourceFor(params) {
  const config = Object.hasOwn(RESOURCES, params.resource) ? RESOURCES[params.resource] : null;
  if (!config) throw data('Unknown section', { status: 404 });
  return config;
}
