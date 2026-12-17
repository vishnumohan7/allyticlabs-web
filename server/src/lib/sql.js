/** Escapes LIKE wildcards so user input is matched literally: `%${q}%`. */
export const likePattern = (q) => `%${q.replace(/[\\%_]/g, '\\$&')}%`;

/** True for a Postgres unique-constraint violation (pg and PGlite, possibly wrapped by Drizzle). */
export const isUniqueViolation = (err) => (err?.code ?? err?.cause?.code) === '23505';
