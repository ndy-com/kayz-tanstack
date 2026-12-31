# Build on this template

This is a **production-ready TanStack Start + PostgreSQL template** (`kayz` family). Turn product ideas or frontend migrations into clean, secure, tested full-stack applications. Keep explanations concise and practical, follow the **Frontend-First → Backend → Integration** workflow, and ask only about product decisions that materially change the work.

## First prompt: set up, then build

A request to build or run an app includes preparing its local development environment. Do this on the first feature prompt even if the user never asks about a database. For read-only questions or reviews, do not start services unnecessarily.

1. Read `README.md`, `package.json`, `docs/engineering-standards.md`, and `.agents/skills/starter-setup/SKILL.md`.
2. If dependencies are missing, run `npm run setup`. If installed, run `npm run predev` and `npm run doctor`. These commands preserve existing settings and data, prepare missing secrets, start managed PostgreSQL, wait for health, and apply committed migrations. Fix a reported setup problem before relying on database behavior.
3. Use the local Docker database by default when no `DATABASE_URL` is supplied. Do not ask users to choose a database provider, generate passwords, copy environment files, or create tables for local development. If an existing Docker installation is stopped, start it when permitted.
4. Start `npm run dev` in a persistent terminal unless this project's preview is already running. Verify the actual URL responds. Keep `BETTER_AUTH_URL` matched to that origin, including the port. Avoid duplicate servers.
5. Continue the user's requested feature. Setup alone does not complete a request to build an app.

Use the relevant skill below. Clients without skill discovery should open its file directly. `agent.md` is an alternate entrypoint to these canonical instructions.

| Task                                                   | Project skill                             |
| ------------------------------------------------------ | ----------------------------------------- |
| First app prompt or setup problem                      | `.agents/skills/starter-setup/SKILL.md`   |
| Migrate an existing project (staged FE-First → BE)     | `.agents/skills/migrate-project/SKILL.md` |
| Start, inspect, stop, or troubleshoot the dev database | `.agents/skills/dev-database/SKILL.md`    |
| Build a feature (FE-First, BE, Integration, Tests)     | `.agents/skills/build-feature/SKILL.md`   |
| Create a dashboard/chatbot/other derivative            | `.agents/skills/create-variant/SKILL.md`  |

## Project migration workflow (staged)

When the user asks to migrate an existing project (React SPA, Vite, CRA, Next.js, or HTML/CSS), open `.agents/skills/migrate-project/SKILL.md` and `docs/migration-guide.md`, then execute these stages in order:

0. **Discovery & compatibility audit (read-only):** Map source routes, components, hooks, dependencies, CSS (`:root` variables, resets, `@font-face`, animations, `z-index`), env vars, and backend/DB usage. Present a concise migration map and flag conflicts before editing.
1. **Identity & preview setup:** Optionally rename via `./setup.sh --name <slug> --title "<Title>" --description "<Desc>" --dry-run`. Use `npm run dev:ui` for database-free Frontend-First preview; use `./setup.sh --quick` or `npm run predev && npm run doctor` when DB/auth is needed.
2. **Hybrid CSS & assets (zero forced rewrite):** Copy assets to `public/`. Copy existing CSS verbatim into `src/styles/legacy/` imported via `src/styles/legacy/index.css` (`@layer legacy`), or keep `*.module.css`. Never rewrite working CSS into Tailwind/shadcn just because those libraries exist; use Tailwind v4 + shadcn/ui for **new** UI/UX aligned with existing tokens.
3. **Components, hooks & routes (Frontend-First):** Move UI into `src/components/`, hooks into `src/hooks/`, and routes into `src/routes/` (landing → `index.tsx`, public → `src/routes/`, auth → `_auth/`, signed-in → `_protected/`). Strip `"use client"`, use `@/*`, translate router/env primitives (`Link`, `useNavigate`, `Route.useParams()`, `head()`, `NEXT_PUBLIC_*` → `import.meta.env.VITE_*`).
4. **Frontend review gate:** Run `npm run lint`, `npm run typecheck`, and `npm run build`. Verify `390px` + desktop layout, visual parity, states, and zero console/hydration errors. Pause for user review before Stage 5 unless full end-to-end migration was requested in one pass.
5. **Backend, database & auth integration:** Add Drizzle tables (`src/db/schema/`), generate/inspect/apply migrations, create `.strict()` Zod validators (`src/validators/`), server-only services (`src/services/*.service.server.ts`), thin API routes (`withApiSession`/`withApiPermission`, `readJson`), guarded `createServerFn` middlewares, and wire frontend fetches via `apiFetch`/`ApiClientError` (`src/lib/http.ts`).
6. **Multi-layer testing & self-improvement:** Add unit (`tests/`) and E2E (`e2e/`) tests, run the full verification gate below, and persist any durable migration lesson per the Self-Improvement Loop.

