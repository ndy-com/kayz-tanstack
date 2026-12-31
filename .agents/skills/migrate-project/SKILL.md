---
name: migrate-project
description: Migrate an existing frontend or full-stack project (React SPA, Vite, CRA, Next.js, or HTML/CSS) into this TanStack Start + PostgreSQL template in clear stages using Hybrid CSS + UI Library, Frontend-First review, Backend/DB integration, and multi-layer verification.
---

Read `AGENTS.md`, `docs/migration-guide.md`, `docs/engineering-standards.md`, `docs/backend.md`, and `docs/testing.md` first. Consult Context7 per `AGENTS.md` before relying on library APIs. Do not add a second framework, ORM, auth library, component system, motion library, or Tailwind v3 config.

Execute the stages below in order. Pause at Stage 4 for user review before wiring backend persistence unless the user explicitly requested a full end-to-end migration in one pass.

## Stage 0 — Discovery & Compatibility Audit (Read-Only)

Inspect the source project without editing target files yet:

1. **Structure & dependencies:** Map pages/routes, components, hooks, utilities, static assets, and `package.json` dependencies. Flag packages redundant with this template (router, CSS merger, theme switcher, icon library, motion, ORM, auth).
2. **CSS system audit:** Inventory global stylesheets, resets (`*`, `html`, `body`, `button`), `:root` / `.dark` custom properties, `@font-face` imports, animations/`@keyframes`, responsive media queries, and `z-index` stacks. Flag collisions with template tokens (`--background`, `--foreground`, `--primary`, `--card`, `--muted`, `--border`, `--radius`, `--destructive`) and shadcn `Dialog` (`z-50`).
3. **Environment & backend inventory:** List browser env vars (`NEXT_PUBLIC_*`, `REACT_APP_*`, `VITE_*`), server secrets, API routes, database schema/queries, and auth assumptions.
4. **Present a concise migration map** (what moves where, what conflicts need alignment, and what stays untouched) before modifying code.

## Stage 1 — Identity & Preview Setup

1. Optionally rename project identity with `./setup.sh --name <slug> --title "<Title>" --description "<Desc>" --dry-run` (or `node scripts/rename.mjs`), then apply when confirmed.
2. For Frontend-First migration before DB/auth wiring, run `npm run dev:ui` (`STARTER_UI_ONLY=1`, dev-only — never active in production).
3. When database and auth are needed (Stage 5), run `./setup.sh --quick` (or `npm run predev && npm run doctor`) so `.env.local`, Docker PostgreSQL 17, and migrations are ready without overwriting existing settings or data.

## Stage 2 — Hybrid CSS & Static Assets (Zero Forced Rewrite)

1. Copy static assets (images, favicons, local fonts) into `public/`.
2. Copy existing CSS files **verbatim** into `src/styles/legacy/` (preserving structure, colors, typography, layout, animations, and responsive rules) and import them in original order inside `src/styles/legacy/index.css` (loaded in `@layer legacy`). For isolated component stylesheets, keep CSS Modules (`*.module.css`), which Vite 8 supports natively.
3. Resolve `:root` token collisions intentionally — either align the base tokens in `src/styles/globals.css` (`@layer base`) to the migrated brand palette or scope legacy-only variables under a wrapper class (e.g., `.legacy-theme`). Avoid duplicate styling rules and conflicting dark-mode selectors (`.dark` vs `prefers-color-scheme`).
4. **Never** rewrite working migrated CSS into Tailwind utilities or rebuild existing screens with shadcn/ui solely because those libraries are installed. Keep existing visuals untouched unless explicitly requested. Use Tailwind v4 + shadcn/ui (`src/components/ui/`, `npx shadcn@4.21.0 add <component>`) for **new** UI/UX aligned with the existing design tokens.

## Stage 3 — Components, Hooks & Routes (Frontend-First)

1. Move feature components into `src/components/<feature>/`, shared UI primitives into `src/components/ui/`, hooks into `src/hooks/`, and browser utilities into `src/lib/`. Use `@/*` (`src/*`) imports.
2. Remove `"use client"` directives — TanStack Start renders on the server first and hydrates on the client with no Server/Client Component split, so React hooks work directly.
3. Map routes under `src/routes/`:
   - Public landing page → replace `src/routes/index.tsx`.
   - Other public pages → add directly under `src/routes/`.
   - Auth pages → customize `src/routes/_auth/sign-in.tsx`, `sign-up.tsx`, and `src/components/auth-form.tsx`.
   - Signed-in screens → place under `src/routes/_protected/` so `_protected.tsx`'s session guard applies.
