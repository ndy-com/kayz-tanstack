import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { Pool } from "pg";
import { root } from "../scripts/lib.mjs";

test("PostgreSQL migrations preserve rows on rerun and enforce auth constraints", async () => {
  const url = process.env.STARTER_TEST_DATABASE_URL;
  assert.ok(
    url && process.env.STARTER_TEST_RUN?.startsWith("starter-pg-test-"),
    "Run npm test to create an isolated database.",
  );
  const db = new Pool({
    connectionString: url,
    max: 1,
    connectionTimeoutMillis: 5000,
  });
  try {
    const tables = (
      await db.query(
        "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY table_name",
      )
    ).rows.map((row) => row.table_name);
    assert.deepEqual(tables, ["account", "session", "user", "verification"]);

    await db.query('INSERT INTO "user" (id, name, email) VALUES ($1, $2, $3)', [
      "one",
      "One",
      "one@example.com",
    ]);
    await db.query(
      "INSERT INTO session (id, token, expires_at, user_id) VALUES ($1, $2, $3, $4)",
      ["session-one", "token-one", new Date(Date.now() + 60000), "one"],
    );
    await db.query(
      "INSERT INTO account (id, account_id, provider_id, user_id) VALUES ($1, $2, $3, $4)",
      ["account-one", "one", "credential", "one"],
    );
    const result = spawnSync(process.execPath, ["scripts/migrate.mjs"], {
      cwd: root,
      env: { ...process.env, DATABASE_URL: url, MIGRATION_DATABASE_URL: url },
      encoding: "utf8",
    });
    assert.equal(result.status, 0, result.stderr);
    assert.equal(
      (await db.query('SELECT count(*)::int AS count FROM "user"')).rows[0]
        .count,
      1,
    );
    const row = (
      await db.query(
        'SELECT email_verified, created_at FROM "user" WHERE id = $1',
        ["one"],
      )
    ).rows[0];
    assert.equal(row.email_verified, false);
    assert.ok(row.created_at instanceof Date);
    await assert.rejects(
      db.query('INSERT INTO "user" (id, name, email) VALUES ($1, $2, $3)', [
        "two",
        "Two",
        "one@example.com",
      ]),
      { code: "23505" },
    );
    await assert.rejects(
      db.query(
        "INSERT INTO session (id, token, expires_at, user_id) VALUES ($1, $2, $3, $4)",
        ["invalid", "invalid-token", new Date(), "missing"],
      ),
      { code: "23503" },
    );
    await assert.rejects(
      db.query(
        "INSERT INTO account (id, account_id, provider_id, user_id) VALUES ($1, $2, $3, $4)",
        ["invalid", "missing", "credential", "missing"],
      ),
      { code: "23503" },
    );
    await db.query('DELETE FROM "user" WHERE id = $1', ["one"]);
    assert.equal(
      (await db.query("SELECT count(*)::int AS count FROM session")).rows[0]
        .count,
      0,
    );
    assert.equal(
      (await db.query("SELECT count(*)::int AS count FROM account")).rows[0]
        .count,
      0,
    );
  } finally {
    await db.end();
  }
});

test("role:set script grants a role and clears it with an empty string", async () => {
  const url = process.env.STARTER_TEST_DATABASE_URL;
  assert.ok(
    url && process.env.STARTER_TEST_RUN?.startsWith("starter-pg-test-"),
    "Run npm test to create an isolated database.",
  );
  const db = new Pool({
    connectionString: url,
    max: 1,
    connectionTimeoutMillis: 5000,
  });
  try {
    await db.query('INSERT INTO "user" (id, name, email) VALUES ($1, $2, $3)', [
      "role-user",
      "Role User",
      "role-user@example.com",
    ]);
    const grant = spawnSync(
      process.execPath,
      ["scripts/set-role.mjs", "role-user@example.com", "admin"],
      {
        cwd: root,
        env: { ...process.env, DATABASE_URL: url },
        encoding: "utf8",
      },
    );
    assert.equal(grant.status, 0, grant.stderr);
    assert.equal(
      (await db.query('SELECT role FROM "user" WHERE id = $1', ["role-user"]))
        .rows[0].role,
      "admin",
    );
    const clear = spawnSync(
      process.execPath,
      ["scripts/set-role.mjs", "role-user@example.com", ""],
      {
        cwd: root,
        env: { ...process.env, DATABASE_URL: url },
        encoding: "utf8",
      },
    );
    assert.equal(clear.status, 0, clear.stderr);
    assert.equal(
      (await db.query('SELECT role FROM "user" WHERE id = $1', ["role-user"]))
        .rows[0].role,
      null,
    );
    await db.query('DELETE FROM "user" WHERE id = $1', ["role-user"]);
  } finally {
    await db.end();
  }
});
