import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "@/db/schema";

/**
 * Primary Drizzle client for the app.
 *
 * Uses the Neon HTTP driver, which is compatible with Edge + Node runtimes.
 * Every query is a single HTTP call, which suits short-lived serverless
 * invocations. For transactions we would need the `neon-serverless` WebSocket
 * driver — we don't use transactions in this project.
 *
 * Lazy-evaluated so that importing this module during tests without a
 * DATABASE_URL does not immediately blow up.
 */
function getConnectionString(): string {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error(
      "DATABASE_URL is not set. Add it to .env to use the database."
    );
  }
  return url;
}

let _db: ReturnType<typeof drizzle<typeof schema>> | undefined;

export function db() {
  if (!_db) {
    const sql = neon(getConnectionString());
    _db = drizzle(sql, { schema });
  }
  return _db;
}

export { schema };
