# Local Development & Setup Guide

This guide covers one-command local setup, `./setup.sh` options, local PostgreSQL 17 container management, and connecting an existing external database.

---

## Prerequisites

- **Node.js 22.12 or newer** (`.nvmrc` pins Node 26 to match `@types/node` and CI)
- **npm** (bundled with Node.js)
- **Docker with Compose v2** (Docker Desktop or Docker Engine + Compose plugin) — only required when using the managed local PostgreSQL container

---

## One-Command Setup (`./setup.sh`)

Run from the repository root:

```sh
./setup.sh
npm run dev
```

What `./setup.sh` does automatically (and idempotently on repeated runs):

1. Verifies project integrity (`package.json`, `package-lock.json`, write permissions).
2. Validates `node >= 22.12` and `npm`.
3. Checks whether an external `DATABASE_URL` is already configured; otherwise verifies Docker Compose v2 and Docker daemon availability before starting work.
4. Installs pinned dependencies (`npm ci`), generates missing private secrets (`BETTER_AUTH_SECRET`, `POSTGRES_PASSWORD`, free `POSTGRES_PORT`, unique `COMPOSE_PROJECT_NAME`, `DATABASE_URL`) into `.env.local` with `0600` permissions while preserving existing values.
5. Starts PostgreSQL 17 via `compose.dev.yaml`, waits until healthy, applies committed Drizzle migrations (`npm run db:migrate`), and runs `npm run doctor`.

### Setup Script Options

| Flag                   | Behavior                                                                                                |
| ---------------------- | ------------------------------------------------------------------------------------------------------- |
| `./setup.sh`           | Full idempotent setup (`npm run setup`)                                                                 |
| `--name <slug>`        | Updates project slug across `starter.config.json`, `package.json`, `package-lock.json`, and `README.md` |
| `--title <text>`       | Sets display name in `starter.config.json` and `README.md` (defaults to title-cased `--name`)           |
| `--description <text>` | Sets project description in `starter.config.json`                                                       |
| `--dry-run`            | Validates prerequisites and flags, then prints planned steps without making changes                     |
| `--quick`              | Skips `npm ci` when `node_modules` already exists; runs `npm run predev` and `npm run doctor`           |
| `--verify`             | Runs `npm run check` (lint, typecheck, unit/DB tests) immediately after setup                           |
| `-h`, `--help`         | Displays full usage information                                                                         |

If any step fails, `./setup.sh` reports the exact failing line and exit code without deleting `.env.local` or database volumes. Fix the reported issue and re-run `./setup.sh` safely.

---

## What Runs Where

- **`compose.dev.yaml`** runs **PostgreSQL 17 only**, bound strictly to `127.0.0.1` on an available high port with a persistent named Docker volume.
- **TanStack Start / Vite** runs on your host machine (`npm run dev`, default port `3000`) for fast HMR. `npm run dev` runs `predev` automatically so a stopped database container is started and migrated before Vite boots.
- If you change the app port (e.g. `npm run dev -- --port 3001`), set `BETTER_AUTH_URL=http://localhost:3001` in `.env.local` so Origin/CSRF checks match the browser origin.

---

## Database Management Commands

Always use the npm wrappers instead of bare `docker compose` so `.env.local` precedence and the saved `COMPOSE_PROJECT_NAME` are loaded consistently:

| Command               | Action                                                                           |
| --------------------- | -------------------------------------------------------------------------------- |
| `npm run db:up`       | Generate missing local env settings, start PostgreSQL 17, and wait until healthy |
| `npm run db:status`   | Display this copy's PostgreSQL container status                                  |
| `npm run db:logs`     | Print the last 80 PostgreSQL log lines                                           |
| `npm run db:down`     | Stop and remove the container and network while **preserving the data volume**   |
| `npm run db:migrate`  | Apply committed SQL migrations from `drizzle/`                                   |
| `npm run db:generate` | Generate a new migration after editing `src/db/schema/`                          |
| `npm run db:studio`   | Launch Drizzle Studio against the configured database                            |
| `npm run doctor`      | Verify Node, auth config, PostgreSQL tables, standards, skills, and MCP files    |

### Preserving Data Across Restarts & Port Conflicts

- Keep `.env.local` intact across restarts. Never delete volumes to resolve password or migration issues.
- If the saved `POSTGRES_PORT` becomes occupied, update **both** `POSTGRES_PORT` and the port inside `DATABASE_URL` in `.env.local`, then run `npm run db:up` and `npm run doctor`.
- Each fresh copy created via `npm run create:variant` gets its own `COMPOSE_PROJECT_NAME`, port, credentials, and Docker volume so multiple local apps can run simultaneously without collision.

---

## Using an Existing External PostgreSQL Database

Set `DATABASE_URL` in `.env.local` (or process environment) before running `./setup.sh` or `npm run setup`:

```dotenv
DATABASE_URL=postgresql://user:password@host:5432/database
# Optional direct connection for migrations when DATABASE_URL is pooled:
MIGRATION_DATABASE_URL=postgresql://user:password@direct-host:5432/database
```

- External connections bypass Docker automatically.
- `npm run db:status`, `db:logs`, and `db:down` intentionally refuse to operate on external databases; use `npm run doctor` to verify connectivity.

---

## Verifying a Clean First-Run Setup

```sh
npm run test:setup
```

Creates an isolated temporary copy with no `.env.local` or `node_modules`, runs full `npm run setup`, writes a persistence marker to PostgreSQL, repeats `npm run setup` to prove idempotency, restarts the container (`db:down` → `db:up`), runs `npm run doctor`, verifies the marker survived, and cleans up only its own temporary copy and Docker volume.