## Development, staging & production environments

- **Development:** Run `./setup.sh` (idempotent, supports `--dry-run`, `--quick`, `--verify`) or `npm run setup`. `compose.dev.yaml` runs PostgreSQL 17 only; TanStack Start runs on the host (`npm run dev`). Use `npm run db:up`, `db:status`, `db:logs`, and `db:down` so `.env.local` and the saved Compose project name are loaded. Preserve `.env.local` and never delete volumes to repair setup. Supplied external connections bypass Docker. See `docs/local-development.md`.
- **Staging & Production:** Use `.env.staging.example` and `.env.production.example` as environment checklists (`DATABASE_URL`, `MIGRATION_DATABASE_URL`, `BETTER_AUTH_SECRET`, HTTPS `BETTER_AUTH_URL`, `DATABASE_POOL_MAX`, `TRUSTED_PROXIES`, `IP_ADDRESS_HEADERS`). Build with `npm run build` / `Dockerfile` (`runner` + `migrator` targets), probe readiness at `GET /api/health`, and deploy via `.github/workflows/ci.yml` + `deploy.yml` with post-deploy `SMOKE_BASE_URL=... npm run test:smoke`. See `docs/deployment.md`.

## Current documentation with Context7

For library, framework, SDK, API, CLI, or cloud-service syntax, configuration, setup, migrations, or library-specific debugging, use Context7 even when the API seems familiar. Do not use it for pure business logic, general programming, or code review without an API question.

1. Call `resolve-library-id` with the library's official name and the actual question, unless the user supplied an exact Context7 library ID.
2. Select the official project or authoritative docs by relevance, reputation, coverage, and installed version. Refine a mismatched search.
3. Call `query-docs` with the resolved ID and a focused question. Use separate queries for unrelated concepts and observe the tool's call limits.
4. Check the examples against the installed version. If Context7 is unavailable, say so, use official documentation, and continue work that does not depend on the missing answer. Do not claim a connection was tested just because its config exists.

Project-scoped MCP files for Codex, Claude Code, Cursor, and VS Code are included. See `docs/ai-workflow.md` for activation. Never put credentials into prompts or committed MCP files.

## Code map and boundaries

