import { readFileSync } from 'node:fs';
import { count } from 'drizzle-orm';
import { caseStudies, posts, solutions, teamMembers, testimonials } from '../db/schema.js';

const load = (name) => JSON.parse(readFileSync(new URL(`./data/${name}.json`, import.meta.url), 'utf8'));

/** Inserts the initial site content. Safe to re-run: rows whose slug already exists are skipped. */
export async function seed(db) {
  const data = {
    solutions: load('solutions'),
    posts: load('posts').map((p) => ({ ...p, publishedAt: p.publishedAt ? new Date(p.publishedAt) : null })),
    caseStudies: load('case-studies'),
    testimonials: load('testimonials'),
    team: load('team'),
  };

  await db.transaction(async (tx) => {
    await tx.insert(solutions).values(data.solutions).onConflictDoNothing({ target: solutions.slug });
    await tx.insert(posts).values(data.posts).onConflictDoNothing({ target: posts.slug });
    await tx.insert(caseStudies).values(data.caseStudies).onConflictDoNothing({ target: caseStudies.slug });
    // Testimonials and team have no natural key, so only insert them into empty tables.
    const [{ n: t }] = await tx.select({ n: count() }).from(testimonials);
    if (t === 0) await tx.insert(testimonials).values(data.testimonials);
    const [{ n: m }] = await tx.select({ n: count() }).from(teamMembers);
    if (m === 0) await tx.insert(teamMembers).values(data.team);
  });
}

/** Seeds only when the database has no content yet (first run). Returns true if it seeded. */
export async function seedIfEmpty(db) {
  const [{ n }] = await db.select({ n: count() }).from(solutions);
  if (n > 0) return false;
  await seed(db);
  return true;
}
