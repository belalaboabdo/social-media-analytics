import { config } from "dotenv";
config({ path: ".env.local" });

const { getDb } = await import("../src/lib/db/client.ts");
const { profiles } = await import("../src/lib/db/schema.ts");
const { eq } = await import("drizzle-orm");

const db = getDb();
if (!db) {
  console.error("DATABASE_URL not configured.");
  process.exit(1);
}

const demoRows = await db
  .select()
  .from(profiles)
  .where(eq(profiles.username, "demo_creator"));
console.log("demo_creator rows in DB:", demoRows.length, "(expected: 0)");

const allRows = await db.select().from(profiles);
console.log("total rows in profiles table:", allRows.length);
