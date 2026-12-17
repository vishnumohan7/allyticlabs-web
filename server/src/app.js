import { randomUUID } from 'node:crypto';
import compression from 'compression';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { limiter } from './middleware/http.js';
import { createContentService } from './modules/content/content.service.js';
import { contentRouter } from './modules/content/content.routes.js';
import { healthRouter } from './modules/health/health.routes.js';
import { createLeadsService } from './modules/leads/leads.service.js';
import { enquiriesRouter, newsletterRouter } from './modules/leads/leads.routes.js';
import { createPostsService } from './modules/posts/posts.service.js';
import { postsRouter } from './modules/posts/posts.routes.js';
import { createSolutionsService } from './modules/solutions/solutions.service.js';
import { solutionsRouter } from './modules/solutions/solutions.routes.js';

const REQUEST_ID = /^[\w-]{8,64}$/;

/**
 * Builds the Express app from its dependencies (no I/O at import time), so tests can pass an
 * in-memory database and a fake mailer. Layering: routes (HTTP) → services (logic + queries) → db.
 */
export function createApp({ env, database, logger, mailer, rateLimit = true }) {
  const services = {
    solutions: createSolutionsService(database.db),
    posts: createPostsService(database.db),
    content: createContentService(database.db),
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
  app.use(cors({ origin: env.CORS_ORIGINS, methods: ['GET', 'POST'], maxAge: 600 }));
  app.use(compression());
  app.use(express.json({ limit: '20kb' }));

  const api = express.Router();
  if (rateLimit) api.use(limiter({ windowMs: 15 * 60_000, limit: 300, message: 'Too many requests. Please slow down and try again shortly.' }));
  api.use('/health', healthRouter({ database }));
  api.use('/solutions', solutionsRouter(services));
  api.use('/posts', postsRouter(services));
  api.use('/', contentRouter(services));
  api.use('/enquiries', enquiriesRouter(services, { rateLimit }));
  api.use('/newsletter', newsletterRouter(services, { rateLimit }));

  app.use('/api', api);
  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
