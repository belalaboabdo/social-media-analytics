// Removes the test profiles created by test-db.mjs.
import { config } from "dotenv";
config({ path: ".env.local" });

const { getDb } = await import("../src/lib/db/client.ts");
const { profiles } = await import("../src/lib/db/schema.ts");
const { and, eq, or } = await import("drizzle-orm");

const db = getDb();
if (!db) {
  console.error("DATABASE_URL not configured.");
  process.exit(1);
}

const result = await db
  .delete(profiles)
  .where(or(eq(profiles.username, "__db_test_ig"), eq(profiles.username, "__db_test_tt")))
  .returning({ id: profiles.id });

console.log(`Deleted ${result.length} test profile(s) (cascades to posts and snapshots).`);
