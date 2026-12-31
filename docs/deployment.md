# Deployment & CI/CD Guide (Staging & Production)

Run this template on any Node.js or container platform connected to a persistent PostgreSQL database. The application filesystem is stateless and holds no database files.

---

## Environment Separation

| Environment     | Template Checklist            | Purpose                                                                                                                  |
| --------------- | ----------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| **Development** | `.env.example` → `.env.local` | Local host Vite dev server + Docker PostgreSQL 17 (`compose.dev.yaml`)                                                   |
| **Staging**     | `.env.staging.example`        | Pre-production environment mirroring production with an isolated PostgreSQL database and dedicated `BETTER_AUTH_SECRET`  |
| **Production**  | `.env.production.example`     | Live production runtime with managed PostgreSQL, HTTPS `BETTER_AUTH_URL`, proxy IP headers, and tuned connection pooling |

### Required & Optional Production Variables

Supply these via your hosting platform or secret manager (never commit filled secrets or pass them as Docker `--build-arg`):

```dotenv
NODE_ENV=production
HOST=0.0.0.0
PORT=3000

# Required
BETTER_AUTH_URL=https://your-app.example
BETTER_AUTH_SECRET=your-random-secret-at-least-32-characters
DATABASE_URL=postgresql://user:password@database-host:5432/app

# Recommended when DATABASE_URL uses a connection pooler (PgBouncer, Neon, Supabase)
MIGRATION_DATABASE_URL=postgresql://user:password@direct-host:5432/app

# Optional tuning & reverse proxy support
DATABASE_POOL_MAX=5
TRUSTED_PROXIES=10.0.0.0/24
IP_ADDRESS_HEADERS=cf-connecting-ip
```

- **TLS:** Keep provider-required TLS certificate verification enabled. Never disable certificate checks.
- **Origin consistency:** `BETTER_AUTH_URL` must match the exact public origin browsers use (scheme, host, and non-default port). Behind a reverse proxy or load balancer, set it to the public HTTPS URL, not the internal container address.
- **Reverse proxy IP resolution:** Configure `TRUSTED_PROXIES` (comma-separated proxy IPs/CIDRs) and/or `IP_ADDRESS_HEADERS` (e.g. `cf-connecting-ip`, `x-forwarded-for`) so Better Auth rate limiting tracks real client IPs instead of falling back to a shared bucket.

---

## Standard Release Sequence

Always apply database migrations **once per release** before routing traffic to new application instances:

```sh
npm ci
npm run db:migrate
npm run build
npm start
```

After deployment, verify the live instance with read-only smoke checks:

```sh
SMOKE_BASE_URL=https://your-app.example npm run test:smoke
```

`MIGRATION_DATABASE_URL` takes precedence only for `npm run db:migrate` and `drizzle-kit`; runtime queries always use `DATABASE_URL`.

---

## Docker Production Images

`Dockerfile` defines two production targets on `node:26-slim` (override with `--build-arg NODE_VERSION=...`):