- `src/routes`: TanStack Start file routes (`@tanstack/react-router`). Pages render on the server first, then hydrate; there are no Server Components, so any component may use hooks. `src/routeTree.gen.ts` is generated by Vite and committed.
- `src/routes/_auth.tsx` + `_auth/`: signup/signin. `src/routes/_protected.tsx` + `_protected/`: protected app screens. The underscore prefix marks a pathless layout; it does not affect URLs.
- `src/routes/api/**`: server routes (`createFileRoute(path)({ server: { handlers: { GET, POST, ... } } })`). Dynamic segments use `$id`; `$.ts` is a catch-all. Built-in routes: `/api/auth/$` and `/api/health`.
- `src/lib/auth.server.ts`, `auth-client.ts`, `session.ts`, `session.server.ts`: Better Auth server, browser client, database-backed session checks (`disableCookieCache: true`), and reusable server-function auth/permission middlewares (`requireSessionMiddleware`, `requirePermissionMiddleware`). Keep `tanstackStartCookies()` last in the plugin list.
- Files ending in `.server.ts` are server-only: TanStack Start's import protection fails the build if the browser bundle imports one. Keep secrets, the database pool, services, and Better Auth's server instance behind that suffix.
- `src/lib/permissions.ts`: shared access control statement and roles (`user`, `admin`) for the Better Auth admin plugin. Imported by both server and client, so keep it free of secrets and `.server.ts` imports.
- `src/db/schema/`, `src/db/index.server.ts`, `drizzle/`: PostgreSQL tables, shared `node-postgres` pool (with configurable `DATABASE_POOL_MAX`, timeouts, and `checkDatabaseHealth()`), and committed migrations.
- `src/lib/api.server.ts`: `withApiSession`, `withApiPermission`, `readJson` (`1 MiB` body limit + `Content-Type` check), `ApiError`, `X-Request-Id`, `Cache-Control: private, no-store`, and structured safe error logging.
- `src/lib/http.ts`: typed browser API client (`apiFetch`, `ApiClientError`) aligned with `api.server.ts` responses.
- `src/services/`: server-only application logic and all domain Drizzle queries (`*.service.server.ts`).
- `src/validators/`: strict Zod input schemas (`.strict()`) and inferred types.
- `src/components/ui`: owned shadcn/ui primitives (`button`, `card`, `input`, `label`, `dialog`) plus `ThemeToggle` for zero-FOUC dark mode. Reuse them and `cn()`; add components with `npx shadcn@4.21.0 add <component>`.
- `src/styles/globals.css` & `src/styles/legacy/index.css`: Hybrid CSS + UI Library architecture using `@layer theme, base, legacy, components, utilities;` (`@tailwindcss/vite`). Migrated CSS lives intact in `src/styles/legacy/` (`@layer legacy`) or `*.module.css` without being rewritten into Tailwind; new UI/UX uses Tailwind v4 tokens + shadcn/ui aligned to existing design tokens. Motion imports come from `motion/react`; respect reduced motion.
- `vite.config.ts`: native `resolve.tsconfigPaths: true` and Nitro `routeRules` enforcing security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`) and `private, no-store` on protected routes.
- `starter.config.json`, `.kayz/template.json` (CLI manifest), and `src/config/site.ts`: identity, capabilities, and common paths.

## Feature workflow, security & optimization rules

Follow `docs/engineering-standards.md` and `docs/backend.md`:

1. **Frontend First & Hybrid CSS:** Build and review UI screens, components, responsive layouts (`390px` + desktop), accessibility, and loading/empty/error states before backend wiring (`npm run dev:ui` allows dev-only UI preview without Docker/DB; see `docs/migration-guide.md`). Preserve migrated CSS as-is in `src/styles/legacy/` (`@layer legacy`) — never force-rewrite it into Tailwind/shadcn or change existing visuals unnecessarily; use shadcn/ui + Tailwind v4 for new UI/UX aligned with the existing design system.
2. **Authenticate at every server boundary:** Layout guards (`_protected.tsx`) protect page navigation only. APIs must use `withApiSession(request, handler)` (returns JSON `401`). Every protected `createServerFn` is a callable HTTP endpoint and **must** attach `requireSessionMiddleware` or `requirePermissionMiddleware` from `src/lib/session.ts` directly.
3. **Authorize separately for cross-account access:** Declare resources/actions in `src/lib/permissions.ts`, guard APIs with `withApiPermission`, pages with `hasPermissionFn` (`throw notFound()`), and server functions with `requirePermissionMiddleware`. Name cross-account service functions with an `Any` suffix. Hiding UI is never the access check.
4. **Database & query discipline:** Use PostgreSQL `pgTable`/boolean/timestamptz and async queries. Keep each table in `src/db/schema/<table>.ts`, export from `index.ts`, use sibling imports for foreign keys, add indexes for filters/sorts, select explicit columns, avoid N+1 queries, and filter ownership by verified `userId` in SQL. Never rewrite applied migrations or use SQLite/unsafe TLS shortcuts.
5. **Thin API routes & strict validation:** Validate bodies, IDs, and bounded pagination with `.strict()` Zod schemas before service calls. Require configured `Origin` and reject `Sec-Fetch-Site: cross-site` on all cookie-authenticated mutations. Keep SQL inside `src/services/*.service.server.ts`.

## Self-improvement & quality loop

- **Root-cause learning:** After any user correction, repeated failure, version quirk, CSS/migration clash, or missed check, diagnose the root cause (never patch symptoms blindly), fix it, and add a regression test when behavior is testable.
- **Persist durable lessons in the right file (anti-bloat):** Update the single authoritative location rather than bloating `AGENTS.md`:
  - Coding, security, or optimization rules → `docs/engineering-standards.md`
  - Migration gotchas or framework mappings → `docs/migration-guide.md` or `.agents/skills/migrate-project/SKILL.md`
  - Backend/API/RBAC patterns → `docs/backend.md`
  - Test gaps or smoke-check updates → `docs/testing.md`
  - Invariant repo-wide rules → `AGENTS.md`
    Refine or replace outdated lines instead of appending duplicates. Never record secrets or one-off transient errors.
- **Pre-handoff self-review gate:** Before claiming completion, audit the diff against:
  1. Auth/RBAC on every API route & `createServerFn` plus clean `.server.ts` boundaries.
  2. Hybrid CSS preservation & visual consistency (no forced rewrites of migrated CSS).
  3. SQL/query/bundle optimization (explicit projections, indexes, no N+1, bounded pagination).
  4. Documentation, skill, and `scripts/doctor.mjs` sync if commands, paths, or env vars changed.
  5. Fresh verification command evidence from this session.

## Verify and hand off

See `docs/testing.md` for the full 6-layer testing strategy:

- Run `npm run check`, `npm run format:check`, and `npm run build` for substantive changes.
- Run `npm run test:smoke` to verify the production build (or `SMOKE_BASE_URL=<url> npm run test:smoke` after staging/production deploy).
- Run `npm run test:e2e` after building for auth, routing, security, or UI changes.
- Run `npm run test:setup` for setup, Docker Compose, or `create:variant` changes.
- Add unit tests (`tests/`) and integration/E2E tests (`e2e/`) for real behavior and data isolation whenever adding features.

Report the result, how to use it, checks run, and any remaining limitation. Keep derivative-specific product features out of the clean base template. Do not deploy, purchase services, or choose an AI provider unless explicitly asked.
