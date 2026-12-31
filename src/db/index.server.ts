import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { env } from "@/lib/env.server";
import * as schema from "./schema";

function connect() {
  const pool = new Pool({
    connectionString: env.DATABASE_URL,
    max: env.DATABASE_POOL_MAX,
    connectionTimeoutMillis: 5000,
    idleTimeoutMillis: 30000,
    statement_timeout: 15000,
  });
  pool.on("error", () => {
    console.error(
      "An idle PostgreSQL connection was lost. Check database availability.",
    );
  });
  process.once("beforeExit", () => {
    void pool.end();
  });
  return { pool, db: drizzle(pool, { schema }) };
}

// Prevent extra connection pools during development hot reloads.
const globalDb = globalThis as unknown as {
  starterPostgres?: ReturnType<typeof connect>;
};
const connection = globalDb.starterPostgres ?? connect();
if (process.env.NODE_ENV !== "production")
  globalDb.starterPostgres = connection;

export const db = connection.db;

export async function checkDatabaseHealth() {
  try {
    await connection.pool.query("SELECT 1");
    return true;
  } catch {
    return false;
  }
}
