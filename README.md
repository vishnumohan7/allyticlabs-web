# allyticlabs-web

Company website for AllyticLabs, built on the PERN stack (PostgreSQL, Express, React, Node).

| Part | Status | Tech |
|---|---|---|
| `client/` | Phase 3 complete (connected to the API) | React 19, React Router 8 (data router), Vite 8 |
| `server/` | Phase 2 complete | Express 5, PostgreSQL, Drizzle ORM, Zod, pino |
| `prototype/` | Reference only | Original single-file HTML design |

See [docs/MILESTONES.md](docs/MILESTONES.md) for the phase plan and checklists.

## Requirements

- Node.js **22.22 or newer**
- PostgreSQL 14+ **for production**. Development and tests use embedded PGlite, so you don't need to install Postgres locally.
- Google Chrome (only for the client smoke test)

## Getting started

```bash
npm install          # installs all workspaces
npm run dev          # API on :5050 + website on :5173 (Vite proxies /api to the API)
npm test             # API test suite
npm run lint         # client + server
npm run build        # production build of the website -> client/dist
npm run test:smoke -w client   # after `npm run build`: starts the API (in-memory DB) + preview, checks every page in headless Chrome
```

On first start the API creates a local database in `server/.data/pglite`, applies migrations and loads the site content. Delete that folder to start fresh.

### Configuration

- `server/.env.example` → copy to `server/.env`. Set `DATABASE_URL` to use a real PostgreSQL server; `SMTP_*` and `ENQUIRY_NOTIFY_TO` turn on enquiry emails.
- `client/.env.example` → copy to `client/.env` (optional). `VITE_API_URL` is only needed when the API is on another domain; by default the website calls `/api`, which the Vite dev/preview servers proxy to the API (`API_PROXY_TARGET`, default `http://localhost:5050`). The website needs the API running: use `npm run dev` to start both.

### Database workflow

```bash
# 1. edit server/src/db/schema.js
npm run db:generate -w server   # writes a new SQL migration to server/drizzle/
npm run db:migrate -w server    # applies it (the API also applies pending migrations on start)
npm run seed -w server          # (re)loads the initial content; existing rows are kept
```

## API

| Method | Path | Notes |
|---|---|---|
| GET | `/api/health` | `{ status, db }`; 503 if the database is unreachable |
| GET | `/api/solutions` | Solution cards |
| GET | `/api/solutions/:slug` | Full solution; `meta.prev/next/related` |
| GET | `/api/posts` | `?category=&q=&featured=true&page=&limit=` → summaries + `meta.categories`, pagination |
| GET | `/api/posts/:slug` | Full article; `meta.related` |
| GET | `/api/case-studies`, `/api/testimonials`, `/api/team` | Home/about page collections |
| POST | `/api/enquiries` | `{ name, email, phone?, service, message }` → 201; rate-limited |
| POST | `/api/newsletter` | `{ email }` → 200; idempotent; rate-limited |

Successful responses are `{ data, meta? }`. Errors are `{ error: { code, message, details? } }`, where `details` lists `{ field, message }` for validation errors.

## Architecture

```
server/
├── drizzle/              generated SQL migrations (committed)
└── src/
    ├── index.js          startup: config → database → migrate/seed → listen; graceful shutdown
    ├── app.js            createApp({ env, database, logger, mailer }): middleware + routes, no I/O
    ├── config/env.js     Zod-validated environment
    ├── db/               schema.js (tables), client.js (pg pool or PGlite), migrate.js
    ├── modules/<feature>/  *.routes.js (HTTP) → *.service.js (logic + queries)
    ├── middleware/       validation, caching/rate-limit helpers, error handler
    ├── services/mailer.js
    └── seed/             seed data (JSON) + loader

client/src
├── app/            router, root layout, error/404 boundary
├── components/     layout/ (Header, Footer…) and ui/ (Reveal, PageHero, CtaBanner…)
├── features/       one folder per page (home, solutions, blog, about) with its own CSS
├── content/        static UI copy (data comes from the API)
├── services/       http.js (fetch wrapper), content.js (route loaders' data source), leads.js (forms)
├── hooks/ lib/ styles/ assets/
```

Key decisions:

- **Thin HTTP layer.** Routes only validate input and shape responses; all queries live in services, so the Phase 4 admin area can reuse them.
- **One database API.** Production Postgres and embedded PGlite both sit behind Drizzle, so development and tests run the same SQL and migrations as production.
- **The website reads data only through `client/src/services/content.js`.** It hides paths and envelopes, caches responses and de-duplicates requests; pages only see plain data.
- **Performance.** The API sends compressed, cacheable responses (with ETag/304) and summary-only lists. On the website, each page loads separately with its own CSS, and the framework code sits in a separately cached file.
