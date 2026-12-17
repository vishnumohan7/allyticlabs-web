import { rateLimit } from 'express-rate-limit';
import { AppError } from '../lib/errors.js';

/**
 * Public content responses: browsers/CDNs may reuse them for `maxAge` seconds and serve stale
 * copies while revalidating. Combined with Express ETags, unchanged content returns 304.
 */
export const cacheFor = (maxAge, staleWhileRevalidate = maxAge * 10) => (_req, res, next) => {
  res.set('Cache-Control', `public, max-age=${maxAge}, stale-while-revalidate=${staleWhileRevalidate}`);
  next();
};

export const noStore = (_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
};

/**
 * Rate limiter that reports in the standard error shape. Uses the in-process memory store,
 * which is correct for a single instance; use a shared store (e.g. Redis) when scaling out.
 */
export const limiter = ({ windowMs, limit, message, ...options }) =>
  rateLimit({
    windowMs,
    limit,
    ...options,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, _res, next) => next(new AppError(429, 'RATE_LIMITED', message)),
  });
