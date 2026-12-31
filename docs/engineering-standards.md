# Engineering Standards & Code Optimization Guide

Authoritative coding rules, security requirements, and optimization standards for building features on this template. Follow these rules in order: **Frontend First → Backend & Database → Integration → Verification**.

---

## 1. Phased Feature Delivery Workflow

### Phase A — Frontend First (UI, Routing & Interaction)

Build and validate the complete user experience before wiring backend persistence:

1. **Routes:** Place public pages directly under `src/routes/`, auth pages under `src/routes/_auth/`, and signed-in pages under `src/routes/_protected/`.
2. **Components:** Keep shared UI primitives in `src/components/ui/` (via `npx shadcn@4.21.0 add <component>`) and feature components in `src/components/<feature>/`.
3. **Hybrid CSS + UI Library styling rules:**
   - **Preserve migrated CSS:** When migrating an existing project, keep its CSS intact inside `src/styles/legacy/` (imported via `src/styles/legacy/index.css` in `@layer legacy`) or as CSS Modules (`*.module.css`). Never rewrite working migrated CSS into Tailwind or rebuild migrated screens with shadcn/ui solely because those libraries are installed.
   - **Respect cascade layers & prevent conflicts:** `src/styles/globals.css` enforces `@layer theme, base, legacy, components, utilities;`. Audit CSS variables (`:root`/`.dark`), global resets, `@font-face`, and `z-index` before importing legacy CSS to avoid selector, specificity, or token collisions and duplicate styling.
   - **Design consistency:** Do not alter existing migrated visuals without a clear technical or design requirement.
   - **New UI/UX standard:** For newly built screens, components, and interactions, prioritize Tailwind CSS v4 tokens, `cn()`, and shadcn/ui primitives (`src/components/ui/`) aligned with the project's existing design system. Never introduce a second UI library or Tailwind v3 config.
4. **Complete UI states:** Implement loading, empty, error, and success states from the start.
5. **Accessibility & responsiveness:** Use semantic HTML (`<main>`, `<section>`, `<button>`, `<label>`), explicit form labels, visible focus rings, `MotionConfig reducedMotion="user"` (via `motion/react`), and verify no horizontal overflow at `390px` (mobile) and desktop widths.
6. **No Server/Client split:** Every TanStack Start route renders on the server first and hydrates on the client; standard React hooks work directly in route and UI components. Never import `*.server.ts` files into client/component code.

### Phase B — Backend & Database

Implement persistent storage and HTTP boundaries cleanly without leaking domain logic into routes:

1. **Schema (`src/db/schema/<table>.ts`):** One table per file using `pgTable`, `boolean`, `timestamp(..., { withTimezone: true })`, foreign keys via direct sibling imports (no circular barrel imports), and composite indexes matching your `WHERE` + `ORDER BY` clauses. Re-export from `src/db/schema/index.ts`.
2. **Migrations (`drizzle/`):** Run `npm run db:generate -- --name <change>`, inspect the generated SQL, then run `npm run db:migrate`. Never edit applied migrations or reset volumes to fix errors.
3. **Validators (`src/validators/<feature>.ts`):** Strict Zod schemas (`.strict()`) for request bodies, route IDs, and query pagination. Reject unknown fields (preventing mass assignment of `userId` or `role`). Export inferred TypeScript types.
4. **Services (`src/services/<feature>.service.server.ts`):** Server-only domain logic and all Drizzle queries. Pass the verified `userId` as a separate parameter and scope every user-owned `SELECT`/`UPDATE`/`DELETE` in SQL. Name cross-account functions with an `Any` suffix (`listAny*`, `deleteAny*`). Services never touch `Request`, `Response`, cookies, or redirects.
5. **API Routes (`src/routes/api/<feature>/**`):** Thin HTTP handlers using `withApiSession` or `withApiPermission` and `readJson` from `src/lib/api.server.ts`. Return structured JSON errors and identical `404` responses for missing or unowned records.

### Phase C — Frontend–Backend Integration

