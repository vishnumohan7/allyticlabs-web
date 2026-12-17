import { count, eq, sql } from 'drizzle-orm';
import { users } from '../../db/schema.js';
import { hashPassword } from './password.js';

/** Columns that are safe to return to the client (never the password hash). */
export const publicUser = { id: users.id, email: users.email, name: users.name, role: users.role, isActive: users.isActive, lastLoginAt: users.lastLoginAt };

export function createUsersService(db) {
  return {
    async findForLogin(email) {
      const [row] = await db.select().from(users).where(eq(users.email, email.trim().toLowerCase())).limit(1);
      return row ?? null;
    },

    async findActiveById(id) {
      const [row] = await db.select(publicUser).from(users).where(eq(users.id, id)).limit(1);
      return row?.isActive ? row : null;
    },

    async create({ email, name, password, role = 'editor' }) {
      const [row] = await db
        .insert(users)
        .values({ email: email.trim().toLowerCase(), name: name.trim(), role, passwordHash: await hashPassword(password) })
        .returning(publicUser);
      return row;
    },

    async setPassword(email, password) {
      const rows = await db
        .update(users)
        .set({ passwordHash: await hashPassword(password) })
        .where(eq(users.email, email.trim().toLowerCase()))
        .returning({ id: users.id });
      return rows.length > 0;
    },

    touchLogin: (id) => db.update(users).set({ lastLoginAt: sql`now()` }).where(eq(users.id, id)),

    async count() {
      const [{ n }] = await db.select({ n: count() }).from(users);
      return n;
    },
  };
}
