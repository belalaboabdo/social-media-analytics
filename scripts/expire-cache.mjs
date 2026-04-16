import { config } from "dotenv";
config({ path: ".env.local" });

const { getDb } = await import("../src/lib/db/client.ts");
const { profiles } = await import("../src/lib/db/schema.ts");
const { eq, and } = await import("drizzle-orm");

const db = getDb();
if (!db) { console.error("No DB"); process.exit(1); }

const username = process.argv[2] || "";
const platform = process.argv[3] || "instagram";
if (!username) { console.error("Usage: node scripts/expire-cache.mjs <username> [platform]"); process.exit(1); }

const twoDaysAgo = new Date(Date.now() - 48 * 60 * 60 * 1000);
const res = await db
  .update(profiles)
  .set({ lastFetchedAt: twoDaysAgo })
  .where(and(eq(profiles.platform, platform), eq(profiles.username, username)))
  .returning({ id: profiles.id });
console.log("Expired cache for", platform, username, "—", res.length, "row(s) updated");
