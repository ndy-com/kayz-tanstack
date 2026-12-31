# Backend standard

Build application backend features using the layered structure below. The template keeps `src/services/` and `src/validators/` clean and ready for your domain modules, while providing all shared auth, RBAC, HTTP, and PostgreSQL primitives out of the box.

```text
HTTP request
  → src/routes/api/<resource>/index.ts or $id.ts
  → withApiSession / withApiPermission: Better Auth session, role, and origin check
  → src/validators/<resource>.ts: strict Zod validation for JSON, params, and query strings
  → src/services/<resource>.service.server.ts: domain operations and Drizzle queries
  → src/db/schema/<resource>.ts: PostgreSQL table + indexes
```

## Responsibilities

- **Routes (`src/routes/api/**`)** own HTTP: authenticate, parse/validate, call a service, and choose response status. Application routes never query Drizzle or PostgreSQL directly.
- **Services (`src/services/*.service.server.ts`)** own application rules and database queries. They receive the verified session's `userId` as a separate argument. Every user-owned read, update, and delete filters by it in SQL in a single scoped statement to avoid race conditions. Services never accept a `Request`, return a `Response`, redirect, or read cookies.
- **Validators (`src/validators/*.ts`)** define allowed input and inferred TypeScript types. `.strict()` schemas reject unknown fields, including submitted owner IDs or roles. `PATCH` requires at least one editable field. Database IDs and pagination parameters are validated before queries.
- **Schemas (`src/db/schema/*.ts`)** define tables, composite indexes, defaults, and relationships. Each table has its own file; `src/db/schema/index.ts` exports them all for Drizzle Kit, the pool, and Better Auth. Import foreign-key dependencies directly from sibling files to avoid circular barrel imports.
- **Shared HTTP helpers (`src/lib/api.server.ts`)** provide session/permission checks, `1 MiB` bounded JSON parsing (`readJson`), structured safe error logging, `X-Request-Id`, and `Cache-Control: private, no-store`. Better Auth's `/api/auth/*` handler stays delegated to Better Auth and its Drizzle adapter.

Authenticate every entrypoint before calling a service. `withApiSession` performs an authoritative Better Auth lookup (`disableCookieCache: true`) and returns JSON `401` for an absent, expired, or revoked session. A protected layout is not API authorization. If a page needs a service for its initial SSR render, guard the route in `beforeLoad` **and** attach `requireSessionMiddleware` or `requirePermissionMiddleware` from `src/lib/session.ts` directly to the `createServerFn` (because every server function is also a callable HTTP endpoint). Use API routes for ordinary browser mutations.

## HTTP & error contract

- **Single-item responses:** `{ "data": { ... } }` with explicit public columns (ISO string timestamps, no internal auth fields).
- **Paginated list responses:** `{ "data": [...], "meta": { "limit", "offset", "hasMore" } }` (query `limit + 1` rows; cap `limit` to `1–100`).
- **Errors:** `{ "error": { "code": "...", "message": "..." } }`, with field `details` for validation errors.
- **Standard status codes:** `400` malformed JSON, `401` missing/invalid session, `403` rejected origin or missing permission, `404` missing or unowned record (identical body), `413` payload exceeding `1 MiB`, `415` non-JSON content type, `422` Zod validation error, `500` unexpected failure (no DB exceptions or private values returned).
- **Built-in endpoints:**
  - `/api/auth/*` — Better Auth signup, signin, signout, session, and admin user/session endpoints.
  - `GET /api/health` — public readiness probe against PostgreSQL (`200 { "status": "ok" }` / `503 { "status": "unavailable" }`, `Cache-Control: no-store`).

## Reference blueprint for a new feature

