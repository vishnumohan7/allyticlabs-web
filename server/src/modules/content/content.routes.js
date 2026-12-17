import { Router } from 'express';
import { cacheFor } from '../../middleware/http.js';

/** GET /case-studies, /testimonials, /team */
export function contentRouter({ content }) {
  const router = Router();
  router.get('/case-studies', cacheFor(300), async (_req, res) => res.json({ data: await content.caseStudies() }));
  router.get('/testimonials', cacheFor(300), async (_req, res) => res.json({ data: await content.testimonials() }));
  router.get('/team', cacheFor(300), async (_req, res) => res.json({ data: await content.team() }));
  return router;
}
