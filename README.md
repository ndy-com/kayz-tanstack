# TanStack Start + PostgreSQL Production Template

A clean, production-hardened full-stack template built with **TanStack Start (Vite 8 + Nitro 3), React 19, TypeScript 6, Drizzle ORM, PostgreSQL 17, Better Auth (RBAC), Tailwind CSS v4, shadcn/ui, and Motion**.

Designed to be **plug-and-play for Frontend-First migrations**, backed by layered backend conventions, 6-layer testing (including read-only smoke tests), multi-stage Docker images, and multi-environment CI/CD (`development`, `staging`, `production`) — with zero demo feature code to remove.

---

## Quick Start

**Prerequisites:** **Node.js 22.12+** (Node 26 recommended via `.nvmrc`) and **Docker Desktop** (or Docker Engine with Compose v2).

### One-command setup

```sh
./setup.sh
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Unauthenticated visitors are redirected to `/sign-in`, where you can create your first account and land on `/app`.

`./setup.sh` is **idempotent and safe to re-run**: it validates Node.js, npm, and Docker, optionally renames project metadata, installs pinned dependencies (`npm ci`), generates missing private secrets in ignored `.env.local`, starts an isolated PostgreSQL 17 container on a free loopback port, applies Drizzle migrations, and runs `npm run doctor`. Existing `.env.local` values and database volumes are always preserved.

#### `./setup.sh` Flags

| Flag                   | Description                                                                                                                                                                                    |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `--name <slug>`        | Sets project slug (lowercase letters, digits, hyphens) across `starter.config.json`, `package.json`, `package-lock.json`, and `README.md` (auto-derives display title if `--title` is omitted) |
| `--title <text>`       | Sets display name in `starter.config.json` (used by page titles & Brand UI) and the `README.md` heading                                                                                        |
| `--description <text>` | Sets project description in `starter.config.json` (used by HTML meta description)                                                                                                              |
| `--dry-run`            | Validates prerequisites and flags, then prints planned steps without modifying any files or containers                                                                                         |
| `--quick`              | Skips `npm ci` when `node_modules` already exists and runs `npm run predev` + `npm run doctor`                                                                                                 |
| `--verify`             | Runs `npm run check` (`lint`, `typecheck`, `npm test`) automatically after setup completes                                                                                                     |
| `-h`, `--help`         | Prints full usage instructions and exits                                                                                                                                                       |

Examples:

```sh
./setup.sh --name my-saas --title "My SaaS" --description "Customer portal"
./setup.sh --dry-run
./setup.sh --quick --verify
```

### Using an external PostgreSQL database

Set `DATABASE_URL` in `.env.local` **before** running setup:

```dotenv
DATABASE_URL=postgresql://user:password@host:5432/database
# Optional direct URL for migrations when DATABASE_URL uses a connection pooler:
MIGRATION_DATABASE_URL=postgresql://user:password@direct-host:5432/database
```

When `DATABASE_URL` is already supplied, Docker is skipped automatically and migrations target your configured database. Always preserve provider TLS verification.

---

## What Is Included

| Layer                      | Technology & Standards                                                                                                                                                                                                                                                                 |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Framework & Routing**    | TanStack Start (`@tanstack/react-router`), Vite 8 (native `resolve.tsconfigPaths`), Nitro 3 (`node-server` → `.output/server/index.mjs`)                                                                                                                                               |
| **UI & Design System**     | React 19, Hybrid CSS (`@layer theme, base, legacy, components, utilities;` via `src/styles/globals.css` + `src/styles/legacy/index.css`), zero-FOUC dark mode (`ThemeToggle`), shadcn/ui (`button`, `card`, `input`, `label`, `dialog`), Lucide icons, Motion (`reducedMotion="user"`) |
| **Frontend Integration**   | Typed API client (`src/lib/http.ts` → `apiFetch` / `ApiClientError`), dev-only UI preview (`npm run dev:ui` without Docker/DB), migration guide (`docs/migration-guide.md`)                                                                                                            |
| **Authentication & RBAC**  | Better Auth (database-backed sessions, `disableCookieCache: true`), `admin` RBAC plugin (`src/lib/permissions.ts`), `npm run role:set` CLI                                                                                                                                             |
| **Database & ORM**         | PostgreSQL 17 (local Docker via `compose.dev.yaml`), Drizzle ORM + `node-postgres` pool (`DATABASE_POOL_MAX`, timeouts), forward-only SQL migrations                                                                                                                                   |
| **API & Server Security**  | `withApiSession` / `withApiPermission`, `requireSessionMiddleware` / `requirePermissionMiddleware` for `createServerFn`, `1 MiB` JSON cap (`413`), Origin/CSRF checks, `X-Request-Id`, Nitro security headers, `GET /api/health` readiness probe                                       |
| **Testing & Smoke Checks** | ESLint 10, TypeScript 6, Prettier 3, Node built-in unit/DB tests, read-only smoke test (`npm run test:smoke`), Playwright E2E, fresh-copy setup test                                                                                                                                   |
| **CI/CD & Containers**     | Multi-stage `Dockerfile` (`migrator` + non-root `runner`), parallel GitHub Actions CI (`ci.yml`), staging & production CD (`deploy.yml`)                                                                                                                                               |
| **AI Editor Workflow**     | Canonical `AGENTS.md` + `agent.md` + `CLAUDE.md` + Cursor/Copilot rules, 5 project skills (`.agents/skills/`), Context7 MCP configs                                                                                                                                                    |

---

## Development Workflow (Frontend-First → Backend → Release)

1. **Frontend First (Plug & Play):**
   - Drop or build public pages under `src/routes/` (or replace `src/routes/index.tsx` for a public landing page) and authenticated screens under `src/routes/_protected/`.
   - Place shared UI primitives in `src/components/ui/` (`npx shadcn@4.21.0 add <component>`), feature components in `src/components/`, static assets in `public/`, and design tokens in `src/styles/globals.css`.
   - Path alias `@/*` (`src/*`) works natively, and there is no Server/Client Component split — existing React SPA components migrate directly with standard hooks.
2. **Backend & Database Integration:**
   - Follow [docs/backend.md](docs/backend.md) and [docs/engineering-standards.md](docs/engineering-standards.md): **Table (`src/db/schema/`) → Migration (`drizzle/`) → Validator (`src/validators/`) → Service (`src/services/*.service.server.ts`) → API Route (`src/routes/api/`)**.
   - Guard every protected `createServerFn` with `requireSessionMiddleware` or `requirePermissionMiddleware`.
3. **Verification & Multi-Environment Release:**
   - Verify locally with `npm run check && npm run format:check && npm run build && npm run test:smoke && npm run test:e2e`.
   - Promote cleanly across environments using `.env.example`, `.env.staging.example`, and `.env.production.example`.

---

## Environment Matrix

| Environment     | Template File                 | Runtime Database                                | Trigger / Command                                                       |
| --------------- | ----------------------------- | ----------------------------------------------- | ----------------------------------------------------------------------- |
| **Development** | `.env.example` → `.env.local` | Local Docker PostgreSQL 17 (`compose.dev.yaml`) | `./setup.sh` then `npm run dev`                                         |
| **Staging**     | `.env.staging.example`        | Managed Staging PostgreSQL                      | Push to `main` or `workflow_dispatch` (`deploy.yml`)                    |
| **Production**  | `.env.production.example`     | Managed Production PostgreSQL                   | Semver tag `v*.*.*` or `workflow_dispatch` with approval (`deploy.yml`) |

---

## Command Reference

| Command                                   | Purpose                                                                         |
| ----------------------------------------- | ------------------------------------------------------------------------------- |
| `./setup.sh`                              | One-command prerequisite check, install, DB start, migrate, and `doctor`        |
| `npm run setup`                           | Node entrypoint for install, prepare, migrate, and `doctor`                     |
| `npm run dev`                             | Prepare local environment/DB (`predev`) and start Vite dev server               |
| `npm run dev:ui`                          | Start dev-only frontend preview without Docker/DB (`STARTER_UI_ONLY=1`)         |
| `npm run build` / `npm start`             | Build `.output/` and start the production Nitro Node server                     |
| `npm run check`                           | Run `lint`, `typecheck`, and `npm test`                                         |
| `npm run lint` / `npm run typecheck`      | Run ESLint 10 and strict TypeScript 6 type checking                             |
| `npm run format` / `npm run format:check` | Format or verify Prettier formatting across source and docs                     |
| `npm test`                                | Run unit, RBAC, setup, variant, and real PostgreSQL migration tests             |
| `npm run test:smoke`                      | Run read-only smoke checks on `.output` or `SMOKE_BASE_URL`                     |
| `npm run test:e2e`                        | Run Playwright browser & security E2E tests against disposable PostgreSQL       |
| `npm run test:setup`                      | Verify fresh-copy install, repeat setup, and Docker volume persistence          |
| `npm run db:up` / `db:down`               | Start or stop the managed local PostgreSQL container (volume preserved)         |
| `npm run db:status` / `db:logs`           | Inspect container status or last 80 log lines                                   |
| `npm run db:generate` / `db:migrate`      | Generate or apply committed Drizzle SQL migrations                              |
| `npm run db:studio`                       | Open Drizzle Studio                                                             |
| `npm run role:set -- <email> <role>`      | Grant a role (`admin`) or clear it (`""`)                                       |
| `npm run doctor`                          | Validate Node, auth env, DB connection/tables, standards, skills, and MCP files |
| `npm run create:variant -- <slug> <dir>`  | Create a clean independent derivative copy of this template                     |

---

## Documentation Map

| Document                                                       | Contents                                                                                                  |
| -------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| [docs/migration-guide.md](docs/migration-guide.md)             | Frontend-First migration map (React SPA / Next.js → TanStack Start), `dev:ui`, and `apiFetch`             |
| [docs/engineering-standards.md](docs/engineering-standards.md) | Phased FE-First → BE → Integration rules, security checklist, and code optimization standards             |
| [docs/architecture.md](docs/architecture.md)                   | Directory map, request/session flow, data & env precedence, and dependency compatibility                  |
| [docs/backend.md](docs/backend.md)                             | Layered API architecture, error contract, RBAC guide, and copy-paste feature blueprint                    |
| [docs/testing.md](docs/testing.md)                             | 6-layer testing pyramid, read-only smoke testing (local & live URLs), and feature test guide              |
| [docs/local-development.md](docs/local-development.md)         | `./setup.sh` options, local Docker PostgreSQL management, and external DB connections                     |
| [docs/deployment.md](docs/deployment.md)                       | Staging & production hosting, Docker `migrator`/`runner`, CI/CD workflows, healthchecks, and proxy tuning |
| [docs/ai-workflow.md](docs/ai-workflow.md)                     | AI editor setup (Codex, Claude Code, Cursor, VS Code/Copilot), project skills, and Context7 MCP           |
| [docs/derivatives.md](docs/derivatives.md)                     | Creating and maintaining independent derivative apps with `create:variant`                                |
| [docs/prompts.md](docs/prompts.md)                             | Ready-to-use prompts for setup, frontend-first migration, backend features, and verification              |
| [docs/variant.md](docs/variant.md)                             | Summary of framework differences from the Next.js base                                                    |

---

## Troubleshooting

- **Docker not running / not reachable:** Start Docker Desktop (or your Docker daemon) and re-run `./setup.sh`. Existing `.env.local` and volumes are preserved.
- **Saved local port is occupied:** Update both `POSTGRES_PORT` and the port in `DATABASE_URL` inside `.env.local`, then run `npm run db:up`.
- **Database password rejected:** Changing `POSTGRES_PASSWORD` does not alter an existing PostgreSQL volume's role password. Restore the original value or rotate the role password deliberately — never delete volumes containing data.
- **App running on a different port:** Keep `BETTER_AUTH_URL` aligned with the actual browser origin (e.g. `BETTER_AUTH_URL=http://localhost:3001` with `npm run dev -- --port 3001`).
- **Missing tables or connection failure:** Run `npm run db:migrate` then `npm run doctor`. Connection strings are never printed in diagnostic output.

---

MIT License. See [LICENSE](LICENSE) and [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
