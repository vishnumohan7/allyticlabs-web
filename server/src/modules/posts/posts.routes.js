import { Router } from 'express';
import { z } from 'zod';
import { notFound } from '../../lib/errors.js';
import { cacheFor } from '../../middleware/http.js';
import { validate } from '../../middleware/validate.js';

const listQuery = z.object({
  category: z.string().trim().max(60).optional(),
  q: z.string().trim().max(100).optional(),
  featured: z.enum(['true', 'false']).optional().transform((v) => (v === undefined ? undefined : v === 'true')),
  page: z.coerce.number().int().min(1).max(1000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
});

export function postsRouter({ posts }) {
  const router = Router();

  router.get('/', cacheFor(60), validate({ query: listQuery }), async (req, res) => {
    const { items, meta } = await posts.list(req.valid.query);
    res.json({ data: items, meta });
  });

  router.get('/:slug', cacheFor(60), async (req, res) => {
    const result = await posts.getBySlug(req.params.slug);
    if (!result) throw notFound('Article');
    res.json({ data: result.post, meta: { related: result.related } });
  });

  return router;
}
