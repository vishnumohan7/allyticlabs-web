import { jwtVerify, SignJWT } from 'jose';

export const SESSION_COOKIE = 'al_session';

/**
 * Stateless session token (HS256 JWT) carried in an httpOnly cookie:
 *  - httpOnly: page scripts can't read it (XSS can't steal the session)
 *  - SameSite=Strict + Origin check: other sites can't make requests with it (CSRF)
 *  - Secure in production; Path=/api so it's never sent with page or asset requests
 * The user is re-loaded on every request, so disabling an account takes effect immediately.
 */
export function createSessions({ secret, ttlHours, secure }) {
  const key = new TextEncoder().encode(secret);
  const maxAgeMs = ttlHours * 3600_000;
  const cookieOptions = { httpOnly: true, secure, sameSite: 'strict', path: '/api' };

  return {
    async issue(res, user) {
      const token = await new SignJWT({ role: user.role })
        .setProtectedHeader({ alg: 'HS256' })
        .setSubject(user.id)
        .setIssuedAt()
        .setExpirationTime(`${ttlHours}h`)
        .sign(key);
      res.cookie(SESSION_COOKIE, token, { ...cookieOptions, maxAge: maxAgeMs });
    },

    /** User id from a valid token, otherwise null. */
    async read(req) {
      const token = req.cookies?.[SESSION_COOKIE];
      if (!token) return null;
      try {
        const { payload } = await jwtVerify(token, key, { algorithms: ['HS256'] });
        return typeof payload.sub === 'string' ? payload.sub : null;
      } catch {
        return null;
      }
    },

    clear(res) {
      res.clearCookie(SESSION_COOKIE, cookieOptions);
    },
  };
}
