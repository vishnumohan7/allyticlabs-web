# syntax=docker/dockerfile:1
# AllyticLabs API. Build from the repository root (npm workspaces share one lockfile):
#   docker build -f server/Dockerfile -t allyticlabs-api .

FROM node:22-bookworm-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
COPY server/package.json server/
COPY client/package.json client/
# Production dependencies of the API only (sharp ships prebuilt Linux binaries).
RUN npm ci --workspace server --omit=dev --no-audit --no-fund

FROM node:22-bookworm-slim
ENV NODE_ENV=production \
    PORT=5050 \
    UPLOAD_DIR=/data/uploads
WORKDIR /app
COPY --from=deps /app/node_modules node_modules
COPY server/package.json server/
COPY server/drizzle server/drizzle
COPY server/src server/src
# Uploaded images live on a volume mounted at /data (writable by the unprivileged "node" user).
RUN mkdir -p /data/uploads && chown -R node:node /data
VOLUME /data
USER node
WORKDIR /app/server
EXPOSE 5050
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://localhost:'+process.env.PORT+'/api/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"
# Migrations run on start (DB_MIGRATE_ON_START=true by default); SIGTERM triggers a graceful shutdown.
CMD ["node", "src/index.js"]
