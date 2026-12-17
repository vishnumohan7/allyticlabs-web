import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as schema from './schema.js';

const migrationsFolder = fileURLToPath(new URL('../../drizzle', import.meta.url));

/**
 * Creates the database handle.
 *  - `url` set     → PostgreSQL via a node-postgres connection pool (production, staging, local Postgres)
 *  - `url` not set → embedded PGlite (real Postgres compiled to WASM); `pgliteDir: null` keeps it in memory (tests)
 * Both expose the same Drizzle API, so the rest of the app doesn't know which one is in use.
 */
export async function createDatabase({ url, ssl = false, poolMax = 10, pgliteDir = null }) {
  if (url) {
    const { default: pg } = await import('pg');
    const { drizzle } = await import('drizzle-orm/node-postgres');
    const { migrate } = await import('drizzle-orm/node-postgres/migrator');
    const pool = new pg.Pool({
      connectionString: url,
      max: poolMax,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 5_000,
      ssl: ssl ? { rejectUnauthorized: true } : undefined,
    });
    const db = drizzle(pool, { schema });
    return {
      db,
      driver: 'postgres',
      ping: () => pool.query('select 1'),
      migrate: () => migrate(db, { migrationsFolder }),
      close: () => pool.end(),
    };
  }

  const { PGlite } = await import('@electric-sql/pglite');
  const { drizzle } = await import('drizzle-orm/pglite');
  const { migrate } = await import('drizzle-orm/pglite/migrator');
  // PGlite creates its own data folder but not missing parents (e.g. `.data/` on a fresh checkout).
  if (pgliteDir) mkdirSync(dirname(pgliteDir), { recursive: true });
  const client = pgliteDir ? new PGlite(pgliteDir) : new PGlite();
  await client.waitReady;
  const db = drizzle(client, { schema });
  return {
    db,
    driver: pgliteDir ? `pglite (${pgliteDir})` : 'pglite (in-memory)',
    ping: () => client.query('select 1'),
    migrate: () => migrate(db, { migrationsFolder }),
    close: () => client.close(),
  };
}
