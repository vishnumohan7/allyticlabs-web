import { AppError } from '../../lib/errors.js';

const UNSAFE = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

/** Attaches `req.user` when the session cookie is valid (never rejects on its own). */
export const loadUser = ({ sessions, users }) => async (req, _res, next) => {
  const id = await sessions.read(req);
  req.user = id ? await users.findActiveById(id) : null;
  next();
};

export function requireAuth(req, _res, next) {
  if (!req.user) throw new AppError(401, 'UNAUTHENTICATED', 'Please sign in to continue.');
  next();
}

export const requireRole = (...roles) => (req, _res, next) => {
  if (!req.user) throw new AppError(401, 'UNAUTHENTICATED', 'Please sign in to continue.');
  if (!roles.includes(req.user.role)) throw new AppError(403, 'FORBIDDEN', 'You don’t have permission to do that.');
  next();
};

/**
 * CSRF defence in depth (on top of SameSite=Strict cookies): state-changing requests that come
 * from a browser must originate from one of our own sites. Requests without an Origin header
 * (curl, server-to-server) carry no browser cookies by accident, so they're allowed.
 */
export const sameOrigin = (allowedOrigins) => {
  const allowed = new Set(allowedOrigins);
  return (req, _res, next) => {
    if (!UNSAFE.has(req.method)) return next();
    const origin = req.headers.origin;
    if (!origin) return next();
    const self = `${req.protocol}://${req.get('host')}`;
    if (origin === self || allowed.has(origin)) return next();
    throw new AppError(403, 'BAD_ORIGIN', 'Request blocked: unexpected origin.');
  };
};
