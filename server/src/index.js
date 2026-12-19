import { loadEnv } from './config/env.js';
import { createApp } from './app.js';
import { createAnalyticsService } from './modules/analytics/analytics.service.js';
import { createDatabase } from './db/client.js';
import { createLogger } from './lib/logger.js';
import { createUsersService } from './modules/auth/users.service.js';
import { seedIfEmpty } from './seed/seed.js';
import { createMailer } from './services/mailer.js';
import { flushErrorReports, initErrorReporting } from './lib/errorReporting.js';

const env = loadEnv();
const logger = createLogger({ level: env.LOG_LEVEL, pretty: !env.isProd && !env.isTest });
if (await initErrorReporting({ dsn: env.SENTRY_DSN, environment: env.SENTRY_ENVIRONMENT ?? env.NODE_ENV, release: env.SENTRY_RELEASE })) {
  logger.info('Error reporting enabled (Sentry)');
}

const database = await createDatabase({
  url: env.DATABASE_URL,
  ssl: env.DATABASE_SSL,
  poolMax: env.DATABASE_POOL_MAX,
  pgliteDir: env.DATABASE_URL ? null : env.PGLITE_PATH,
});
if (!env.DATABASE_URL) logger.warn(`DATABASE_URL not set — using embedded ${database.driver}. Set DATABASE_URL to use PostgreSQL.`);

if (env.DB_MIGRATE_ON_START) {
  await database.migrate();
  logger.info('Database migrations up to date');
}
if (env.DB_SEED_IF_EMPTY && (await seedIfEmpty(database.db))) logger.info('Empty database seeded with initial content');

// First admin account: created from ADMIN_EMAIL/ADMIN_PASSWORD only while no users exist.
const users = createUsersService(database.db);
if ((await users.count()) === 0) {
  if (env.ADMIN_EMAIL && env.ADMIN_PASSWORD) {
    await users.create({ email: env.ADMIN_EMAIL, name: env.ADMIN_NAME, password: env.ADMIN_PASSWORD, role: 'admin' });
    logger.info(`Admin account created for ${env.ADMIN_EMAIL}`);
  } else {
    logger.warn('No admin users yet — run "npm run user:create -w server" or set ADMIN_EMAIL and ADMIN_PASSWORD');
  }
}
if (env.usingDevSessionSecret) logger.warn('SESSION_SECRET not set — using an insecure development secret');

const mailer = await createMailer(env, logger);
if (!mailer.enabled) logger.warn('SMTP not configured — enquiry notifications will be logged, not emailed');

const app = createApp({ env, database, logger, mailer });
const server = app.listen(env.PORT, () => logger.info(`API listening on http://localhost:${env.PORT} (${env.NODE_ENV}, ${database.driver})`));
server.on('error', async (err) => {
  logger.fatal(err.code === 'EADDRINUSE' ? `Port ${env.PORT} is already in use. Set PORT to a free port.` : { err }, 'Server failed to start');
  await database.close().catch(() => {});
  process.exit(1);
});
// Analytics retention: delete page views / vitals older than ~13 months, at start and daily.
const analytics = createAnalyticsService(database.db);
const pruneAnalytics = () =>
  analytics
    .prune()
    .then((n) => n && logger.info(`Pruned ${n} old analytics rows`))
    .catch((err) => logger.error({ err }, 'Analytics pruning failed'));
pruneAnalytics();
setInterval(pruneAnalytics, 24 * 3_600_000).unref();

// Keep idle connections open slightly longer than typical load balancers (60s) to avoid 502s.
server.keepAliveTimeout = 65_000;
server.headersTimeout = 66_000;

let shuttingDown = false;
async function shutdown(signal, code = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info(`${signal} received, shutting down`);
  const force = setTimeout(() => {
    logger.error('Forced shutdown after timeout');
    process.exit(1);
  }, 10_000).unref();
  server.close(async () => {
    await database.close().catch((err) => logger.error({ err }, 'Error closing database'));
    await flushErrorReports();
    clearTimeout(force);
    process.exit(code);
  });
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('unhandledRejection', (err) => {
  logger.fatal({ err }, 'Unhandled promise rejection');
  shutdown('unhandledRejection', 1);
});
