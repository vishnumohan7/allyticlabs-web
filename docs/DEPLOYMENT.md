# Deployment and operations

## What runs in production

```
            HTTPS (CDN / load balancer)
                       │
                ┌──────▼───────┐   /api, /uploads   ┌──────────────┐        ┌──────────────┐
  visitors ───► │  web  :4173  │ ─────────────────► │  api  :5050  │ ─────► │  PostgreSQL  │
                │ client/      │   (internal URL)   │ server/      │        │  (managed)   │
                └──────────────┘                    └──────┬───────┘        └──────────────┘
                 SSR, assets, sitemap                      │ uploaded images
                                                    ┌──────▼───────┐
                                                    │ volume /data │
                                                    └──────────────┘
```

- **web** (`client/Dockerfile`): renders the public pages on the server, serves the built assets
  (`/assets/*` cached for a year), `sitemap.xml` and `robots.txt`, and forwards `/api` and `/uploads`
  to the API. It is the only service that needs a public address.
- **api** (`server/Dockerfile`): JSON API, admin sign-in, image uploads. It runs database migrations on
  start. Keep it private (internal network) if the platform allows it.
- **PostgreSQL 14+**: a managed database (Neon, Supabase, RDS, Render, Railway…) with automatic backups.
- **Uploads** are files on the API's `/data` volume. Use a persistent disk/volume. (A cloud storage
  driver can replace `server/src/services/storage.js` later.)

Both images are plain Node 22 containers. Any platform that runs Docker containers works: Render,
Railway, Fly.io, Google Cloud Run (with a volume for uploads), a VPS with Docker Compose, etc.

## Try the production stack locally

```bash
echo "SESSION_SECRET=$(openssl rand -hex 32)" >> .env     # once (the root .env is git-ignored)
docker compose up --build                                  # http://localhost:8080
```

The first start migrates the database and loads the starter content. Create an admin with
`ADMIN_EMAIL` / `ADMIN_PASSWORD` in `.env` (used only while there are no users), or:

```bash
docker compose exec api node src/scripts/users.js create --email you@allyticlabs.com --name "Your Name" --role admin
```

## Configuration

### web

| Variable | When | Notes |
|---|---|---|
| `VITE_SITE_URL` | build arg **and** run time | Public address, e.g. `https://allyticlabs.com` (canonical URLs, sitemap). |
| `VITE_API_URL` | build arg | Only if browsers should call an API on another domain. Normally empty. |
| `VITE_SENTRY_DSN` | build arg | Browser error tracking (optional). |
| `API_ORIGIN` | run time | Internal URL of the API, e.g. `http://api:5050`. |
| `TRUST_PROXY` | run time | Proxies in front of the web server (1 behind a load balancer/CDN). Needed for HTTPS detection (HSTS) and correct visitor IPs. |
| `PORT` | run time | Default 4173. |
| `SENTRY_DSN`, `SENTRY_ENVIRONMENT`, `SENTRY_RELEASE` | run time | Server-side render errors (optional). |

### api

| Variable | Notes |
|---|---|
| `DATABASE_URL` | **Required.** `postgres://…`; add `DATABASE_SSL=true` for most managed databases. |
| `SESSION_SECRET` | **Required.** At least 32 random characters (`openssl rand -hex 32`). Changing it signs everyone out. |
| `CORS_ORIGINS` | **Required.** The public site address(es), comma-separated, e.g. `https://allyticlabs.com`. Also used to reject cross-site admin requests. |
| `TRUST_PROXY` | The web server's `TRUST_PROXY` + 1 (the web server adds itself to `X-Forwarded-For`): `1` without a load balancer (as in Docker Compose), `2` when the website is behind one (Render). |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM`, `ENQUIRY_NOTIFY_TO` | Enquiry notification emails. Without `SMTP_HOST` they are only logged. |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME` | Creates the first admin when there are no users. Remove afterwards. |
| `UPLOAD_DIR` | Default `/data/uploads` in the image. Mount a persistent volume at `/data`. |
| `DB_SEED_IF_EMPTY` | `true` loads the starter content into an empty database (off by default in production). |
| `SENTRY_DSN`, `SENTRY_ENVIRONMENT`, `SENTRY_RELEASE` | Error tracking (optional). |

Never commit real values: set them in the hosting platform's secret settings.

## Render (recommended)

