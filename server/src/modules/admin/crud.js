import { Router } from 'express';
import { count, eq, ilike, or } from 'drizzle-orm';
import { z } from 'zod';
import { AppError, notFound } from '../../lib/errors.js';
import { isUniqueViolation, likePattern } from '../../lib/sql.js';
import { validate } from '../../middleware/validate.js';

/**
 * Generic CRUD over one content table. Each resource supplies its columns, ordering and search
 * fields; validation lives in the resource's Zod schema, so the service only persists clean data.
 */
export function createCrudService(db, table, { listColumns, orderBy, search = [] }) {
  const byId = (id) => eq(table.id, id);

  return {
    async list({ q, page = 1, limit = 50 } = {}) {
      const where = q && search.length ? or(...search.map((col) => ilike(col, likePattern(q)))) : undefined;
      const [items, [{ total }]] = await Promise.all([
        db.select(listColumns).from(table).where(where).orderBy(...orderBy).limit(limit).offset((page - 1) * limit),
        db.select({ total: count() }).from(table).where(where),
      ]);
      return { items, meta: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) } };
    },

    async get(id) {
      const [row] = await db.select().from(table).where(byId(id)).limit(1);
      return row ?? null;
    },

    async create(values) {
      const [row] = await db.insert(table).values(values).returning();
      return row;
    },

    async update(id, values) {
      const [row] = await db.update(table).set(values).where(byId(id)).returning();
      return row ?? null;
    },

    async remove(id) {
      const rows = await db.delete(table).where(byId(id)).returning({ id: table.id });
      return rows.length > 0;
    },
  };
}

const idParams = z.object({ id: z.coerce.number().int().positive() });
const listQuery = z.object({
  q: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).max(1000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

/** Turns a duplicate slug into a field error the admin form can show next to the input. */
const conflictToFieldError = (err) => {
  if (isUniqueViolation(err)) {
    throw new AppError(409, 'CONFLICT', 'Some fields need attention.', [{ field: 'slug', message: 'This slug is already used by another item.' }]);
  }
  throw err;
};

/** GET / · GET /:id · POST / · PUT /:id · DELETE /:id */
export function crudRouter(service, { schema, label }) {
  const router = Router();

  router.get('/', validate({ query: listQuery }), async (req, res) => {
    const { items, meta } = await service.list(req.valid.query);
    res.json({ data: items, meta });
  });

  router.get('/:id', validate({ params: idParams }), async (req, res) => {
    const row = await service.get(req.valid.params.id);
    if (!row) throw notFound(label);
    res.json({ data: row });
  });

  router.post('/', validate({ body: schema }), async (req, res) => {
    const row = await service.create(req.valid.body).catch(conflictToFieldError);
    req.log.info({ userId: req.user.id, id: row.id }, `${label} created`);
    res.status(201).json({ data: row });
  });

  // Forms always send the complete item, so PUT (full replacement) keeps validation simple.
  router.put('/:id', validate({ params: idParams, body: schema }), async (req, res) => {
    const row = await service.update(req.valid.params.id, req.valid.body).catch(conflictToFieldError);
    if (!row) throw notFound(label);
    req.log.info({ userId: req.user.id, id: row.id }, `${label} updated`);
    res.json({ data: row });
  });

  router.delete('/:id', validate({ params: idParams }), async (req, res) => {
    if (!(await service.remove(req.valid.params.id))) throw notFound(label);
    req.log.info({ userId: req.user.id, id: req.valid.params.id }, `${label} deleted`);
    res.status(204).end();
  });

  return router;
}