1. Connect browser mutations (`POST`/`PATCH`/`DELETE`) to `/api/<feature>/*` routes (same-origin fetches automatically send cookies and `Origin`).
2. For initial SSR data loads on protected routes, guard the route in `beforeLoad` **and** attach `requireSessionMiddleware` or `requirePermissionMiddleware` from `src/lib/session.ts` directly to the `createServerFn`.
3. Handle `401`, `403`, `404`, `413`, `422`, and `500` responses clearly in UI without exposing raw server details. Invalidate router data (`router.invalidate()`) after auth or loader-backed mutations.

---

## 2. Professional Security Standards

Every feature must satisfy these non-negotiable gates:

- **Authenticate every boundary:** Layout guards (`_protected.tsx`) protect UI navigation only. Every API route must use `withApiSession`/`withApiPermission`, and every protected `createServerFn` must attach `requireSessionMiddleware`/`requirePermissionMiddleware`.
- **Separate authorization from authentication:** Declare resources/actions in `src/lib/permissions.ts` and enforce roles server-side (`withApiPermission` / `requirePermissionMiddleware` / `hasPermissionFn`). Hiding UI is never a security check.
- **SQL-level ownership enforcement:** Filter every owned read/update/delete by `eq(table.userId, userId)` in one atomic query to prevent IDOR and race conditions.
- **CSRF & Origin protection:** Keep `Origin` and `Sec-Fetch-Site` enforcement on all cookie-authenticated mutations (`POST`, `PUT`, `PATCH`, `DELETE`).
- **Input & payload limits:** Parse JSON via `readJson(request)` (enforces `Content-Type: application/json` and `1 MiB` body cap → `413 PAYLOAD_TOO_LARGE`) and validate with `.strict()` Zod schemas.
- **HTTP security headers:** Preserve Nitro `routeRules` security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`) and `Cache-Control: private, no-store` on private APIs and protected SSR pages.
- **Secrets & safe error handling:** Keep all secrets, DB pools, and auth instances behind `*.server.ts`. Never return database exceptions, stack traces, or connection strings to clients or logs. Never commit `.env.local` or production secrets.

---

## 3. Code Quality & Performance Optimization Rules

- **Strict TypeScript hygiene:** Honor `strict: true` and `verbatimModuleSyntax: true`. Avoid `any`; infer types from Zod schemas and Drizzle tables (`$inferSelect`, `$inferInsert`).
- **Explicit SQL column projections:** Select only the columns the client needs — never `select()` entire tables containing sensitive or unused fields.
- **Prevent N+1 queries & unindexed sorts:** Use SQL joins or batched `inArray` queries instead of queries inside loops. Add PostgreSQL indexes covering every frequent filter and sort order (`created_at DESC, id DESC`).
- **Bounded pagination:** Always cap `limit` (e.g., `1–100`) and prefer keyset/cursor pagination for large datasets; fetch `limit + 1` to compute `hasMore` without a separate `COUNT(*)` query.
- **Connection pool discipline:** Reuse the shared `node-postgres` pool in `src/db/index.server.ts` (`DATABASE_POOL_MAX`, `connectionTimeoutMillis`, `idleTimeoutMillis`, `statement_timeout`). Never instantiate ad-hoc pools inside request handlers.
- **Bundle & client performance:** Import specific icons from `lucide-react` and keep heavy server libraries strictly inside `*.server.ts`. Avoid unnecessary client state, duplicate libraries, or redundant `useEffect` data-fetching chains when route loaders or event handlers suffice.
- **Single responsibility & readability:** Keep route handlers thin, services focused on domain logic, and components small and composable.

---

## 4. Verification & Definition of Done

Before considering any feature complete, run the matching checks from [docs/testing.md](testing.md):

1. `npm run lint && npm run typecheck && npm run format:check`
2. `npm test` (unit, RBAC, setup, and PostgreSQL migration tests)
3. `npm run build`
4. `npm run test:smoke` (production build & healthcheck smoke test)
5. `npm run test:e2e` (browser, auth, security, and feature integration tests)
6. `npm run test:setup` (whenever setup scripts, Compose files, or `create:variant` change)
