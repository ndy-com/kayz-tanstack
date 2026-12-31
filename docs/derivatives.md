# Creating Derivatives

The clean base template lives at the repository root. Each derivative is an independent project copied from a recorded `baseVersion` — keeping the base free of product-specific conditionals.

```sh
npm run create:variant -- dashboard ../my-dashboard
cd ../my-dashboard
./setup.sh
npm run dev
```

---

## What `create:variant` Copies & Excludes

- **Included (explicit allowlist in `scripts/create-variant.mjs`):** `src/`, `scripts/`, `tests/`, `e2e/`, `drizzle/`, `docs/`, `public/`, `.agents/skills/`, editor MCP & rule configs, `.github/workflows/` (`ci.yml` & `deploy.yml`), `Dockerfile`, `.dockerignore`, `compose.dev.yaml`, `compose.test.yaml`, `.env.example`, `.env.staging.example`, `.env.production.example`, `setup.sh`, `package.json`, `package-lock.json`, and core configs.
- **Excluded automatically:** `.env.local` and any non-example `.env*`, symlinks, `node_modules/`, `.git/`, `.output/`, `.nitro/`, `.tanstack/`, `test-results/`, `playwright-report/`, `.data/`, logs, and local SQLite files.
- **Safety checks:** Refuses to overwrite existing destinations, refuses destinations inside the source folder (including through symlinks), and updates `starter.config.json`, `package.json`, `package-lock.json`, `README.md`, and `docs/variant.md` while preserving `baseVersion`.

Running multiple local derivatives simultaneously works cleanly because each fresh `./setup.sh` generates an independent `COMPOSE_PROJECT_NAME`, random credentials, free `POSTGRES_PORT`, and isolated Docker volume.

---

## Derivative Recipes

- **Dashboard:** Use `create-variant`, build the navigation shell and entity UI **Frontend-First**, then add user-owned Drizzle tables, strict Zod validators, `*.service.server.ts` queries, and authenticated API routes. Never fabricate analytics before real data exists.
- **Chatbot:** Create a `chatbot` derivative, select an explicit AI provider SDK with server-only credentials (`*.server.ts`), stream responses through an authenticated API route, scope conversations/messages by verified `userId`, and add usage limits and cancellation handling.

## Maintenance Guidelines

- Keep `baseVersion` intact to track template provenance.
- Document product-specific changes in `docs/variant.md` and tailor the derivative's `README.md`.
- Preserve the 6-layer testing contract (`check`, `build`, `test:smoke`, `test:e2e`) alongside your derivative's feature tests.
- Port future base improvements deliberately rather than coupling derivatives through a shared runtime plugin layer.
