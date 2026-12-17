// CLI: apply migrations and load the initial content.  Usage: npm run seed -w server
import { resolve } from 'node:path';
import { loadEnv } from '../config/env.js';
import { createDatabase } from '../db/client.js';
import { seed } from './seed.js';

const env = loadEnv();
const database = await createDatabase({
  url: env.DATABASE_URL,
  ssl: env.DATABASE_SSL,
  pgliteDir: env.DATABASE_URL ? null : resolve(env.PGLITE_DIR),
});
try {
  await database.migrate();
  await seed(database.db);
  console.log(`Seed complete (${database.driver}).`);
} finally {
  await database.close();
}
