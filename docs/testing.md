# Testing & Smoke Testing Guide

This template enforces automated verification across six distinct layers — covering static code quality, unit/RBAC logic, real PostgreSQL constraints, read-only deployment smoke checks, browser E2E security/auth flows, and clean first-run setup persistence.

---

## 6-Layer Testing Pyramid

| Layer                              | Command                                                                         | Environment                                            | Scope & Files                                                                                                                                                                                            |
| ---------------------------------- | ------------------------------------------------------------------------------- | ------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **1. Static Quality & Setup Lint** | `npm run lint`, `npm run typecheck`, `npm run format:check`, `bash -n setup.sh` | Local / CI                                             | ESLint 10, strict TypeScript 6, Prettier 3, shell syntax & `--dry-run`                                                                                                                                   |
| **2. Backend & RBAC Unit**         | `npm test`                                                                      | Isolated Node test runner                              | RBAC role authorization matrix, DB URL & safe error mapping (`tests/backend.test.mjs`)                                                                                                                   |
| **3. Database & Migrations**       | `npm test`                                                                      | Disposable PostgreSQL 17 (`tmpfs`)                     | Migration idempotency, 4 core auth tables, unique/FK/cascade constraints, `role:set` CLI (`tests/database.test.mjs`)                                                                                     |
| **4. Setup & Template Integrity**  | `npm test`, `npm run test:setup`                                                | Temp dir + disposable PostgreSQL 17                    | `.env.local` generation/preservation, `create:variant` allowlist, fresh-copy install & volume persistence (`tests/setup.test.mjs`, `tests/variant.test.mjs`, `scripts/test-setup.mjs`)                   |
| **5. Deployment Smoke Testing**    | `npm run test:smoke`                                                            | Local `.output` server or live `SMOKE_BASE_URL`        | Fast read-only probe of liveness, DB readiness, security headers, SSR pages, 404, auth redirects & boundaries (`scripts/smoke.mjs`)                                                                      |
| **6. Browser & Security E2E**      | `npm run test:e2e`                                                              | Chromium + `.output` server + disposable PostgreSQL 17 | Full signup/signin/signout lifecycle, responsive `390x844` + reduced motion, `/api/health`, security headers, RBAC `401→403→200→403`, revoked cookie replay (`e2e/auth.spec.ts`, `e2e/security.spec.ts`) |

---

## Smoke Testing (`npm run test:smoke`)

Smoke tests are strictly **read-only**, fast (~5–15s), and safe to run against live staging and production deployments.

### Checks Performed

1. `GET /icon.svg` → `200` (`image/svg+xml`) liveness check
2. `GET /api/health` → `200 { "status": "ok" }`, `Cache-Control: no-store`, and Nitro security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`)
3. `GET /sign-in` and `GET /sign-up` → `200` SSR render with security headers
4. `GET /__smoke-not-found__` → `404` error handling
5. `GET /` and `GET /app` (unauthenticated) → redirect to `/sign-in`
6. `GET /api/auth/get-session` → `null`, `GET /api/auth/admin/list-users` → `401`, cross-origin `POST /api/auth/sign-up/email` → `403`

### Running Against the Local Production Build

```sh
npm run build
npm run test:smoke
```

Boots a disposable PostgreSQL 17 container, applies migrations, starts `.output/server/index.mjs` on `127.0.0.1:3102`, executes all smoke checks, shuts down gracefully, and removes the temporary container.

### Running Against Live Staging or Production

```sh
SMOKE_BASE_URL=https://staging.your-app.example npm run test:smoke
SMOKE_BASE_URL=https://your-app.example npm run test:smoke
```

This same command runs automatically at the end of `deploy-staging` and `deploy-production` in `.github/workflows/deploy.yml` whenever `vars.APP_URL` is configured.

---

## Feature Testing Checklist

When adding a new feature following [docs/engineering-standards.md](engineering-standards.md):

1. **Frontend-First phase:** Add Playwright tests in `e2e/` verifying core interactions, loading/empty/error states, reduced motion, and zero horizontal overflow at `390x844` and desktop widths.
2. **Backend & Database phase:**
   - Add unit tests in `tests/*.test.mjs` for Zod validators, RBAC permissions, and migration/constraint behavior.
   - Add E2E API/integration tests in `e2e/` covering `401` unauthenticated, `403` unauthorized/wrong-origin, `413` oversized payload, `422` validation errors, `404` cross-account isolation, and revoked sessions.
3. **Pre-release verification gate:**

```sh
npm run check && npm run format:check && npm run build && npm run test:smoke && npm run test:e2e
```
