import { Router } from 'express';
import { noStore } from '../../middleware/http.js';

/** Liveness + database readiness for load balancers and uptime monitors. */
export function healthRouter({ database }) {
  const router = Router();
  router.get('/', noStore, async (req, res) => {
    try {
      await database.ping();
      res.json({ status: 'ok', db: 'up', uptime: Math.round(process.uptime()) });
    } catch (err) {
      req.log.error({ err }, 'Health check: database unreachable');
      res.status(503).json({ status: 'degraded', db: 'down' });
    }
  });
  return router;
}
