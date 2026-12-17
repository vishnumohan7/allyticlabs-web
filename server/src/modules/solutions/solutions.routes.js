import { Router } from 'express';
import { notFound } from '../../lib/errors.js';
import { cacheFor } from '../../middleware/http.js';

export function solutionsRouter({ solutions }) {
  const router = Router();

  router.get('/', cacheFor(60), async (_req, res) => {
    res.json({ data: await solutions.list() });
  });

  router.get('/:slug', cacheFor(60), async (req, res) => {
    const result = await solutions.getBySlug(req.params.slug);
    if (!result) throw notFound('Solution');
    const { solution, ...meta } = result;
    res.json({ data: solution, meta });
  });

  return router;
}
