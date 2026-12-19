import { randomUUID } from 'node:crypto';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { limiter } from './middleware/http.js';
import { adminRouter } from './modules/admin/admin.routes.js';
import { loadUser, sameOrigin } from './modules/auth/auth.middleware.js';
import { authRouter } from './modules/auth/auth.routes.js';
import { createSessions } from './modules/auth/session.js';
import { createUsersService } from './modules/auth/users.service.js';
import { createContentService } from './modules/content/content.service.js';
import { contentRouter } from './modules/content/content.routes.js';
import { sitemapRouter } from './modules/content/sitemap.routes.js';
import { createAnalyticsService } from './modules/analytics/analytics.service.js';
import { metricsRouter } from './modules/analytics/analytics.routes.js';
import { healthRouter } from './modules/health/health.routes.js';
import { createLeadsService } from './modules/leads/leads.service.js';
import { enquiriesRouter, newsletterRouter } from './modules/leads/leads.routes.js';
import { createPostsService } from './modules/posts/posts.service.js';
import { postsRouter } from './modules/posts/posts.routes.js';
import { createSolutionsService } from './modules/solutions/solutions.service.js';
import { solutionsRouter } from './modules/solutions/solutions.routes.js';
import { createLocalStorage } from './services/storage.js';

const REQUEST_ID = /^[\w-]{8,64}$/;

/**
 * Builds the Express app from its dependencies (no I/O at import time), so tests can pass an
 * in-memory database, a fake mailer and a temporary upload folder.
 * Layering: routes (HTTP) → services (logic + queries) → db.
 */
export function createApp({ env, database, logger, mailer, storage = createLocalStorage({ dir: env.UPLOAD_PATH }), rateLimit = true }) {
  const services = {
    db: database.db,
    storage,
    users: createUsersService(database.db),
    sessions: createSessions({ secret: env.SESSION_SECRET, ttlHours: env.SESSION_TTL_HOURS, secure: env.isProd }),
    solutions: createSolutionsService(database.db),
    posts: createPostsService(database.db),
    content: createContentService(database.db),
    analytics: createAnalyticsService(database.db),
    leads: createLeadsService(database.db, { mailer, notifyTo: env.ENQUIRY_NOTIFY_TO, logger }),
  };

  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', env.TRUST_PROXY);

  app.use(
    pinoHttp({
      logger,
      // Honour an incoming X-Request-Id (from a proxy) or create one; echo it back for support/debugging.
      genReqId: (req, res) => {
        const incoming = req.headers['x-request-id'];
        const id = typeof incoming === 'string' && REQUEST_ID.test(incoming) ? incoming : randomUUID();
        res.setHeader('X-Request-Id', id);
        return id;
      },
      autoLogging: { ignore: (req) => req.originalUrl === '/api/health' },
      // One concise line per request; full headers aren't logged (privacy + log volume).
      serializers: {
        req: (req) => ({ id: req.id, method: req.method, url: req.originalUrl ?? req.url }),
        res: (res) => ({ statusCode: res.statusCode }),
      },
      customSuccessMessage: (req, res, ms) => `${req.method} ${req.originalUrl} → ${res.statusCode} (${Math.round(ms)}ms)`,
      customErrorMessage: (req, res) => `${req.method} ${req.originalUrl} → ${res.statusCode}`,
      customLogLevel: (_req, res, err) => (err || res.statusCode >= 500 ? 'error' : res.statusCode >= 400 ? 'warn' : 'info'),
    }),
  );
  app.use(helmet());
  // credentials: the admin area sends its session cookie when the site and API are on different origins.
  app.use(cors({ origin: env.CORS_ORIGINS, methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'], credentials: true, maxAge: 600 }));
  app.use(compression());

  // Uploaded images: file names are random and never reused, so they can be cached forever.
  app.use(
    '/uploads',
    (_req, res, next) => {
      res.set('Cross-Origin-Resource-Policy', 'cross-origin'); // allow the website (another origin in production) to embed them
      next();
    },
    express.static(storage.dir ?? env.UPLOAD_PATH, { index: false, dotfiles: 'deny', immutable: true, maxAge: '365d' }),
  );

  // Article bodies can be long, so admin requests get a larger JSON limit than the public API.
  app.use('/api/admin', express.json({ limit: '300kb' }));
  app.use(express.json({ limit: '20kb' }));
  app.use(cookieParser());

  const api = express.Router();
  if (rateLimit) {
    const message = 'Too many requests. Please slow down and try again shortly.';
    api.use(limiter({ windowMs: 15 * 60_000, limit: 300, message, skip: (req) => req.path.startsWith('/admin/') || req.path === '/metrics' }));
    api.use('/admin', limiter({ windowMs: 15 * 60_000, limit: 1500, message }));
  }
  api.use('/health', healthRouter({ database }));
  api.use('/solutions', solutionsRouter(services));
  api.use('/posts', postsRouter(services));
  api.use('/sitemap', sitemapRouter(services));
  api.use('/', contentRouter(services));
  api.use('/enquiries', enquiriesRouter(services, { rateLimit }));
  api.use('/newsletter', newsletterRouter(services, { rateLimit }));
  api.use('/metrics', metricsRouter(services, { rateLimit }));

  // Signed-in area: session cookie → req.user, and state changes must come from our own sites.
  const signedIn = [sameOrigin(env.CORS_ORIGINS), loadUser(services)];
  api.use('/auth', ...signedIn, authRouter(services, { rateLimit }));
  api.use('/admin', ...signedIn, adminRouter(services, { uploadMaxBytes: env.UPLOAD_MAX_MB * 1048576 }));

  app.use('/api', api);
  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
