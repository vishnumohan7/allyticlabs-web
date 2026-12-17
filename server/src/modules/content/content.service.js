import { asc, eq } from 'drizzle-orm';
import { caseStudies, teamMembers, testimonials } from '../../db/schema.js';

/** Small, list-only collections shown on the home and about pages. */
export function createContentService(db) {
  const published = (table, columns) =>
    db.select(columns).from(table).where(eq(table.isPublished, true)).orderBy(asc(table.sortOrder), asc(table.id));

  return {
    caseStudies: () =>
      published(caseStudies, {
        slug: caseStudies.slug,
        title: caseStudies.title,
        category: caseStudies.category,
        summary: caseStudies.summary,
        img: caseStudies.img,
        imgAlt: caseStudies.imgAlt,
        result: caseStudies.result,
      }),
    testimonials: () =>
      published(testimonials, { id: testimonials.id, quote: testimonials.quote, authorName: testimonials.authorName, authorRole: testimonials.authorRole }),
    team: () =>
      published(teamMembers, {
        id: teamMembers.id,
        name: teamMembers.name,
        role: teamMembers.role,
        bio: teamMembers.bio,
        img: teamMembers.img,
        linkedinUrl: teamMembers.linkedinUrl,
      }),
  };
}
