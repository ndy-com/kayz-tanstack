# Frontend-First Migration Guide

Use this guide to migrate an existing React SPA (Vite / CRA) or Next.js frontend into this template cleanly — **Frontend First**, then **Backend & Database Integration**.

---

## 1. Quick Migration Checklist (Frontend First)

1. **Rename project identity (optional):**
   ```sh
   ./setup.sh --name my-app --title "My App" --description "Short app summary" --dry-run
   ```
2. **Preview UI immediately without Docker/PostgreSQL:**
   ```sh
   npm run dev:ui
   ```
   `dev:ui` runs Vite with `STARTER_UI_ONLY=1` (development-only; ignored in production builds), so public routes and UI components render with HMR before a database is running.
3. **Migrate existing CSS with the Hybrid CSS + UI Library model:**
   - **Preserve existing CSS as-is:** Copy your existing stylesheets into `src/styles/legacy/` and import them in original order inside `src/styles/legacy/index.css`. Do **not** rewrite migrated CSS into Tailwind utility classes or rebuild existing screens with shadcn/ui just because those libraries are installed.
   - **How conflict-free coexistence works:** `src/styles/globals.css` declares the explicit CSS Cascade Layer order:
     ```css
     @layer theme, base, legacy, components, utilities;
     ```
     - `@layer base` holds Tailwind Preflight and default template tokens (`:root` / `.dark`).
     - `@layer legacy` loads `src/styles/legacy/index.css` — so migrated CSS (colors, typography, layout, keyframe animations, responsive media queries, and `:root` brand tokens) overrides Tailwind Preflight cleanly without modification.
     - `@layer utilities` holds Tailwind v4 utilities and shadcn/ui components — protecting UI Library components from legacy element resets (`*`, `button`, `input`) while allowing selective utility composition.
   - **Scoped component styles:** Vite supports CSS Modules (`*.module.css`) natively for isolated migrated components.
   - **Pre-migration CSS compatibility audit:** Before importing legacy stylesheets, audit for:
     1. Colliding `:root` custom property names (`--background`, `--foreground`, `--primary`, `--card`, `--muted`, `--border`, `--radius`, `--destructive`) — either intentionally align them to your existing brand palette or scope legacy-only tokens under a wrapper class (e.g. `.legacy-theme`).
     2. Duplicate font imports (`@font-face`), conflicting dark mode selectors (`.dark` vs `prefers-color-scheme`), and overlapping `z-index` stacks (shadcn `Dialog` uses `z-50`).
     3. Duplicate styling — never maintain both a migrated CSS rule and a duplicate Tailwind utility set for the same component.
   - **New UI/UX going forward:** Keep existing migrated screens visually untouched unless explicitly requested. For **new** pages, modals, forms, and components, prioritize Tailwind v4 + shadcn/ui (`src/components/ui/`, `npx shadcn@4.21.0 add <component>`) aligned to the existing project's design tokens.
   - Drop static files (images, favicons, fonts) into `public/`.
4. **Move components & hooks:**
   - Place feature components in `src/components/<feature>/` and custom hooks in `src/hooks/`.
   - Remove `"use client"` directives — TanStack Start has no React Server Component split; every component may use hooks directly.
   - Use `@/*` (`src/*`) imports everywhere (resolved natively by Vite 8 and TypeScript 6).
5. **Map routes under `src/routes/`:**
   - **Public landing page:** replace `src/routes/index.tsx` (currently redirects `/` → `/app` or `/sign-in`).
   - **Other public pages:** add files directly under `src/routes/` (e.g. `src/routes/pricing.tsx`, `src/routes/about.tsx`).
   - **Auth pages:** customize `src/routes/_auth/sign-in.tsx`, `sign-up.tsx`, and `src/components/auth-form.tsx`.
   - **Signed-in app pages:** place under `src/routes/_protected/` (e.g. `src/routes/_protected/app.tsx`, `src/routes/_protected/settings.tsx`) so `_protected.tsx`'s session guard applies automatically.

---

## 2. Framework Mapping Reference

| From React Router / Next.js                                                 | In This Template (TanStack Start)                                                             |
| --------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `react-router-dom` `<Link to="..." />` or `next/link` `<Link href="..." />` | `import { Link } from "@tanstack/react-router"` (`<Link to="..." />`)                         |
| `useNavigate()` / `useRouter().push()`                                      | `import { useNavigate } from "@tanstack/react-router"`                                        |
| `useParams()` / `params` prop                                               | `Route.useParams()` inside file routes (`$id.tsx` for dynamic segments)                       |
| Next.js `metadata` export                                                   | `head: () => ({ meta: [{ title: "..." }] })` in `createFileRoute`                             |
| Next.js `app/api/**/route.ts`                                               | `src/routes/api/**` (`createFileRoute(path)({ server: { handlers: { GET, POST } } })`)        |
| Next.js `"use client"` / `"use server"`                                     | Not needed for UI; keep server-only code in `*.server.ts` and bridge via `createServerFn`     |
| `NEXT_PUBLIC_*` browser env vars                                            | `VITE_*` accessed via `import.meta.env.VITE_*` (keep secrets in `src/lib/env.server.ts`)      |
| `clsx` + `tailwind-merge`                                                   | `import { cn } from "@/lib/utils"` (or `"cn"`)                                                |
| `next-themes`                                                               | Built-in zero-FOUC `<ThemeToggle />` (`src/components/theme-toggle.tsx`) + `.dark` CSS tokens |

---

## 3. Phase 2 — Wiring Backend & Database

Once your frontend screens, responsive layout (`390px` + desktop), accessibility, and loading/empty/error states are reviewed:

1. Start full local development (PostgreSQL 17 + migrations):
   ```sh
   ./setup.sh --quick
   npm run dev
   ```
2. Follow [docs/backend.md](backend.md) and [docs/engineering-standards.md](engineering-standards.md):
   - Table schema in `src/db/schema/<table>.ts` (exported in `index.ts`) → `npm run db:generate` → `npm run db:migrate`.
   - Strict Zod schemas in `src/validators/<feature>.ts`.
   - Drizzle queries & ownership checks in `src/services/<feature>.service.server.ts`.
   - Thin API routes in `src/routes/api/<feature>/**` guarded with `withApiSession` / `withApiPermission`.
3. Call backend endpoints from frontend components using the built-in typed client (`src/lib/http.ts`):
   ```ts
   import { ApiClientError, apiFetch } from "@/lib/http";

   try {
     const { data } = await apiFetch<{ data: Item }>("/api/items", {
       method: "POST",
       json: { title },
     });
   } catch (error) {
     if (error instanceof ApiClientError && error.status === 422) {
       // Render error.details field messages
     }
   }
   ```
4. Add unit + E2E tests per [docs/testing.md](testing.md), then run:
   ```sh
   npm run check && npm run format:check && npm run build && npm run test:smoke && npm run test:e2e
   ```
