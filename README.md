# allyticlabs-web

Company website for AllyticLabs, built on the MERN stack (MongoDB, Express, React, Node).

| Part | Status | Tech |
|---|---|---|
| `client/` | Phase 1 complete | React 19, React Router 8 (data router), Vite 8 |
| `server/` | Phase 2 (next) | Express + MongoDB (Mongoose) |
| `prototype/` | Reference only | Original single-file HTML design |

See [docs/MILESTONES.md](docs/MILESTONES.md) for the phase plan and checklists.

## Requirements

- Node.js **22.22 or newer** (required by React Router 8)
- Google Chrome (only for the smoke test)

## Getting started

```bash
npm install          # installs all workspaces
npm run dev          # client dev server on http://localhost:5173
npm run build        # production build -> client/dist
npm run preview      # serve the production build locally
npm run lint
npm run test:smoke -w client   # after `npm run build`: loads every route in headless Chrome
```

Copy `client/.env.example` to `client/.env` to change settings. `VITE_API_MODE=mock` (the default) keeps form submissions in the browser until the API exists.

## Client architecture

```
client/src
├── app/            router, root layout, error/404 boundary
├── components/
│   ├── layout/     Header, Footer, BackToTop, ScrollManager
│   └── ui/         Reveal, SectionHead, PageHero, CtaBanner, Logo, icons…
├── features/       one folder per page (home, solutions, blog, about) with its own CSS
├── content/        static content; API-backed collections move to MongoDB in Phase 2
├── services/       http.js (fetch wrapper), content.js (loaders' data source), leads.js (forms)
├── hooks/          useInView, useScrollFrame, useAutoAdvance, useReducedMotion
├── lib/            images (hashed URLs), viewport (shared IntersectionObserver), format
├── styles/         global.css (design tokens + shared components)
└── assets/img/     images, fingerprinted at build time
```

Key decisions:

- **Pages read data only through `services/content.js`** (via route loaders). Moving to the API in Phase 2 changes that file, not the pages.
- **Every page except home is lazy-loaded**, and each loads only its own JS and CSS.
- **Animations stay off the main thread where possible.** Scroll effects write to the DOM in `requestAnimationFrame` instead of re-rendering React. The hero canvas pauses when it's off-screen or the tab is hidden. One shared IntersectionObserver handles every reveal animation. `prefers-reduced-motion` is respected throughout.
