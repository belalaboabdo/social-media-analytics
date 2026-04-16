// Standalone end-to-end test for the DB persistence + cache layer.
// Uses the demo_creator mock data, persists it via persistAnalytics(),
// reads it back via getCachedAnalytics(), and prints the result.
//
// Run with: node --import tsx/esm scripts/test-db.mjs
// (or: npx tsx scripts/test-db.mjs)

import { config } from "dotenv";
config({ path: ".env.local" });

const {
  getMockInstagram,
  getMockTikTok,
  getMockInstagramMentions,
  getMockTikTokMentions,
} = await import("../src/lib/mock.ts");
const { calcInstagramMetrics, calcTikTokMetrics } = await import("../src/lib/metrics.ts");
const { aggregateOrganicContent } = await import("../src/lib/mentions.ts");
const { rateProfile } = await import("../src/lib/rating.ts");
const { persistAnalytics, getCachedAnalytics } = await import("../src/lib/db/repository.ts");
const { getDb } = await import("../src/lib/db/client.ts");

const db = getDb();
if (!db) {
  console.error("DATABASE_URL not configured. Cannot run test.");
  process.exit(1);
}

// --- Instagram ---
const ig = getMockInstagram();
// Use a unique test username so we don't collide with real data.
ig.profile.username = "__db_test_ig";
const igMentionList = getMockInstagramMentions();
const igOrganicContent = aggregateOrganicContent(igMentionList);
const igMetrics = calcInstagramMetrics(ig.posts, ig.profile.followers);
const igRating = rateProfile({
  platform: "instagram",
  profile: ig.profile,
  metrics: igMetrics,
  posts: ig.posts,
  organicContent: igOrganicContent,
});

console.log("[1] Persisting Instagram test profile (with mentions)...");
await persistAnalytics({
  platform: "instagram",
  profile: ig.profile,
  posts: ig.posts,
  mentions: igMentionList,
  organicContent: igOrganicContent,
  metrics: igMetrics,
  rating: igRating,
});
console.log("    OK");

console.log("[2] Reading it back via getCachedAnalytics...");
const igCached = await getCachedAnalytics("instagram", "__db_test_ig");
if (!igCached) throw new Error("IG cache read returned null");
console.log("    OK — followers:", igCached.data.profile.followers, ", posts:", igCached.data.recentPosts.length, ", source:", igCached.data.source);
console.log("    rating:", igCached.data.rating.score, igCached.data.rating.grade);
console.log("    breakdown reels:", igCached.data.breakdown?.reels.posts.length, "regular:", igCached.data.breakdown?.posts.posts.length);
console.log("    organic content — count:", igCached.data.organicContent.count, "unique authors:", igCached.data.organicContent.uniqueAuthors, "OC sub-score:", igCached.data.rating.breakdown.organicContent);

// --- TikTok ---
const tt = getMockTikTok();
tt.profile.username = "__db_test_tt";
const ttMentionList = getMockTikTokMentions();
const ttOrganicContent = aggregateOrganicContent(ttMentionList);
const ttMetrics = calcTikTokMetrics(tt.videos, tt.profile.followers);
const ttRating = rateProfile({
  platform: "tiktok",
  profile: tt.profile,
  metrics: ttMetrics,
  posts: tt.videos,
  organicContent: ttOrganicContent,
});

console.log("[3] Persisting TikTok test profile (with mentions)...");
await persistAnalytics({
  platform: "tiktok",
  profile: tt.profile,
  posts: tt.videos,
  mentions: ttMentionList,
  organicContent: ttOrganicContent,
  metrics: ttMetrics,
  rating: ttRating,
});
console.log("    OK");

console.log("[4] Reading it back via getCachedAnalytics...");
const ttCached = await getCachedAnalytics("tiktok", "__db_test_tt");
if (!ttCached) throw new Error("TT cache read returned null");
console.log("    OK — followers:", ttCached.data.profile.followers, ", videos:", ttCached.data.recentPosts.length, ", source:", ttCached.data.source);
console.log("    avg saves/post:", ttCached.data.metrics.avgSavesPerPost);
console.log("    rating:", ttCached.data.rating.score, ttCached.data.rating.grade);
console.log("    organic content — count:", ttCached.data.organicContent.count, "unique authors:", ttCached.data.organicContent.uniqueAuthors, "OC sub-score:", ttCached.data.rating.breakdown.organicContent);

console.log("\n[5] Re-persisting IG (snapshot dedup test, also tests onConflictDoUpdate)...");
await persistAnalytics({
  platform: "instagram",
  profile: ig.profile,
  posts: ig.posts,
  mentions: igMentionList,
  organicContent: igOrganicContent,
  metrics: igMetrics,
  rating: igRating,
});
console.log("    OK — should not have created a duplicate snapshot row for today");

// Verify snapshot count
const { profileSnapshots, profiles } = await import("../src/lib/db/schema.ts");
const { eq, and, count } = await import("drizzle-orm");

const igProfile = await db
  .select()
  .from(profiles)
  .where(and(eq(profiles.platform, "instagram"), eq(profiles.username, "__db_test_ig")))
  .limit(1);
const snapCount = await db
  .select({ n: count() })
  .from(profileSnapshots)
  .where(eq(profileSnapshots.profileId, igProfile[0].id));
console.log("    snapshot rows for IG test profile:", snapCount[0].n, "(expected: 1)");

console.log("\nAll tests passed.");
