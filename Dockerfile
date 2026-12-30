FROM node:24-bookworm-slim AS manifests
WORKDIR /app
COPY package.json package-lock.json ./
COPY packages/shared/package.json packages/shared/
COPY apps/server/package.json apps/server/
COPY apps/web/package.json apps/web/

FROM manifests AS build
RUN npm ci --no-audit --no-fund
# The context is allowlisted by .dockerignore. Keep the source in a single
# layer on hosts that have to copy an entire filesystem for every layer.
COPY . .
RUN npm run build

FROM manifests AS production-deps
RUN npm ci --omit=dev --workspace=@hamomo/server --workspace=@hamomo/shared --no-audit --no-fund \
    && mkdir -p /site/apps/server \
    && mv node_modules /site/ \
    && cp apps/server/package.json /site/apps/server/
COPY --from=build /app/apps/server/dist /site/apps/server/dist
COPY --from=build /app/apps/web/dist /site/apps/web/dist

FROM node:24-bookworm-slim AS runtime
WORKDIR /app
RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates chromium-headless-shell fonts-noto-cjk fonts-liberation \
    && test -x /usr/lib/chromium/chromium-headless-shell \
    && rm -rf /var/lib/apt/lists/* \
    && install -d -o node -g node -m 0700 /data
COPY --chown=node:node --from=production-deps /site/ ./
ENV NODE_ENV=production PORT=4100 HOST=0.0.0.0 HAMOMO_DATA_DIR=/data \
    HAMOMO_CHROMIUM=/usr/lib/chromium/chromium-headless-shell HOME=/tmp
USER node
EXPOSE 4100
HEALTHCHECK --interval=20s --timeout=5s --start-period=8s --retries=3 \
    CMD ["node", "-e", "fetch('http://127.0.0.1:'+(process.env.PORT||4100)+'/healthz').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]
CMD ["node", "apps/server/dist/index.js"]