4. Translate framework primitives:
   - `Link` (`react-router-dom` / `next/link`) → `@tanstack/react-router` (`to="..."`).
   - `useNavigate` / `useRouter().push` → `@tanstack/react-router` `useNavigate()`.
   - `useParams` → `Route.useParams()` with `$id.tsx` dynamic segments.
   - `metadata` → `head: () => ({ meta: [...] })` in `createFileRoute`.
   - `clsx` + `tailwind-merge` → `cn` from `@/lib/utils` (or `"cn"`).
   - `next-themes` → built-in `<ThemeToggle />` (`src/components/theme-toggle.tsx`).
   - `NEXT_PUBLIC_*` / `REACT_APP_*` → `import.meta.env.VITE_*`. Never expose server secrets in `VITE_*`.

## Stage 4 — Frontend Verification & Review Gate

1. Run `npm run lint`, `npm run typecheck`, and `npm run build`.
2. Verify responsive layout at `390px` (mobile) and desktop widths with zero horizontal overflow, visual parity with the source app, loading/empty/error states, reduced motion (`MotionConfig reducedMotion="user"`), and zero console/hydration errors.
3. Stop and report what migrated cleanly, what visually changed (if anything), and what awaits backend wiring. Wait for user review before Stage 5 unless instructed to run the full migration end to end.

## Stage 5 — Backend, Database & Auth Integration

1. **Schema:** Add each PostgreSQL table in `src/db/schema/<table>.ts` (`pgTable`, `boolean`, `timestamp(..., { withTimezone: true })`, direct sibling FK imports, composite indexes for filters/sorts) and export from `src/db/schema/index.ts`. Leave Better Auth core tables (`user`, `session`, `account`, `verification`) intact.
2. **Migrations:** Run `npm run db:generate -- --name <change>`, inspect the generated SQL under `drizzle/`, then run `npm run db:migrate`. Never rewrite applied migrations or delete volumes.
3. **Validators:** Create `.strict()` Zod schemas and inferred types in `src/validators/<feature>.ts`. Reject unknown/owner fields (`userId`, `role`) and bound pagination (`limit` 1–100).
4. **Services:** Place all Drizzle queries and domain rules in `src/services/<feature>.service.server.ts`. Select explicit public columns, pass verified `userId` separately, filter ownership atomically in SQL, avoid N+1 queries, and suffix cross-account functions with `Any`. Keep HTTP/cookies/redirects out of services.
5. **Routes & server functions:** Convert backend endpoints (`app/api/**/route.ts`, Express/API handlers) into thin routes under `src/routes/api/**` using `withApiSession` / `withApiPermission` and `readJson` (`src/lib/api.server.ts`). Attach `requireSessionMiddleware` or `requirePermissionMiddleware` (`src/lib/session.ts`) directly to every protected `createServerFn`.
6. **Frontend wiring:** Connect client mutations and fetches through `apiFetch` / `ApiClientError` (`src/lib/http.ts`) with clear `401`, `403`, `404`, `413`, `422`, and `500` handling. Invalidate router data after auth or loader-backed mutations.

## Stage 6 — Multi-Layer Testing & Self-Improvement

1. Add unit/DB tests in `tests/*.test.mjs` (validators, RBAC, schema constraints) and E2E integration tests in `e2e/*.spec.ts` (migrated UI flows, `390px` layout, `401`/`403`/`422`/`404` ownership isolation, revoked cookies).
2. Run the full verification gate before claiming completion:
   - `npm run check && npm run format:check && npm run build`
   - `npm run test:smoke`
   - `npm run test:e2e`
   - `npm run test:setup` (if setup scripts, Compose, or `create:variant` changed)
3. Apply the Self-Improvement Loop in `AGENTS.md`: diagnose root causes of any migration quirk or conflict encountered and record durable lessons in the single authoritative doc/skill (or as a regression test) without bloating entrypoint files.