```ts
// 1. src/validators/items.ts
import { z } from "zod";

export const createItemSchema = z
  .object({ title: z.string().trim().min(1).max(160) })
  .strict();
export const itemIdSchema = z.string().uuid();
export type CreateItemInput = z.infer<typeof createItemSchema>;

// 2. src/services/items.service.server.ts
import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db/index.server";
import { items } from "@/db/schema";
import type { CreateItemInput } from "@/validators/items";

const fields = {
  id: items.id,
  title: items.title,
  createdAt: items.createdAt,
};

export async function createItem(userId: string, input: CreateItemInput) {
  const [item] = await db
    .insert(items)
    .values({ userId, title: input.title })
    .returning(fields);
  return item;
}

export async function deleteItem(userId: string, id: string) {
  const [deleted] = await db
    .delete(items)
    .where(and(eq(items.id, id), eq(items.userId, userId)))
    .returning({ id: items.id });
  return Boolean(deleted);
}

// 3. src/routes/api/items/index.ts
import { createFileRoute } from "@tanstack/react-router";
import { readJson, withApiSession } from "@/lib/api.server";
import { createItem } from "@/services/items.service.server";
import { createItemSchema } from "@/validators/items";

export const Route = createFileRoute("/api/items/")({
  server: {
    handlers: {
      POST: ({ request }) =>
        withApiSession(request, async (session) => {
          const input = createItemSchema.parse(await readJson(request));
          const item = await createItem(session.user.id, input);
          return Response.json(
            { data: item },
            { status: 201, headers: { Location: `/api/items/${item.id}` } },
          );
        }),
    },
  },
});
```

## Role-based access

Ownership answers "is this row mine?". Roles answer "may this account reach past its own rows?". The template includes the Better Auth `admin` plugin configured in:

```text
src/lib/permissions.ts     statement (resources → actions) and roles built from it
src/lib/auth.server.ts     admin({ ac, roles, defaultRole, adminRoles })
src/lib/auth-client.ts     adminClient({ ac, roles }) for UI-only checks
src/lib/session.ts         hasPermissionFn, requireSessionMiddleware, requirePermissionMiddleware
src/lib/api.server.ts      withApiPermission for API routes
```

Extend `statement` and `roles` in `src/lib/permissions.ts` when adding a resource that needs cross-account actions:

```ts
export const statement = {
  ...defaultStatements,
  items: ["read-any", "delete-any"],
} as const;
```

Roles live in `user.role` as a string (a comma-separated list such as `admin,support` grants the union). Signup can never set a role; every new account receives `DEFAULT_ROLE` (`user`).

Manage roles from the CLI:

```sh
npm run role:set -- someone@example.com admin
npm run role:set -- someone@example.com "" # clears role back to default
```

Guard every server boundary when reaching past the caller's own rows:

```ts
// API route: 401 without session, 403 without permission.
export const Route = createFileRoute("/api/admin/items/")({
  server: {
    handlers: {
      GET: ({ request }) =>
        withApiPermission(request, { items: ["read-any"] }, async () =>
          Response.json(await listAnyItems({ limit: 20, offset: 0 })),
        ),
    },
  },
});

// Protected route + guarded server function:
const listAnyItemsFn = createServerFn({ method: "GET" })
  .middleware([requirePermissionMiddleware({ items: ["read-any"] })])
  .handler(() => listAnyItems({ limit: 50, offset: 0 }));

export const Route = createFileRoute("/_protected/admin")({
  beforeLoad: async () => {
    if (!(await hasPermissionFn({ data: { items: ["read-any"] } })))
      throw notFound();
  },
  loader: () => listAnyItemsFn(),
});
```

Name cross-account service functions with an `Any` suffix (`listAny*`, `deleteAny*`) so their lack of an ownership filter is unmistakable. Role checks read the stored role on every request, so revoking a role takes effect immediately.

## Extend it

1. Create a table file under `src/db/schema/` and export it from `index.ts`. Keep Better Auth core tables unchanged.
2. Define `.strict()` Zod schemas under `src/validators/`.
3. Add a server-only `*.service.server.ts` under `src/services/` with explicit projections and SQL ownership filters.
4. Add thin server routes under `src/routes/api/` using `withApiSession` or `withApiPermission`.
5. Run `npm run db:generate`, inspect the SQL, and apply with `npm run db:migrate`. Commit SQL and `drizzle/meta` together.
6. Add unit and E2E tests per [docs/testing.md](testing.md), then run `npm run check && npm run format:check && npm run build && npm run test:smoke && npm run test:e2e`.
