// CLI: apply pending migrations, then exit.  Usage: npm run db:migrate -w server
import { loadEnv } from '../config/env.js';
import { createDatabase } from './client.js';

const env = loadEnv();
const database = await createDatabase({
  url: env.DATABASE_URL,
  ssl: env.DATABASE_SSL,
  pgliteDir: env.DATABASE_URL ? null : env.PGLITE_PATH,
});
try {
  await database.migrate();
  console.log(`Migrations applied (${database.driver}).`);
} finally {
  await database.close();
}
