import { drizzle, NeonHttpDatabase } from "drizzle-orm/neon-http";
import { neon } from "@neondatabase/serverless";
import * as schema from "./schema";

export type DB = NeonHttpDatabase<typeof schema>;

let _db: DB | null | undefined;

/**
 * Returns a Drizzle DB instance, or null if DATABASE_URL is not configured.
 * The result is memoized so we don't reconnect on every call.
 */
export function getDb(): DB | null {
  if (_db !== undefined) return _db;

  const url = process.env.DATABASE_URL;
  if (!url) {
    _db = null;
    return null;
  }

  const sql = neon(url);
  _db = drizzle(sql, { schema });
  return _db;
}