`render.yaml` describes the whole setup as a Render Blueprint: the website (public web service), the API
(private service, reachable only over Render's internal network, with a 1 GB disk for uploads) and
PostgreSQL 17 (no public access), all in Singapore. Approximate cost: 2 × Starter ($7) + Postgres
basic-256mb (~$6) + disk ($0.25) per month.

1. Push CI first so Render's "deploy when checks pass" has checks to wait for (see below).
2. Render dashboard → **New → Blueprint** → connect GitHub → choose this repository → **Apply**.
   When asked for values:
   - `VITE_SITE_URL` (web) and `CORS_ORIGINS` (api): `https://allyticlabs-web.onrender.com` for now (the
     address Render shows for the web service, if the name was free).
   - `SENTRY_*`, `VITE_SENTRY_DSN` and `SMTP_*`/`MAIL_FROM`/`ENQUIRY_NOTIFY_TO`: leave empty until you have them.
   `SESSION_SECRET` is generated, `DATABASE_URL` and `API_ORIGIN` are wired automatically.
3. First deploy: the API migrates the database and loads the site content. Then create your admin
   account in the API's **Shell** tab:
   ```bash
   node src/scripts/users.js create --email you@allyticlabs.com --name "Your Name" --role admin
   ```
4. Check `https://<web>.onrender.com/readyz` (should say `"db":"up"`), then sign in at `/admin`.
5. Check the client IP in the web service's logs (`"msg":"request"` lines, `ip` field): it should be
   your own public IP. If it shows a `10.x`/Render address instead, raise `TRUST_PROXY` on web by one
   (and on the API to web + 1).
6. Custom domain: web service → **Settings → Custom Domains** → add `allyticlabs.com` and
   `www.allyticlabs.com`, create the DNS records Render shows; certificates are automatic. Then set
   `VITE_SITE_URL=https://allyticlabs.com` (web, redeploy so the build picks it up) and
   `CORS_ORIGINS=https://allyticlabs.com` (api).
7. Uptime: add `https://allyticlabs.com/readyz` to an uptime monitor (Better Stack or UptimeRobot,
   free tiers). Render's own health check uses `/healthz`.

Deploys: each service deploys automatically after a push to `main` once CI passes (`autoDeployTrigger:
checksPass`), and only when its own files changed (`buildFilter`). Roll back from the service's
**Events** page. Postgres backups: Render keeps daily backups (point-in-time recovery on paid plans);
disks get daily snapshots.

## First deployment (any other Docker host)

1. Create the PostgreSQL database and note its connection string.
2. Deploy **api** from `server/Dockerfile` (build context: repository root) with the variables above,
   a volume at `/data`, health check `GET /api/health`.
3. Deploy **web** from `client/Dockerfile` (build context: repository root) with
   `--build-arg VITE_SITE_URL=https://your-domain`, `API_ORIGIN` pointing at the API's internal
   address, health check `GET /healthz`.
4. Point the domain at the web service and turn on HTTPS (the platform or a CDN such as Cloudflare
   provides certificates). Set `TRUST_PROXY=1` on web.
5. Sign in at `/admin`, replace the sample content, and submit `https://your-domain/sitemap.xml` in
   Google Search Console.

## Caching and CDN

- `/assets/*`: fingerprinted file names, `Cache-Control: public, max-age=31536000, immutable`.
- HTML: `max-age=0` for browsers (revalidated with ETags), `s-maxage=60, stale-while-revalidate=300`
  so a CDN can absorb traffic while content edits still appear within a minute.
- `/api/*`: public content responses are cacheable for 60–300 s. Admin responses are `no-store`.
- `/uploads/*`: random names, cached for a year.

## Security

- HTTPS everywhere; HSTS is sent once requests arrive over HTTPS (`TRUST_PROXY` must be set so the
  web server sees `X-Forwarded-Proto`).
- Content-Security-Policy on every page (scripts limited to our own files plus hashed inline data),
  `X-Frame-Options: DENY`, `nosniff`, a strict referrer policy and permissions policy. The API adds
  Helmet's headers.
- Admin sessions: httpOnly, `SameSite=Strict` cookies; cross-site requests are rejected; sign-in is
  rate-limited. Containers run as a non-root user.

## Monitoring

- **Uptime**: monitor `https://your-domain/readyz` (checks web → API → database) every 1–5 minutes with
  any uptime service (Better Stack, UptimeRobot, Checkly…). `/healthz` is a liveness check for the
  platform.
- **Errors**: create a Sentry project (or a Sentry-compatible service such as GlitchTip) and set
  `SENTRY_DSN` on api and web and `VITE_SENTRY_DSN` at web build time. Only unexpected failures are
  reported, without personal data.
- **Logs**: both services log JSON lines to stdout (the API includes a request id, also returned in
  500 responses).
- **Real-user performance**: the admin dashboard shows traffic and Core Web Vitals.

## Releases, backups and rollbacks

- CI (`.github/workflows/ci.yml`) runs lint, tests, build, the browser smoke test, the Lighthouse
  budget, and a Docker Compose run on PostgreSQL for every push and pull request. Deploy only green
  commits from `main`.
- Migrations are additive and run automatically when the API starts. For a risky change, take a
  database snapshot first.
- Rolling back: redeploy the previous image. If that release added a migration, it is still applied,
  so keep migrations backwards-compatible (add columns first, remove them in a later release).
- Backups: rely on the managed database's daily backups / point-in-time recovery, and back up the
  uploads volume (or move uploads to object storage).
