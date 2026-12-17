// Content service: the single source of data for route loaders.
// Phase 1 reads local modules; Phase 2 swaps these bodies for `request('/solutions')` etc.
// Components never import content for API-backed collections directly, so the switch touches only this file.

import { SOLUTIONS } from '@/content/solutions';

// Posts live in their own chunk and are only downloaded when a page needs them.
const loadPosts = () => import('@/content/posts').then((m) => m.POSTS);

// Strip the article body for list views (keeps payloads small once this comes from the API).
const toSummary = ({ body, ...meta }) => meta;
const sortByDateDesc = (a, b) => (b.date || '').localeCompare(a.date || '');

export async function getSolutions() {
  return SOLUTIONS;
}

export async function getSolution(slug) {
  const index = SOLUTIONS.findIndex((s) => s.slug === slug);
  if (index === -1) return null;
  const n = SOLUTIONS.length;
  return {
    solution: SOLUTIONS[index],
    index,
    prev: SOLUTIONS[(index + n - 1) % n],
    next: SOLUTIONS[(index + 1) % n],
    related: SOLUTIONS.filter((s) => s.slug !== slug).slice(0, 3),
  };
}

/** Post list without article bodies (what the blog index and cards need). */
export async function getPosts() {
  const posts = await loadPosts();
  return posts.map(toSummary).sort(sortByDateDesc);
}

export async function getFeaturedPost() {
  const posts = await getPosts();
  return posts.find((p) => p.featured) ?? posts[0] ?? null;
}

export async function getPost(slug) {
  const posts = await loadPosts();
  const post = posts.find((p) => p.slug === slug);
  if (!post) return null;
  const related = posts
    .filter((p) => p.slug !== slug)
    .sort((a, b) => (b.category === post.category) - (a.category === post.category))
    .slice(0, 3)
    .map(toSummary);
  return { post, related };
}
