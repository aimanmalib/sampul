# One image, one process: apps/api serves the JSON routes, the relay, /meta + /art and the built web app (apps/web/dist).
# Built from a clean `git archive` of HEAD by deploy/deploy.sh. Stage 1 builds; stage 2 carries only run-time files.
# No key ever enters the image: the relayer key file is mounted read-only at run time (deploy/compose.yaml).
FROM node:22-alpine AS build
WORKDIR /app
RUN npm install -g pnpm@12.9.1 --no-audit --no-fund
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY contracts/package.json contracts/
# Only the two apps: the contract toolchain (forge-std from GitHub) is not needed to serve the site.
RUN pnpm install --frozen-lockfile --filter api --filter web
COPY config ./config
COPY apps ./apps
RUN pnpm --filter web build && pnpm --filter api build \
  && rm -rf node_modules apps/*/node_modules \
  && pnpm install --frozen-lockfile --prod --filter api

FROM node:22-alpine
ENV NODE_ENV=production PORT=8080 SAMPUL_TRUST_PROXY=1
WORKDIR /app
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/apps/api/node_modules ./apps/api/node_modules
COPY --from=build /app/apps/api/package.json ./apps/api/
COPY --from=build /app/apps/api/dist ./apps/api/dist
COPY --from=build /app/apps/web/dist ./apps/web/dist
COPY apps/web/src/i18n ./apps/web/src/i18n
COPY config ./config
USER node
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8080/api/health >/dev/null || exit 1
CMD ["node", "apps/api/dist/main.js"]
