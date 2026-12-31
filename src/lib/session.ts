import { createMiddleware, createServerFn } from "@tanstack/react-start";
import { getRequestHeaders } from "@tanstack/react-start/server";
import type { Permissions } from "@/lib/permissions";

// Server functions: the handler bodies run only on the server, so route files
// can import this module freely. Use them in beforeLoad/loader, then throw
// redirect() or notFound() there. Because every server function is also an
// HTTP endpoint, attach requireSessionMiddleware or requirePermissionMiddleware
// to every server function that reads or mutates protected data.
function requestHeaders() {
  return getRequestHeaders() as unknown as Headers;
}

// Dev-only frontend preview mode (`npm run dev:ui`). Never active in production.
function isUiPreviewMode() {
  return (
    process.env.NODE_ENV !== "production" && process.env.STARTER_UI_ONLY === "1"
  );
}

export const getSessionFn = createServerFn({ method: "GET" }).handler(
  async () => {
    if (isUiPreviewMode()) return null;
    const { getSession } = await import("@/lib/session.server");
    return getSession(requestHeaders());
  },
);

export type Session = NonNullable<Awaited<ReturnType<typeof getSessionFn>>>;

export const hasPermissionFn = createServerFn({ method: "GET" })
  .validator((permissions: Permissions) => permissions)
  .handler(async ({ data }) => {
    if (isUiPreviewMode()) return false;
    const { getSession, hasPermission } = await import("@/lib/session.server");
    const session = await getSession(requestHeaders());
    return session ? hasPermission(session.user.id, data) : false;
  });

export const requireSessionMiddleware = createMiddleware({
  type: "function",
}).server(async ({ next }) => {
  const { getSession } = await import("@/lib/session.server");
  const session = await getSession(requestHeaders());
  if (!session) {
    throw Response.json(
      { error: { code: "UNAUTHORIZED", message: "Sign in to continue." } },
      { status: 401, headers: { "Cache-Control": "private, no-store" } },
    );
  }
  return next({ context: { session } });
});

export function requirePermissionMiddleware(permissions: Permissions) {
  return createMiddleware({ type: "function" })
    .middleware([requireSessionMiddleware])
    .server(async ({ next, context }) => {
      const { hasPermission } = await import("@/lib/session.server");
      if (!(await hasPermission(context.session.user.id, permissions))) {
        throw Response.json(
          {
            error: {
              code: "FORBIDDEN",
              message: "Your account cannot perform this action.",
            },
          },
          { status: 403, headers: { "Cache-Control": "private, no-store" } },
        );
      }
      return next();
    });
}
