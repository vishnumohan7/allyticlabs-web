import { Router } from 'express';
import { cacheFor } from '../../middleware/http.js';

/**
 * GET /sitemap: the content URLs the website should list in sitemap.xml. The web server turns this
 * into XML, since it knows the public site address and URL layout.
 */
export function sitemapRouter({ solutions, posts }) {
  const router = Router();
  router.get('/', cacheFor(300), async (_req, res) => {
    const [solutionRows, postRows] = await Promise.all([solutions.sitemap(), posts.sitemap()]);
    res.json({ data: { solutions: solutionRows, posts: postRows } });
  });
  return router;
}
