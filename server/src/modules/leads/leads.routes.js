import { Router } from 'express';
import { limiter, noStore } from '../../middleware/http.js';
import { validate } from '../../middleware/validate.js';
import { enquiryBody, newsletterBody } from './leads.schemas.js';

export function enquiriesRouter({ leads }, { rateLimit }) {
  const router = Router();
  const guard = rateLimit
    ? limiter({ windowMs: 10 * 60_000, limit: 5, message: 'You have sent several enquiries recently. Please wait a few minutes and try again.' })
    : (_req, _res, next) => next();

  router.post('/', noStore, guard, validate({ body: enquiryBody }), async (req, res) => {
    const { website, ...enquiry } = req.valid.body;
    if (website) {
      // Honeypot filled in: almost certainly a bot. Respond as if it worked, store nothing.
      req.log.warn({ honeypot: true }, 'Discarded enquiry from probable bot');
      return res.status(201).json({ data: { received: true } });
    }
    const row = await leads.createEnquiry(enquiry, { userAgent: req.get('user-agent') });
    req.log.info({ enquiryId: row.id }, 'Enquiry received');
    return res.status(201).json({ data: { id: row.id, received: true } });
  });

  return router;
}

export function newsletterRouter({ leads }, { rateLimit }) {
  const router = Router();
  const guard = rateLimit
    ? limiter({ windowMs: 10 * 60_000, limit: 10, message: 'Too many sign-up attempts. Please try again in a few minutes.' })
    : (_req, _res, next) => next();

  // Always answers the same way whether or not the email was already subscribed (no address enumeration).
  router.post('/', noStore, guard, validate({ body: newsletterBody }), async (req, res) => {
    await leads.subscribe(req.valid.body.email);
    res.status(200).json({ data: { subscribed: true } });
  });

  return router;
}
