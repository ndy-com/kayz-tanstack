import { randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { Pool } from "pg";
import { expect, test, type APIRequestContext } from "@playwright/test";

const origin = "http://localhost:3101";
const headers = { Origin: origin };

async function signUp(client: APIRequestContext, name: string) {
  const data = {
    name,
    email: `sec-${randomUUID()}@example.com`,
    password: "Security-test-password-123!",
  };
  let response = await client.post("/api/auth/sign-up/email", {
    headers,
    data,
  });
  if (response.status() === 429) {
    const seconds = Number(response.headers()["retry-after"] || 10);
    expect(Number.isFinite(seconds) && seconds >= 0 && seconds <= 10).toBe(
      true,
    );
    await delay((seconds + 0.1) * 1000);
    response = await client.post("/api/auth/sign-up/email", { headers, data });
  }
  expect(response.status()).toBe(200);
  return data.email;
}

async function setRole(email: string, role: string | null) {
  const pool = new Pool({
    connectionString: process.env.STARTER_TEST_DATABASE_URL,
    max: 1,
  });
  try {
    const { rowCount } = await pool.query(
      'UPDATE "user" SET role = $1 WHERE email = $2',
      [role, email],
    );
    expect(rowCount).toBe(1);
  } finally {
    await pool.end();
  }
}

test("readiness healthcheck and security headers are enforced", async ({
  request,
  page,
}) => {
  const health = await request.get("/api/health");
  expect(health.status()).toBe(200);
  expect(await health.json()).toEqual({ status: "ok" });
  expect(health.headers()["cache-control"]).toContain("no-store");
  expect(health.headers()["x-content-type-options"]).toBe("nosniff");
  expect(health.headers()["x-frame-options"]).toBe("DENY");
  expect(health.headers()["referrer-policy"]).toBe(
    "strict-origin-when-cross-origin",
  );
  expect(health.headers()["permissions-policy"]).toBeTruthy();

  await signUp(page.request, "Protected Viewer");
  const appResponse = await page.goto("/app");
  expect(appResponse?.status()).toBe(200);
  expect(appResponse?.headers()["cache-control"]).toContain("no-store");
  expect(appResponse?.headers()["x-frame-options"]).toBe("DENY");
});

test("RBAC admin access enforces 401/403 and reflects role changes immediately", async ({
  request,
}) => {
  expect((await request.get("/api/auth/admin/list-users")).status()).toBe(401);

  const email = await signUp(request, "Role Holder");
  expect((await request.get("/api/auth/admin/list-users")).status()).toBe(403);

  await setRole(email, "admin");
  const granted = await request.get("/api/auth/admin/list-users");
  expect(granted.status()).toBe(200);
  const body = await granted.json();
  expect(Array.isArray(body.users)).toBe(true);
  expect(
    body.users.some((entry: { email: string }) => entry.email === email),
  ).toBe(true);

  await setRole(email, "user");
  expect((await request.get("/api/auth/admin/list-users")).status()).toBe(403);
});

test("a revoked Better Auth session cookie cannot be replayed", async ({
  request,
}) => {
  await signUp(request, "Session Owner");
  const state = await request.storageState();
  const cookie = state.cookies
    .map(({ name, value }) => `${name}=${value}`)
    .join("; ");
  expect(cookie).toContain("session_token");

  expect(
    (await request.post("/api/auth/sign-out", { headers, data: {} })).status(),
  ).toBe(200);

  const replay = await request.get("/api/auth/get-session", {
    headers: { Cookie: cookie },
  });
  expect(replay.status()).toBe(200);
  expect(await replay.json()).toBeNull();
});
