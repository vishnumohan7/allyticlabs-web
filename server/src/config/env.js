import { resolve } from 'node:path';
import { z } from 'zod';

const bool = (fallback) =>
  z
    .enum(['true', 'false', '1', '0'])
    .optional()
    .transform((v) => (v === undefined ? fallback : v === 'true' || v === '1'));

const list = z
  .string()
  .optional()
  .transform((v) => (v ? v.split(',').map((s) => s.trim()).filter(Boolean) : []));

const schema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(5050),
    LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).optional(),

    // PostgreSQL connection string. When unset outside production, an embedded PGlite database is used.
    DATABASE_URL: z.url().optional(),
    DATABASE_POOL_MAX: z.coerce.number().int().positive().default(10),
    DATABASE_SSL: bool(false),
    // Folder for the embedded database, or ":memory:" for a throwaway one (smoke tests).
    PGLITE_DIR: z.string().default('.data/pglite'),
    DB_MIGRATE_ON_START: bool(true),
    DB_SEED_IF_EMPTY: z.string().optional(),

    CORS_ORIGINS: list,
    // Number of reverse proxies in front of the app (needed for correct client IPs in rate limiting).
    TRUST_PROXY: z.coerce.number().int().min(0).default(0),

    SMTP_HOST: z.string().optional(),
    SMTP_PORT: z.coerce.number().int().positive().default(587),
    SMTP_SECURE: bool(false),
    SMTP_USER: z.string().optional(),
    SMTP_PASS: z.string().optional(),
    MAIL_FROM: z.string().default('AllyticLabs Website <no-reply@allyticlabs.com>'),
    ENQUIRY_NOTIFY_TO: z.string().optional(),
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV === 'production' && !env.DATABASE_URL) {
      ctx.addIssue({ code: 'custom', path: ['DATABASE_URL'], message: 'DATABASE_URL is required in production' });
    }
    if (env.NODE_ENV === 'production' && env.CORS_ORIGINS.length === 0) {
      ctx.addIssue({ code: 'custom', path: ['CORS_ORIGINS'], message: 'CORS_ORIGINS is required in production' });
    }
  })
  .transform((env) => ({
    ...env,
    isProd: env.NODE_ENV === 'production',
    isTest: env.NODE_ENV === 'test',
    PGLITE_PATH: env.PGLITE_DIR === ':memory:' ? null : resolve(env.PGLITE_DIR),
    LOG_LEVEL: env.LOG_LEVEL ?? (env.NODE_ENV === 'test' ? 'silent' : env.NODE_ENV === 'production' ? 'info' : 'debug'),
    CORS_ORIGINS: env.CORS_ORIGINS.length ? env.CORS_ORIGINS : ['http://localhost:5173', 'http://localhost:4173'],
    // Seed an empty database automatically everywhere except production, unless overridden.
    DB_SEED_IF_EMPTY: env.DB_SEED_IF_EMPTY ? ['true', '1'].includes(env.DB_SEED_IF_EMPTY) : env.NODE_ENV !== 'production',
  }));

/** Parses and validates environment variables. Exits with a readable message when invalid. */
export function loadEnv(source = process.env) {
  // Blank values (`DATABASE_URL=` in a .env file) mean "not set", not "invalid".
  const cleaned = Object.fromEntries(Object.entries(source).filter(([, v]) => v !== undefined && String(v).trim() !== ''));
  const result = schema.safeParse(cleaned);
  if (!result.success) {
    const issues = result.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`).join('\n');
    throw new Error(`Invalid environment configuration:\n${issues}`);
  }
  return Object.freeze(result.data);
}
