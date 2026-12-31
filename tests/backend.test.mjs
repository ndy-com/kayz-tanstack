import test from "node:test";
import assert from "node:assert/strict";
import { databaseError, databaseUrl } from "../scripts/postgres.mjs";
import { ApiClientError, apiFetch } from "../src/lib/http.ts";
import { ADMIN_ROLES, DEFAULT_ROLE, roles } from "../src/lib/permissions.ts";

test("RBAC default user role has no admin privileges and admin role can manage users", () => {
  assert.equal(DEFAULT_ROLE, "user");
  assert.deepEqual(ADMIN_ROLES, ["admin"]);
  assert.equal(roles.user.authorize({ user: ["list"] }).success, false);
  assert.equal(roles.user.authorize({ session: ["revoke"] }).success, false);
  assert.equal(roles.admin.authorize({ user: ["list"] }).success, true);
  assert.equal(roles.admin.authorize({ session: ["revoke"] }).success, true);
});

test("database error mapper hides raw connection strings and explains known codes", () => {
  assert.match(
    databaseError({ code: "ECONNREFUSED" }),
    /PostgreSQL is not reachable/,
  );
  assert.match(databaseError({ code: "28P01" }), /rejected the credentials/);
  assert.match(
    databaseError({ cause: { code: "3D000" } }),
    /database does not exist/,
  );
  assert.doesNotMatch(
    databaseError({
      code: "99999",
      message: "postgresql://secret:pass@db.internal/app",
    }),
    /secret:pass/,
  );
  assert.throws(() => databaseUrl("mysql://user:pass@localhost/db"));
});

test("apiFetch serializes JSON, handles 204, and maps structured API errors", async () => {
  const originalFetch = globalThis.fetch;
  try {
    globalThis.fetch = async (_input, init) => {
      assert.equal(init?.credentials, "same-origin");
      assert.equal(
        new Headers(init?.headers).get("content-type"),
        "application/json",
      );
      assert.equal(init?.body, JSON.stringify({ title: "Hello" }));
      return Response.json(
        { data: { id: "1", title: "Hello" } },
        { status: 201 },
      );
    };
    const created = await apiFetch("/api/items", {
      method: "POST",
      json: { title: "Hello" },
    });
    assert.deepEqual(created, { data: { id: "1", title: "Hello" } });

    globalThis.fetch = async () => new Response(null, { status: 204 });
    assert.equal(
      await apiFetch("/api/items/1", { method: "DELETE" }),
      undefined,
    );

    globalThis.fetch = async () =>
      Response.json(
        {
          error: {
            code: "VALIDATION_ERROR",
            message: "Check the supplied fields.",
            details: [{ field: "title", message: "Required" }],
          },
        },
        { status: 422, headers: { "X-Request-Id": "req-123" } },
      );
    await assert.rejects(
      () => apiFetch("/api/items", { method: "POST", json: {} }),
      (error) => {
        assert.ok(error instanceof ApiClientError);
        assert.equal(error.status, 422);
        assert.equal(error.code, "VALIDATION_ERROR");
        assert.equal(error.requestId, "req-123");
        assert.deepEqual(error.details, [
          { field: "title", message: "Required" },
        ]);
        return true;
      },
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});