1. **`migrator` target:** Installs production dependencies only (`pg`, `drizzle-orm`), copies `drizzle/` and `scripts/`, runs as non-root `node` user, and executes `node scripts/migrate.mjs` once per release.
2. **`runner` target (default):** Ships only `.output/` (Nitro's self-contained Node server with all runtime dependencies bundled), runs as non-root `node` user, listens on `HOST=0.0.0.0` and `PORT=3000`, and includes a liveness `HEALTHCHECK` against `/icon.svg`.

```sh
# Build images
docker build --target migrator -t my-app-migrate .
docker build -t my-app .

# 1. Run release migration job
docker run --rm \
  -e DATABASE_URL="$DATABASE_URL" \
  -e MIGRATION_DATABASE_URL="$MIGRATION_DATABASE_URL" \
  my-app-migrate

# 2. Start application container
docker run -d -p 3000:3000 \
  -e DATABASE_URL="$DATABASE_URL" \
  -e BETTER_AUTH_SECRET="$BETTER_AUTH_SECRET" \
  -e BETTER_AUTH_URL="https://your-app.example" \
  -e DATABASE_POOL_MAX="10" \
  my-app
```

`vite build` does not execute server modules, so no database or auth secrets are required at build time. Server environment variables are validated strictly by Zod (`src/lib/env.server.ts`) on startup.

---

## Health Checks & Security Headers

- **Liveness probe:** `GET /icon.svg` (used by Docker `HEALTHCHECK`) verifies the Node process is responsive without restarting healthy containers during a transient database outage.
- **Readiness probe:** `GET /api/health` runs `SELECT 1` against PostgreSQL and returns `200 { "status": "ok" }` or `503 { "status": "unavailable" }` with `Cache-Control: no-store`. Point Kubernetes, ECS, Fly, or load balancer readiness checks here.
- **Security headers:** Nitro `routeRules` (`vite.config.ts`) enforce `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, and `Permissions-Policy` across all routes, plus `Cache-Control: private, no-store` on `/app/**` and `/admin/**`. API responses add `X-Request-Id` and `Cache-Control: private, no-store`.

---

## Automated CI/CD (GitHub Actions)

Two workflows are preconfigured under `.github/workflows/`:

### 1. Continuous Integration (`.github/workflows/ci.yml`)

Runs on pushes to `main`/`develop` and all pull requests with parallel jobs:

- **`quality`:** `npm run lint`, `npm run typecheck`, `npm run format:check`, `bash -n setup.sh`, and `./setup.sh --dry-run`.
- **`security`:** `npm audit --omit=dev --audit-level=high` and `npm audit --audit-level=critical`.
- **`unit-and-db`:** `npm test` against an isolated disposable PostgreSQL 17 container.
- **`build-and-verify`:** `npm run build`, `npm run test:smoke`, and Playwright Chromium `npm run test:e2e` (with cached browser binaries and failure trace artifact upload).
- **`docker-verify`:** Validates both `migrator` and `runner` Docker build targets with Buildx layer caching.

### 2. Continuous Deployment (`.github/workflows/deploy.yml`)

Separates **Staging** and **Production** using GitHub Environments:

- **Staging:** Triggered automatically on push to `main` (or via manual `workflow_dispatch` selecting `staging`). Runs pre-release checks, publishes `ghcr.io/<owner>/<repo>:staging` + immutable commit SHA tags (plus `-migrator`), triggers optional deploy webhook, and runs post-deploy `npm run test:smoke`.
- **Production:** Triggered on semver tags (`v*.*.*`) or manual `workflow_dispatch` selecting `production`. Configure required reviewers in GitHub's `production` Environment settings for manual release approval. Publishes versioned + `latest` images (plus `-migrator`), triggers optional deploy webhook, and runs post-deploy `npm run test:smoke`.

#### GitHub Environment Variables & Secrets (per `staging` / `production` environment)

| Name                 | Type     | Required               | Purpose                                                                      |
| -------------------- | -------- | ---------------------- | ---------------------------------------------------------------------------- |
| `APP_URL`            | Variable | Optional (recommended) | Public environment URL used for automatic post-deploy `npm run test:smoke`   |
| `DEPLOY_WEBHOOK_URL` | Variable | Optional               | Platform deploy hook URL (Render, Railway, Coolify, Dokploy, Fly, custom CD) |
| `DEPLOY_HOOK_TOKEN`  | Secret   | Optional               | Bearer token sent in `Authorization` header to `DEPLOY_WEBHOOK_URL`          |

---

## Connection Pooling, Scaling & Operations

- **PostgreSQL pool:** `src/db/index.server.ts` uses a shared `node-postgres` pool (`DATABASE_POOL_MAX`, default `5`, `connectionTimeoutMillis: 5000`, `idleTimeoutMillis: 30000`, `statement_timeout: 15000`, graceful `beforeExit` drain). When scaling horizontally across multiple instances, calculate `instances × DATABASE_POOL_MAX` against your database connection limit or use a managed pooler.
- **Backups:** Docker volumes are local persistence, not backups. Enable automated point-in-time backups on your managed PostgreSQL provider and periodically test restoration.
- **Product-specific production additions:** Add an email provider (for `requireEmailVerification` and password reset), external error tracking/telemetry (e.g., Sentry/OpenTelemetry), and shared rate-limit storage (e.g., Redis/database) when scaling Better Auth across multiple instances.
