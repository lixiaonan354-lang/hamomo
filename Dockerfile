FROM node:24-bookworm-slim AS manifests
WORKDIR /app
COPY package.json package-lock.json ./
COPY packages/shared/package.json packages/shared/
COPY apps/server/package.json apps/server/
COPY apps/web/package.json apps/web/

FROM manifests AS build
RUN npm ci --no-audit --no-fund
COPY tsconfig.base.json ./
COPY packages/shared packages/shared
COPY apps/server apps/server
COPY apps/web apps/web
RUN npm run build

FROM manifests AS production-deps
RUN npm ci --omit=dev --workspace=@hamomo/server --workspace=@hamomo/shared --no-audit --no-fund

FROM node:24-bookworm-slim AS runtime
WORKDIR /app
RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates chromium fonts-noto-cjk fonts-liberation \
    && rm -rf /var/lib/apt/lists/* \
    && install -d -o node -g node -m 0700 /data
COPY --chown=node:node --from=production-deps /app/node_modules ./node_modules
COPY --chown=node:node --from=build /app/apps/server/dist ./apps/server/dist
COPY --chown=node:node --from=build /app/apps/web/dist ./apps/web/dist
COPY --chown=node:node apps/server/package.json ./apps/server/
ENV NODE_ENV=production PORT=4100 HOST=0.0.0.0 HAMOMO_DATA_DIR=/data \
    HAMOMO_CHROMIUM=/usr/bin/chromium HOME=/tmp
USER node
EXPOSE 4100
HEALTHCHECK --interval=20s --timeout=5s --start-period=8s --retries=3 \
    CMD ["node", "-e", "fetch('http://127.0.0.1:4100/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]
CMD ["node", "apps/server/dist/index.js"]
