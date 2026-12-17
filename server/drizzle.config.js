import { defineConfig } from 'drizzle-kit';

// `npm run db:generate -w server` turns changes in src/db/schema.js into a new SQL migration in ./drizzle.
// Migrations are applied automatically on server start (DB_MIGRATE_ON_START) or with `npm run db:migrate`.
export default defineConfig({
  dialect: 'postgresql',
  schema: './src/db/schema.js',
  out: './drizzle',
  strict: true,
});
