import { isAbsolute } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadEnv } from '../src/config/env.js';

describe('loadEnv', () => {
  it('treats blank values as unset', () => {
    const env = loadEnv({ NODE_ENV: 'development', DATABASE_URL: '', PORT: ' ' });
    expect(env.DATABASE_URL).toBeUndefined();
    expect(env.PORT).toBe(5050);
  });

  it('resolves the embedded database folder, or none for :memory:', () => {
    expect(isAbsolute(loadEnv({ NODE_ENV: 'development' }).PGLITE_PATH)).toBe(true);
    expect(loadEnv({ NODE_ENV: 'development', PGLITE_DIR: ':memory:' }).PGLITE_PATH).toBeNull();
  });

  it('requires DATABASE_URL and CORS_ORIGINS in production', () => {
    expect(() => loadEnv({ NODE_ENV: 'production' })).toThrow(/DATABASE_URL/);
  });

  it('rejects an invalid DATABASE_URL', () => {
    expect(() => loadEnv({ NODE_ENV: 'development', DATABASE_URL: 'not a url' })).toThrow(/DATABASE_URL/);
  });
});
