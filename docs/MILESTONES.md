# AllyticLabs web: milestones

Each phase ends with a checklist. `[x]` = done and verified, `[ ]` = open.

## Phase 0: Repository and tooling ✅
- [x] Git repo on GitHub (`main`)
- [x] npm workspaces monorepo (`client/`, with `server/` to follow)
- [x] Node 22 LTS, ESLint (flat config), Vite 8
- [x] Prototype kept in `prototype/` as the design reference

## Phase 1: React frontend ✅
**Architecture**
- [x] Feature-based folders (`app`, `components`, `features`, `content`, `services`, `hooks`, `lib`)
- [x] React Router 8 data router with real URLs (`/about`, `/solutions/:slug`, `/blog`, `/blog/:slug`)
- [x] Route loaders read data only through `services/content.js` (API-ready)
- [x] Form submissions go through `services/leads.js`, with a mock/live switch (`VITE_API_MODE`)
- [x] Shared fetch wrapper with timeout, abort and a single error shape (`services/http.js`)
- [x] Error boundary + 404 page inside the site layout
- [x] Scroll management: hash links, scroll-to-top on new page, position restored on back/forward

**Pages ported from the prototype (content and design unchanged)**
- [x] Home: hero canvas, stats, about, services, AI spotlight, solutions grid, process tabs, case-study carousel, industries, testimonials, banner, insights, contact
- [x] Solution detail ×6, with previous/next and related solutions
- [x] Blog index with category + search filters kept in the URL
- [x] Article page with reading progress and table of contents
- [x] About page: orbit, manifesto, team, values, careers

**Performance**
- [x] Each page loads separately (lazy routes), and each loads only its own CSS
- [x] React/router code in its own long-cacheable chunk; app code is 19.5 KB gzipped
- [x] Blog content split into its own chunk, loaded only when needed
- [x] Self-hosted fonts (Latin subset, no Google Fonts request)
- [x] Images fingerprinted for long-term caching; width/height set, `loading="lazy"`, `decoding="async"`, `fetchpriority` on the main image
- [x] Hero canvas pauses off-screen and in hidden tabs
- [x] Scroll effects update the DOM directly, once per animation frame, without re-rendering React
- [x] One shared IntersectionObserver for every reveal animation

**Accessibility**
- [x] Skip link, ARIA landmarks, breadcrumbs, `aria-current`, labelled forms with `aria-invalid`/`aria-describedby`
- [x] Mobile menu: Escape closes it, and its links can't be focused while it's hidden
- [x] `prefers-reduced-motion` respected (CSS + JS)

**Quality**
- [x] `npm run lint` clean
- [x] `npm run test:smoke`: 28 browser checks across all routes, interactions and mobile, with no console errors

**Carried forward**
- [ ] Replace placeholder content: `[XX]` stats, `[KEY RESULT]`, team names/photos/bios, sample blog posts, social links
- [ ] Design: the floating hero chip overlaps the headline at around 1366 px wide (same as the prototype)
- [ ] Case study detail pages (cards currently show "coming soon")

## Phase 2: Express + MongoDB API
- [ ] `server/` workspace: Express 5, layered as routes → controllers → services → models
- [ ] MongoDB with Mongoose models: Solution, Post, CaseStudy, Testimonial, TeamMember, Enquiry, Subscriber
- [ ] Seed script that imports the current `client/src/content` data
- [ ] REST endpoints: `GET /api/solutions[/:slug]`, `GET /api/posts[/:slug]`, `POST /api/enquiries`, `POST /api/newsletter`, `GET /api/health`
- [ ] Request validation (zod), central error handler, consistent JSON error shape
- [ ] Security: helmet, CORS allow-list, rate limiting on form endpoints, honeypot check, size limits
- [ ] Email notification for new enquiries (SMTP/Resend)
- [ ] Config via environment variables with validation; `.env.example`
- [ ] Structured logging (pino) and request IDs
- [ ] API tests (Vitest + Supertest + mongodb-memory-server)

## Phase 3: Connect client and API
- [ ] Point `services/content.js` and `services/leads.js` at the API; `VITE_API_MODE=live`
- [ ] Loading and error states for API failures; retry for the forms
- [ ] HTTP caching for content endpoints (ETag / Cache-Control)

## Phase 4: Content management
- [ ] Admin login (JWT in httpOnly cookie, bcrypt), role-based access
- [ ] Admin screens: posts (with markdown), solutions, case studies, team, view enquiries and subscribers
- [ ] Image uploads (S3/Cloudinary) with automatic resizing

## Phase 5: SEO and performance hardening
- [ ] Prerender/SSR the public pages (React Router framework mode or prerender at build time)
- [ ] Per-page meta description, Open Graph/Twitter tags, canonical URLs, JSON-LD (Organization, Article)
- [ ] `sitemap.xml` generated from the content
- [ ] Responsive images: AVIF/WebP + `srcset` (banner is 246 KB today)
- [ ] Preload the main hero font; drop unused weights
- [ ] Lighthouse CI budget: performance ≥ 95, accessibility = 100, CLS < 0.05
- [ ] Analytics (privacy-friendly) and Core Web Vitals reporting

## Phase 6: Deployment and operations
- [ ] Dockerfiles (client static/nginx or CDN; API on Node)
- [ ] CI (GitHub Actions): lint → test → build → smoke on every PR
- [ ] Hosting: client on a CDN (Vercel/Netlify/Cloudflare), API + MongoDB Atlas
- [ ] HTTPS, security headers, long-term caching for `/assets/*`, uptime monitoring, error tracking (Sentry)
