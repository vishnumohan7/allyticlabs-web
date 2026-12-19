import { Router } from 'express';
import { z } from 'zod';
import { renderMarkdown } from '../../lib/markdown.js';
import { noStore } from '../../middleware/http.js';
import { validate } from '../../middleware/validate.js';
import { requireAuth, requireRole } from '../auth/auth.middleware.js';
import { createCrudService, crudRouter } from './crud.js';
import { dashboardStats, enquiriesAdminRouter, subscribersAdminRouter } from './leads.admin.js';
import { RESOURCES } from './resources.js';
import { uploadsRouter } from './uploads.routes.js';

/**
 * /api/admin — everything requires a signed-in user.
 *   editor + admin: content (posts, solutions, case studies, testimonials, team), uploads, preview,
 *                   site analytics
 *   admin only:     enquiries, newsletter subscribers
 */
export function adminRouter({ db, storage, analytics }, { uploadMaxBytes }) {
  const router = Router();
  router.use(noStore, requireAuth);

  router.get('/stats', async (req, res) => {
    res.json({ data: await dashboardStats(db, { includeLeads: req.user.role === 'admin' }) });
  });

  // Site traffic and Core Web Vitals (anonymous, aggregated).
  router.get('/analytics', validate({ query: z.object({ days: z.coerce.number().pipe(z.union([z.literal(7), z.literal(30), z.literal(90)])).default(30) }) }), async (req, res) => {
    res.json({ data: await analytics.summary({ days: req.valid.query.days }) });
  });

  for (const [path, resource] of Object.entries(RESOURCES)) {
    router.use(`/${path}`, crudRouter(createCrudService(db, resource.table, resource), resource));
  }

  // Live preview for the post editor: the same renderer (and sanitiser) as the public site.
  router.post('/markdown/preview', validate({ body: z.object({ markdown: z.string().max(100_000) }) }), (req, res) => {
    res.json({ data: renderMarkdown(req.valid.body.markdown) });
  });

  router.use('/uploads', uploadsRouter({ storage }, { maxBytes: uploadMaxBytes }));
  router.use('/enquiries', requireRole('admin'), enquiriesAdminRouter({ db }));
  router.use('/subscribers', requireRole('admin'), subscribersAdminRouter({ db }));

  return router;
}
