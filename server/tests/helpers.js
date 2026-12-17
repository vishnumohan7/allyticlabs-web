import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { loadEnv } from '../src/config/env.js';
import { createDatabase } from '../src/db/client.js';
import { createLogger } from '../src/lib/logger.js';
import { createUsersService } from '../src/modules/auth/users.service.js';
import { seed } from '../src/seed/seed.js';
import { createLocalStorage } from '../src/services/storage.js';

export const TEST_PASSWORD = 'correct-horse-battery';

/**
 * Fresh in-memory Postgres (PGlite) with migrations + seed data, an app wired to a fake mailer,
 * a temporary upload folder, and `signIn(role)` which returns a cookie-carrying Supertest agent.
 */
export async function createTestContext({ rateLimit = false, env: overrides = {} } = {}) {
  const env = { ...loadEnv({ NODE_ENV: 'test' }), ENQUIRY_NOTIFY_TO: 'team@example.com', ...overrides };
  const database = await createDatabase({});
  await database.migrate();
  await seed(database.db);
  const sent = [];
  const mailer = { enabled: true, send: async (message) => void sent.push(message) };
  const logger = createLogger({ level: 'silent' });
  const uploadDir = await mkdtemp(join(tmpdir(), 'allyticlabs-uploads-'));
  const storage = createLocalStorage({ dir: uploadDir });
  const app = createApp({ env, database, logger, mailer, storage, rateLimit });

  const users = createUsersService(database.db);
  let n = 0;
  const signIn = async (role = 'admin') => {
    const email = `${role}${++n}@example.com`;
    await users.create({ email, name: `Test ${role}`, password: TEST_PASSWORD, role });
    const agent = request.agent(app);
    const res = await agent.post('/api/auth/login').send({ email, password: TEST_PASSWORD });
    if (res.status !== 200) throw new Error(`sign-in failed: ${res.status}`);
    return agent;
  };

  const close = async () => {
    await database.close();
    await rm(uploadDir, { recursive: true, force: true });
  };
  return { app, database, sent, users, signIn, uploadDir, close };
}
