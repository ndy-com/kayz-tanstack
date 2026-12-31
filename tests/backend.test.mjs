import test from "node:test";
import assert from "node:assert/strict";
import { databaseError, databaseUrl } from "../scripts/postgres.mjs";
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
