import { and, asc, eq } from 'drizzle-orm';
import { solutions } from '../../db/schema.js';

const cardColumns = {
  slug: solutions.slug,
  title: solutions.title,
  summary: solutions.summary,
  img: solutions.img,
  industries: solutions.industries,
};

const detailColumns = {
  ...cardColumns,
  intro: solutions.intro,
  capabilities: solutions.capabilities,
  useCases: solutions.useCases,
  deliverables: solutions.deliverables,
  updatedAt: solutions.updatedAt,
};

export function createSolutionsService(db) {
  const list = () =>
    db.select(cardColumns).from(solutions).where(eq(solutions.isPublished, true)).orderBy(asc(solutions.sortOrder), asc(solutions.id));

  return {
    list,

    /** Published solution URLs with their last change, for the sitemap. */
    sitemap: () =>
      db
        .select({ slug: solutions.slug, updatedAt: solutions.updatedAt })
        .from(solutions)
        .where(eq(solutions.isPublished, true))
        .orderBy(asc(solutions.sortOrder), asc(solutions.id)),

    /** Full solution plus its position, previous/next (wrapping) and up to 3 related solutions. */
    async getBySlug(slug) {
      const [solution] = await db
        .select(detailColumns)
        .from(solutions)
        .where(and(eq(solutions.slug, slug), eq(solutions.isPublished, true)))
        .limit(1);
      if (!solution) return null;

      const all = await list();
      const index = all.findIndex((s) => s.slug === slug);
      const n = all.length;
      const link = ({ slug: s, title }) => ({ slug: s, title });
      return {
        solution,
        index,
        prev: link(all[(index + n - 1) % n]),
        next: link(all[(index + 1) % n]),
        related: all.filter((s) => s.slug !== slug).slice(0, 3),
      };
    },
  };
}
