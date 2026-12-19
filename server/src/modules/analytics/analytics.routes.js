import express, { Router } from 'express';
import { z } from 'zod';
import { limiter } from '../../middleware/http.js';
import { validate } from '../../middleware/validate.js';
import { DEVICES, VITALS } from './analytics.service.js';

// Automated traffic isn't counted (crawlers, link previews, uptime checks, Lighthouse, test browsers).
const BOT = /bot|crawl|spider|slurp|headless|lighthouse|pagespeed|preview|facebookexternalhit|embedly|monitor|curl|wget|python|node-fetch|axios|go-http/i;

/** Pathname only (no query string or hash, which can hold personal data), at most 200 characters. */
const pagePath = z
  .string()
  .max(2000)
  .transform((p) => p.split(/[?#]/)[0].replace(/\/{2,}/g, '/').slice(0, 200))
  .refine((p) => p.startsWith('/'), 'Path must start with /');

const event = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('pageview'),
    path: pagePath,
    device: z.enum(DEVICES),
    // Full referrer URL from the browser; only its host is stored.
    referrer: z.string().max(2000).optional(),
  }),
  z.object({
    type: z.literal('vitals'),
    path: pagePath,
    device: z.enum(DEVICES),
    metrics: z
      .array(z.object({ name: z.enum(VITALS), value: z.number().finite().min(0).max(600_000) }))
      .min(1)
      .max(VITALS.length),
  }),
]);

function externalHost(referrer, ownHost) {
  if (!referrer) return null;
  try {
    const { protocol, hostname } = new URL(referrer);
    if (!/^https?:$/.test(protocol)) return null;
    const host = hostname.toLowerCase().slice(0, 120);
    return host && host !== ownHost ? host : null;
  } catch {
    return null;
  }
}

/**
 * POST /metrics: page views and Core Web Vitals from the website (sent with navigator.sendBeacon).
 * Always answers 204 so the browser never retries; Do Not Track / Global Privacy Control,
 * bots and admin pages are accepted but not stored.
 */
export function metricsRouter({ analytics }, { rateLimit = true } = {}) {
  const router = Router();
  if (rateLimit) router.use(limiter({ windowMs: 15 * 60_000, limit: 200, message: 'Too many requests.' }));
  // Beacons are sent as text/plain (a "simple" request, so no CORS preflight when the API is on
  // another domain); the body is still JSON.
  router.use(express.json({ type: 'text/plain', limit: '4kb' }));

  router.post('/', validate({ body: event }), async (req, res) => {
    const optedOut = req.get('dnt') === '1' || req.get('sec-gpc') === '1';
    const body = req.valid.body;
    if (optedOut || BOT.test(req.get('user-agent') ?? '') || body.path.startsWith('/admin')) return res.status(204).end();

    if (body.type === 'pageview') {
      const ownHost = (req.get('x-forwarded-host') ?? req.get('host') ?? '').split(':')[0].toLowerCase();
      await analytics.recordPageView({ path: body.path, device: body.device, referrerHost: externalHost(body.referrer, ownHost) });
    } else {
      await analytics.recordVitals(body);
    }
    return res.status(204).end();
  });
  return router;
}
