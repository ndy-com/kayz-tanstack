import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { root } from "./lib.mjs";

// Fast, read-only smoke test suite for both local builds and live deployments.
// - Against a live staging/production URL:
//     SMOKE_BASE_URL=https://your-app.example npm run test:smoke
// - Against the local production build (.output) with an isolated Postgres DB:
//     npm run test:smoke
const rawUrl = process.env.SMOKE_BASE_URL?.trim();
if (!rawUrl) {
  const result = spawnSync(
    process.execPath,
    [resolve(root, "scripts/test.mjs"), "smoke"],
    {
      cwd: root,
      env: process.env,
      stdio: "inherit",
    },
  );
  process.exit(result.status ?? 1);
}

const baseUrl = rawUrl.replace(/\/+$/, "");

async function check(label, fn) {
  await fn();
  console.log(`✓ ${label}`);
}

function assertSecurityHeaders(headers) {
  assert.equal(headers.get("x-content-type-options"), "nosniff");
  assert.equal(headers.get("x-frame-options"), "DENY");
  assert.equal(
    headers.get("referrer-policy"),
    "strict-origin-when-cross-origin",
  );
  assert.ok(headers.get("permissions-policy"));
}

try {
  console.log(`Running smoke tests against ${baseUrl}...`);

  await check("Liveness asset (/icon.svg)", async () => {
    const res = await fetch(`${baseUrl}/icon.svg`);
    assert.equal(res.status, 200);
    assert.match(res.headers.get("content-type") ?? "", /image\/svg\+xml/i);
  });

  await check(
    "Database readiness (/api/health) and security headers",
    async () => {
      const res = await fetch(`${baseUrl}/api/health`);
      assert.equal(res.status, 200);
      assert.deepEqual(await res.json(), { status: "ok" });
      assert.match(res.headers.get("cache-control") ?? "", /no-store/i);
      assertSecurityHeaders(res.headers);
    },
  );

  await check("SSR auth pages (/sign-in and /sign-up)", async () => {
    const signIn = await fetch(`${baseUrl}/sign-in`);
    assert.equal(signIn.status, 200);
    assertSecurityHeaders(signIn.headers);
    assert.match(await signIn.text(), /Welcome back/);

    const signUp = await fetch(`${baseUrl}/sign-up`);
    assert.equal(signUp.status, 200);
    assert.match(await signUp.text(), /Create your account/);
  });

  await check("Not-found page renders 404", async () => {
    const res = await fetch(`${baseUrl}/__smoke-not-found__`);
    assert.equal(res.status, 404);
  });

  await check(
    "Anonymous root (/) and protected (/app) redirect to /sign-in",
    async () => {
      for (const path of ["/", "/app"]) {
        const res = await fetch(`${baseUrl}${path}`, { redirect: "manual" });
        assert.ok(
          [301, 302, 303, 307, 308].includes(res.status),
          `Expected redirect for ${path}, got ${res.status}`,
        );
        assert.match(res.headers.get("location") ?? "", /\/sign-in$/);
      }
    },
  );

  await check(
    "Auth session and admin boundaries reject anonymous callers",
    async () => {
      const session = await fetch(`${baseUrl}/api/auth/get-session`);
      assert.equal(session.status, 200);
      assert.equal(await session.json(), null);

      const admin = await fetch(`${baseUrl}/api/auth/admin/list-users`);
      assert.equal(admin.status, 401);

      const crossOrigin = await fetch(`${baseUrl}/api/auth/sign-up/email`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: "https://untrusted.example",
        },
        body: JSON.stringify({
          name: "Smoke Test",
          email: "smoke@example.com",
          password: "Smoke-test-password-123!",
        }),
      });
      assert.equal(crossOrigin.status, 403);
    },
  );

  console.log("All smoke checks passed.");
} catch (error) {
  console.error(`Smoke test failed: ${error.message}`);
  process.exitCode = 1;
}
