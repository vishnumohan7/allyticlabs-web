import { and, asc, count, eq, ilike, isNull, lte, ne, or, sql } from 'drizzle-orm';
import { posts } from '../../db/schema.js';
import { createMarkdownCache } from '../../lib/markdown.js';
import { likePattern } from '../../lib/sql.js';

const summaryColumns = {
  slug: posts.slug,
  title: posts.title,
  excerpt: posts.excerpt,
  category: posts.category,
  img: posts.img,
  imgAlt: posts.imgAlt,
  readMinutes: posts.readMinutes,
  featured: posts.featured,
  isSample: posts.isSample,
  publishedAt: posts.publishedAt,
};

/** Published and not scheduled for the future. */
const isLive = () => and(eq(posts.status, 'published'), or(isNull(posts.publishedAt), lte(posts.publishedAt, sql`now()`)));
const newestFirst = [sql`${posts.publishedAt} desc nulls last`, asc(posts.id)];

export function createPostsService(db) {
  const render = createMarkdownCache();

  return {
    /** Live articles for the sitemap. Sample posts are placeholder text and are left out. */
    sitemap: () =>
      db
        .select({ slug: posts.slug, category: posts.category, updatedAt: posts.updatedAt, publishedAt: posts.publishedAt })
        .from(posts)
        .where(and(isLive(), eq(posts.isSample, false)))
        .orderBy(...newestFirst),

    /** Paginated summaries (no article body), plus the list of categories for filter chips. */
    async list({ category, q, featured, page = 1, limit = 12 } = {}) {
      const where = and(
        isLive(),
        category ? eq(posts.category, category) : undefined,
        q ? or(ilike(posts.title, likePattern(q)), ilike(posts.excerpt, likePattern(q))) : undefined,
        featured === undefined ? undefined : eq(posts.featured, featured),
      );

      const [items, [{ total }], categoryRows] = await Promise.all([
        db.select(summaryColumns).from(posts).where(where).orderBy(...newestFirst).limit(limit).offset((page - 1) * limit),
        db.select({ total: count() }).from(posts).where(where),
        db.selectDistinct({ category: posts.category }).from(posts).where(isLive()).orderBy(asc(posts.category)),
      ]);

      return {
        items,
        meta: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)), categories: categoryRows.map((r) => r.category) },
      };
    },

    /** Full article (body as sanitised HTML + table of contents) plus up to 3 related posts. */
    async getBySlug(slug) {
      const [row] = await db
        .select({ ...summaryColumns, id: posts.id, bodyMarkdown: posts.bodyMarkdown, updatedAt: posts.updatedAt })
        .from(posts)
        .where(and(eq(posts.slug, slug), isLive()))
        .limit(1);
      if (!row) return null;
      const { id, bodyMarkdown, ...post } = row;
      const { html, toc } = render(`${id}:${post.updatedAt.getTime()}`, bodyMarkdown);
      post.bodyHtml = html;
      post.toc = toc;

      const related = await db
        .select(summaryColumns)
        .from(posts)
        .where(and(isLive(), ne(posts.slug, slug)))
        .orderBy(sql`(${posts.category} = ${post.category}) desc`, ...newestFirst)
        .limit(3);

      return { post, related };
    },
  };
}
