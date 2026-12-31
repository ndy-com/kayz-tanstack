import { createMiddleware, createServerFn } from "@tanstack/react-start";
import { getRequestHeaders } from "@tanstack/react-start/server";
import { getSession, hasPermission } from "@/lib/session.server";
import type { Permissions } from "@/lib/permissions";

// Server functions: the handler bodies run only on the server, so route files
// can import this module freely. Use them in beforeLoad/loader, then throw
// redirect() or notFound() there. Because every server function is also an
// HTTP endpoint, attach requireSessionMiddleware or requirePermissionMiddleware
// to every server function that reads or mutates protected data.
function requestHeaders() {
  return getRequestHeaders() as unknown as Headers;
}

export const getSessionFn = createServerFn({ method: "GET" }).handler(() =>
  getSession(requestHeaders()),
);

export type Session = NonNullable<Awaited<ReturnType<typeof getSessionFn>>>;

export const hasPermissionFn = createServerFn({ method: "GET" })
  .validator((permissions: Permissions) => permissions)
  .handler(async ({ data }) => {
    const session = await getSession(requestHeaders());
    return session ? hasPermission(session.user.id, data) : false;
  });

export const requireSessionMiddleware = createMiddleware({
  type: "function",
}).server(async ({ next }) => {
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
