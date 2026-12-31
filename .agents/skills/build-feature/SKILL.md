---
name: build-feature
description: Build or change a feature in this TanStack Start + PostgreSQL template following a Frontend-First, Backend, Integration, Security, Optimization, and Multi-Layer Testing workflow.
---

Read `AGENTS.md`, `docs/engineering-standards.md`, `docs/architecture.md`, `docs/backend.md`, and `docs/testing.md`. On a fresh project, follow `.agents/skills/starter-setup/SKILL.md` first, then continue the feature without requiring a separate setup prompt. Clarify product ambiguity only when it materially changes the outcome.

Consult Context7 as described in `AGENTS.md` before relying on library APIs. Reuse the installed stack (TanStack Start, React 19, Drizzle, PostgreSQL, Better Auth, Zod, Tailwind v4, shadcn/ui, Lucide, Motion) instead of adding duplicate frameworks or libraries.

## Step 1 — Frontend First (UI, Routing & States)

1. Place public pages under `src/routes/`, auth pages under `src/routes/_auth/`, and signed-in pages under `src/routes/_protected/` (protected by `_protected.tsx`'s `beforeLoad` guard).
2. **Follow Hybrid CSS + UI Library rules:**
   - When migrating existing frontend code, preserve existing CSS (structure, colors, layout, animations, responsive rules) inside `src/styles/legacy/` (loaded in `@layer legacy` via `src/styles/legacy/index.css`) or CSS Modules (`*.module.css`). Never force-rewrite existing CSS into Tailwind/shadcn or alter existing visuals without explicit reason.
   - Audit for selector, specificity, reset, `z-index`, and `:root` CSS variable collisions before combining migrated CSS with UI Library components; avoid duplicate styling.
   - For **new** pages, components, and UI/UX features, prioritize Tailwind CSS v4 tokens (`src/styles/globals.css`), `cn()`, and shadcn/ui primitives in `src/components/ui/` (`npx shadcn@4.21.0 add <component>`) aligned to the existing design system.
3. Any component may use React hooks; there is no Server/Client Component split. Keep `*.server.ts` imports completely out of browser/component code.
4. Implement real loading, empty, error, and success states with semantic HTML, explicit labels, visible focus rings, `MotionConfig reducedMotion="user"`, and clean layout at both `390px` mobile and desktop widths.

## Step 2 — Database & Backend Contract

1. **Schema:** Add each table in `src/db/schema/<table>.ts` using `pgTable`, `boolean`, `timestamp(..., { withTimezone: true })`, direct sibling imports for foreign keys, and indexes matching your query filters/sorts. Export from `src/db/schema/index.ts`. Keep Better Auth core tables (`user`, `session`, `account`, `verification`) intact.
2. **Migration:** Run `npm run db:generate -- --name <change>`, inspect the generated SQL under `drizzle/`, then run `npm run db:migrate`. Never edit applied migrations or reset volumes.
3. **Validator:** Define `.strict()` Zod schemas and inferred input types in `src/validators/<feature>.ts`. Validate IDs, bodies, and bounded pagination; reject unknown or owner fields (`userId`, `role`). Require at least one editable field on `PATCH`.
4. **Service:** Put all Drizzle queries and domain rules in `src/services/<feature>.service.server.ts`. Select only explicit public columns. Pass the verified session `userId` separately and scope every owned read/update/delete in SQL. Name cross-account operations with an `Any` suffix (`listAny*`, `deleteAny*`). Never touch HTTP requests, responses, cookies, or redirects in services.
5. **Routes:** Add thin handlers under `src/routes/api/<feature>/**` using `withApiSession` (or `withApiPermission` for cross-account operations) and `readJson` from `src/lib/api.server.ts`. Return JSON `401` for anonymous callers, `403` for missing permissions or invalid origins, and identical `404` responses for absent or unowned rows.

## Step 3 — Frontend–Backend Integration

1. Use API routes (`/api/<feature>/*`) for browser mutations (`POST`, `PATCH`, `DELETE`) rather than introducing a parallel server-function mutation flow.
2. If a route `loader` uses `createServerFn` for initial SSR reads, guard the route in `beforeLoad` **and** attach `requireSessionMiddleware` or `requirePermissionMiddleware` from `src/lib/session.ts` directly to the `createServerFn` itself (every server function is a callable HTTP endpoint).
3. Handle API error statuses (`401`, `403`, `404`, `413`, `422`, `500`) gracefully in the UI and avoid leaking raw server/DB errors.

## Step 4 — Security, Optimization & Verification

1. Verify every security & code optimization rule in `docs/engineering-standards.md` (no N+1 queries, explicit projections, proper indexes, strict Zod validation, `*.server.ts` boundary, security headers & `private, no-store` preserved).
2. Add tests covering real behavior:
   - Unit / DB tests in `tests/*.test.mjs` for validators, RBAC, and schema constraints.
   - E2E integration tests in `e2e/*.spec.ts` covering UI flow, responsive layout, anonymous `401`, unauthorized `403`, invalid `422`, cross-account isolation, and revoked sessions against disposable PostgreSQL.
3. Run verification before claiming completion:
   - `npm run check && npm run format:check && npm run build`
   - `npm run test:smoke`
   - `npm run test:e2e`
4. Update relevant docs and report exact checks run. Do not describe simulated or untested flows as working functionality.
