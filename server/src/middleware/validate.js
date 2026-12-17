import { badRequest } from '../lib/errors.js';

/**
 * Validates req.params / req.query / req.body against Zod schemas.
 * Parsed (coerced, trimmed) values are exposed on `req.valid` because Express 5 makes req.query read-only.
 */
export const validate = (schemas) => (req, _res, next) => {
  req.valid = {};
  for (const key of ['params', 'query', 'body']) {
    const schema = schemas[key];
    if (!schema) continue;
    const result = schema.safeParse(req[key] ?? {});
    if (!result.success) {
      throw badRequest(
        'Some fields are missing or invalid.',
        result.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message })),
      );
    }
    req.valid[key] = result.data;
  }
  next();
};
