import { createApp } from '../src/app.js';
import { loadEnv } from '../src/config/env.js';
import { createDatabase } from '../src/db/client.js';
import { createLogger } from '../src/lib/logger.js';
import { seed } from '../src/seed/seed.js';

/** Fresh in-memory Postgres (PGlite) with migrations + seed data, and an app wired to a fake mailer. */
export async function createTestContext({ rateLimit = false, env: overrides = {} } = {}) {
  const env = { ...loadEnv({ NODE_ENV: 'test' }), ENQUIRY_NOTIFY_TO: 'team@example.com', ...overrides };
  const database = await createDatabase({});
  await database.migrate();
  await seed(database.db);
  const sent = [];
  const mailer = { enabled: true, send: async (message) => void sent.push(message) };
  const logger = createLogger({ level: 'silent' });
  const app = createApp({ env, database, logger, mailer, rateLimit });
  return { app, database, sent };
}
