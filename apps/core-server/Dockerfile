# syntax=docker/dockerfile:1
# Build context = repo root (vritti-core). @vritti/* resolve from public npm.

# ============================================================================
# Builder — fetch deps (cached on the lockfile alone), install offline, build
# via Nx, then emit a self-contained prod bundle with `pnpm deploy`.
# ============================================================================
FROM node:26-alpine AS builder
WORKDIR /repo
RUN npm install -g pnpm@12.29.0
# Toolchain for native modules (argon2). Lives ONLY in the builder — the compiled
# binary is carried into the prod bundle, so the final image never has a compiler.
RUN apk add --no-cache python3 make g++
# Native modules always compile from source against this image's musl and its bundled
# Node headers (no download), never from a prebuilt binary: argon2 0.45's prebuilt musl
# build has crashed on Alpine before. Only scripts allowed in pnpm-workspace.yaml run.
ENV npm_config_build_from_source=true npm_config_nodedir=/usr/local

# Dependency layer keyed ONLY on the lockfile: `pnpm fetch` populates the store
# straight from pnpm-lock.yaml (no source needed), so this heavy download is a
# cache hit on every source-only change and only re-runs when the lockfile moves.
# patches/ is needed because pnpm-workspace.yaml pins patchedDependencies.
COPY pnpm-lock.yaml pnpm-workspace.yaml ./
COPY patches ./patches
RUN pnpm fetch

# Now the source. `--offline` links from the already-fetched store (no network), and
# argon2 compiles once here into the pnpm store.
COPY . .
RUN pnpm install --frozen-lockfile --offline

# Build the workspace-only permissions libs (no nx project, and dist/ is gitignored) so `pnpm deploy`
# bundles their compiled dist, then build this app. Every lib core-server imports must be listed —
# a missing one fails the tsc pass with "cannot find module", not at runtime.
RUN pnpm --filter @vritti/commerce-permissions --filter @vritti/communications-permissions --filter @vritti/gitea-permissions --filter @vritti/commerce-activities build
RUN pnpm exec nx build vritti-core-server

# Self-contained prod deployment: prod-only, flat node_modules — with the compiled
# argon2 from the store and the @vritti/commerce-permissions workspace lib (pnpm
# resolves `workspace:*`, so no hand-copy is needed) — in /prod.
# allowUnusedPatches: the workspace patches RN packages (bottom-sheet/zeego/…) that a
# core-server-only deploy doesn't include, which is otherwise a hard error.
RUN pnpm --filter vritti-core-server deploy --prod --legacy --config.allowUnusedPatches=true /prod

# ============================================================================
# Production — prod bundle + compiled output, non-root. No install, no compiler.
# ============================================================================
FROM node:26-alpine AS production
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3002
RUN apk add --no-cache wget

# Prod deps (built, incl. the bundled workspace lib) + the compiled app.
COPY --from=builder /prod/node_modules ./node_modules
COPY --from=builder /repo/apps/core-server/dist ./dist
# SQL migration files aren't compiled by SWC — copy them next to dist/db/migrate.js for `db:deploy`.
COPY --from=builder /repo/apps/core-server/src/db/migrations ./dist/db/migrations

RUN addgroup -g 1001 -S nodejs && adduser -S nestjs -u 1001 -G nodejs \
 && chown -R nestjs:nodejs /app
USER nestjs

EXPOSE 3002
HEALTHCHECK --interval=30s --timeout=10s --start-period=40s --retries=3 \
  CMD wget -q --spider http://localhost:3002/ || exit 1

CMD ["node", "dist/main.js"]
