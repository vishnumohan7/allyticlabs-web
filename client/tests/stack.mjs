// Starts the real API (throwaway in-memory database, migrated and seeded) and the production web
// server (server-side rendering + /api pass-through) for browser tests. Requires `npm run build`.
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const CLIENT_DIR = join(dirname(fileURLToPath(import.meta.url)), '..');
const SERVER_DIR = join(CLIENT_DIR, '../server');

/**
 * @param {{ port: number, apiPort: number, apiEnv?: Record<string, string> }} options
 * @returns {Promise<{ base: string, stop: () => void }>}
 */
export async function startStack({ port, apiPort, apiEnv = {} }) {
  const base = `http://localhost:${port}`;
  const children = [];
  const uploadDir = mkdtempSync(join(tmpdir(), 'allyticlabs-test-uploads-'));
  let stopped = false;
  const stop = () => {
    if (stopped) return;
    stopped = true;
    children.forEach((c) => c.kill());
    rmSync(uploadDir, { recursive: true, force: true });
  };
  process.on('exit', stop);

  const start = (args, opts, label) => {
    const child = spawn(process.execPath, args, { stdio: 'pipe', ...opts });
    children.push(child);
    child.stderr.on('data', (d) => process.stderr.write(`[${label}] ${d}`));
    return new Promise((resolve, reject) => {
      const t = setTimeout(() => reject(new Error(`${label} did not start`)), 30000);
      child.on('exit', (code) => reject(new Error(`${label} exited early (code ${code})`)));
      child.stdout.on('data', (d) => d.toString().includes('listening') && (clearTimeout(t), resolve()));
    });
  };

  try {
    // Rate limits stay on (as in production). TRUST_PROXY=1: the web server forwards each visitor's IP.
    await start(
      ['src/index.js'],
      {
        cwd: SERVER_DIR,
        env: { ...process.env, NODE_ENV: 'development', PORT: String(apiPort), PGLITE_DIR: ':memory:', LOG_LEVEL: 'info', DATABASE_URL: '', CORS_ORIGINS: base, TRUST_PROXY: '1', UPLOAD_DIR: uploadDir, ...apiEnv },
      },
      'api',
    );
    await start(['server.mjs'], { cwd: CLIENT_DIR, env: { ...process.env, NODE_ENV: 'production', PORT: String(port), API_ORIGIN: `http://localhost:${apiPort}` } }, 'web');
  } catch (err) {
    stop();
    throw err;
  }
  return { base, stop };
}
