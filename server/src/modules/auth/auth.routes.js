import { Router } from 'express';
import { z } from 'zod';
import { AppError } from '../../lib/errors.js';
import { limiter, noStore } from '../../middleware/http.js';
import { validate } from '../../middleware/validate.js';
import { verifyPassword } from './password.js';

const loginBody = z.object({
  email: z.string().trim().max(254).pipe(z.email('Please enter a valid email.')),
  password: z.string().min(1, 'Please enter your password.').max(200),
});

/** POST /auth/login, POST /auth/logout, GET /auth/me (the signed-in user or null) */
export function authRouter({ users, sessions }, { rateLimit = true } = {}) {
  const router = Router();
  router.use(noStore);

  // Slows down password guessing: 10 attempts per 15 minutes per IP (successful logins don't count).
  const loginLimit = rateLimit
    ? limiter({ windowMs: 15 * 60_000, limit: 10, message: 'Too many sign-in attempts. Please wait 15 minutes and try again.', skipSuccessfulRequests: true })
    : (_req, _res, next) => next();

  router.post('/login', loginLimit, validate({ body: loginBody }), async (req, res) => {
    const { email, password } = req.valid.body;
    const user = await users.findForLogin(email);
    const ok = await verifyPassword(password, user?.passwordHash);
    // One message for every failure, so the response doesn't reveal which emails exist.
    if (!user || !ok || !user.isActive) throw new AppError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect.');

    await sessions.issue(res, user);
    await users.touchLogin(user.id);
    req.log.info({ userId: user.id }, 'Admin signed in');
    res.json({ data: { id: user.id, email: user.email, name: user.name, role: user.role } });
  });

  router.post('/logout', (_req, res) => {
    sessions.clear(res);
    res.status(204).end();
  });

  // Being signed out is a normal state, not an error: 200 with `data: null`.
  router.get('/me', (req, res) => {
    if (!req.user) return res.json({ data: null });
    const { id, email, name, role } = req.user;
    return res.json({ data: { id, email, name, role } });
  });

  return router;
}
