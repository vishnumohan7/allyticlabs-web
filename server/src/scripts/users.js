// CLI for admin accounts.
//   npm run user:create -w server -- --email you@example.com --name "Your Name" [--role admin|editor]
//   npm run user:password -w server -- --email you@example.com
// The password is typed at a hidden prompt (or read from the USER_PASSWORD environment variable).
import { createInterface } from 'node:readline';
import { parseArgs } from 'node:util';
import { z } from 'zod';
import { loadEnv } from '../config/env.js';
import { createDatabase } from '../db/client.js';
import { PASSWORD_MIN } from '../modules/auth/password.js';
import { createUsersService } from '../modules/auth/users.service.js';

const [command, ...rest] = process.argv.slice(2);
const { values } = parseArgs({ args: rest, options: { email: { type: 'string' }, name: { type: 'string' }, role: { type: 'string', default: 'admin' } } });

function fail(message) {
  console.error(`✗ ${message}`);
  process.exit(1);
}

function askHidden(question) {
  return new Promise((resolve) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    rl._writeToOutput = (s) => rl.output.write(s.startsWith(question) ? s : '');
    rl.question(question, (answer) => {
      rl.close();
      process.stdout.write('\n');
      resolve(answer);
    });
  });
}

async function readPassword() {
  if (process.env.USER_PASSWORD) return process.env.USER_PASSWORD;
  if (!process.stdin.isTTY) fail('No terminal for the password prompt: set USER_PASSWORD instead.');
  const password = await askHidden(`Password (min ${PASSWORD_MIN} characters): `);
  if ((await askHidden('Repeat password: ')) !== password) fail('Passwords do not match.');
  return password;
}

if (!['create', 'password'].includes(command)) fail('Usage: users.js create|password --email <email> [--name <name>] [--role admin|editor]');
const email = z.email().safeParse(values.email?.trim());
if (!email.success) fail('Pass a valid --email.');
if (command === 'create' && !values.name?.trim()) fail('Pass --name "Full Name".');
if (!['admin', 'editor'].includes(values.role)) fail('--role must be admin or editor.');

const password = await readPassword();
if (password.length < PASSWORD_MIN) fail(`Password must be at least ${PASSWORD_MIN} characters.`);

const env = loadEnv();
const database = await createDatabase({ url: env.DATABASE_URL, ssl: env.DATABASE_SSL, pgliteDir: env.DATABASE_URL ? null : env.PGLITE_PATH });
try {
  await database.migrate();
  const users = createUsersService(database.db);
  if (command === 'create') {
    if (await users.findForLogin(email.data)) fail(`A user with ${email.data} already exists (use user:password to reset).`);
    const user = await users.create({ email: email.data, name: values.name, password, role: values.role });
    console.log(`✓ Created ${user.role} ${user.email}`);
  } else {
    if (!(await users.setPassword(email.data, password))) fail(`No user with ${email.data}.`);
    console.log(`✓ Password updated for ${email.data}`);
  }
} finally {
  await database.close();
}
