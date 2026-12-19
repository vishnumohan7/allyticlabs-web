# syntax=docker/dockerfile:1
# AllyticLabs website (server-side rendering web server). Build from the repository root:
#   docker build -f client/Dockerfile --build-arg VITE_SITE_URL=https://allyticlabs.com -t allyticlabs-web .
# VITE_* values are baked into the bundles at build time; everything else is read at run time.

FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY client/package.json client/
COPY server/package.json server/
RUN npm ci --workspace client --no-audit --no-fund
COPY client client
ARG VITE_SITE_URL=https://allyticlabs.com
ARG VITE_API_URL=
ARG VITE_SENTRY_DSN=
ENV VITE_SITE_URL=$VITE_SITE_URL VITE_API_URL=$VITE_API_URL VITE_SENTRY_DSN=$VITE_SENTRY_DSN
RUN npm run build -w client

FROM node:22-bookworm-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
COPY client/package.json client/
COPY server/package.json server/
RUN npm ci --workspace client --omit=dev --no-audit --no-fund

FROM node:22-bookworm-slim
ARG VITE_SITE_URL=https://allyticlabs.com
ARG VITE_API_URL=
ARG VITE_SENTRY_DSN=
# The web server uses VITE_SITE_URL (sitemap) and the API/Sentry origins (CSP) at run time too.
ENV NODE_ENV=production \
    PORT=4173 \
    VITE_SITE_URL=$VITE_SITE_URL VITE_API_URL=$VITE_API_URL VITE_SENTRY_DSN=$VITE_SENTRY_DSN
WORKDIR /app
COPY --from=deps /app/node_modules node_modules
COPY client/package.json client/server.mjs client/
COPY client/web client/web
COPY --from=build /app/client/dist client/dist
USER node
WORKDIR /app/client
EXPOSE 4173
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://localhost:'+process.env.PORT+'/healthz').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"
CMD ["node", "server.mjs"]
