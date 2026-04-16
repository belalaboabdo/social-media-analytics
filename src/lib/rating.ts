import {
  OrganicContentMetrics,
  InstagramPost,
  InstagramProfile,
  Metrics,
  Platform,
  Rating,
  TikTokProfile,
  TikTokVideo,
} from "./types";

// Weights — Organic Content added at 20%, others reweighted.
const WEIGHTS = {
  engagement: 0.35,
  consistency: 0.15,
  reach: 0.15,
  conversation: 0.15,
  organicContent: 0.20,
} as const;

// Organic Content benchmark bands by follower tier (mentions in last 30d).
const ORGANIC_CONTENT_BANDS: { maxFollowers: number; band: Band }[] = [
  { maxFollowers: 1_000, band: { excellent: 20, good: 10, avg: 5, weak: 1 } },
  { maxFollowers: 10_000, band: { excellent: 40, good: 20, avg: 8, weak: 2 } },
  { maxFollowers: 100_000, band: { excellent: 100, good: 50, avg: 20, weak: 5 } },
  { maxFollowers: 1_000_000, band: { excellent: 500, good: 200, avg: 80, weak: 20 } },
  { maxFollowers: Infinity, band: { excellent: 2000, good: 800, avg: 300, weak: 80 } },
];

function organicContentBandFor(followers: number): Band {
  for (const tier of ORGANIC_CONTENT_BANDS) {
    if (followers <= tier.maxFollowers) return tier.band;
  }
  return ORGANIC_CONTENT_BANDS[ORGANIC_CONTENT_BANDS.length - 1].band;
}

// Views-per-mention scoring: how much reach each organic mention generates.
// Anchors are expressed as a ratio of views-per-mention to follower count.
const OC_VIEWS_BAND: Band = { excellent: 5, good: 2, avg: 0.5, weak: 0.1 };

function scoreOrganicContent(em: OrganicContentMetrics, followers: number): number {
  if (followers <= 0 || em.count === 0) return 0;

  // Count score: how many mentions relative to follower-tier benchmarks.
  const countScore = scoreAgainstBand(em.count, organicContentBandFor(followers));

  // Views score: average views per mention relative to follower count.
  const avgViewsPerMention = em.totalViews / em.count;
  const viewsRatio = avgViewsPerMention / followers;
  const viewsScore = scoreAgainstBand(viewsRatio, OC_VIEWS_BAND);

  // Blend: 60% count, 40% views-per-mention reach.
  return countScore * 0.6 + viewsScore * 0.4;
}

// Engagement-rate benchmarks for Instagram, by follower tier.
// ER here = (likes + comments) / followers * 100
type Band = { excellent: number; good: number; avg: number; weak: number };

const IG_BANDS: { maxFollowers: number; band: Band }[] = [
  { maxFollowers: 1_000, band: { excellent: 8, good: 5, avg: 3, weak: 1 } },
  { maxFollowers: 10_000, band: { excellent: 5, good: 3, avg: 1.5, weak: 0.5 } },
  { maxFollowers: 100_000, band: { excellent: 3, good: 1.8, avg: 1, weak: 0.3 } },
  { maxFollowers: 1_000_000, band: { excellent: 2, good: 1.2, avg: 0.6, weak: 0.2 } },
  { maxFollowers: Infinity, band: { excellent: 1, good: 0.6, avg: 0.3, weak: 0.1 } },
];

// TikTok ER is views-based and doesn't vary as much by follower tier in practice.
// (likes + comments + shares) / views * 100
const TT_BAND: Band = { excellent: 9, good: 6, avg: 4, weak: 2 };

function igBandFor(followers: number): Band {
  for (const tier of IG_BANDS) {
    if (followers <= tier.maxFollowers) return tier.band;
  }
  return IG_BANDS[IG_BANDS.length - 1].band;
}

/**
 * Map a value onto a 0-100 score using band anchors:
 *   weak -> 25, avg -> 50, good -> 75, excellent -> 100
 * Linear interpolation between anchors; clamped to [0, 100].
 */
function scoreAgainstBand(value: number, band: Band): number {
  if (value >= band.excellent) return 100;
  if (value >= band.good)
    return 75 + ((value - band.good) / (band.excellent - band.good)) * 25;
  if (value >= band.avg)
    return 50 + ((value - band.avg) / (band.good - band.avg)) * 25;
  if (value >= band.weak)
    return 25 + ((value - band.weak) / (band.avg - band.weak)) * 25;
  if (band.weak <= 0) return 0;
  return Math.max(0, (value / band.weak) * 25);
}

// Posting frequency scoring: ideal band 2-5 posts/week.
// 0 = no activity, falls off below 1/week or above 14/week.
function scoreConsistency(postsPerWeek: number): number {
  if (postsPerWeek <= 0) return 0;
  if (postsPerWeek >= 2 && postsPerWeek <= 5) return 100;
  if (postsPerWeek > 5 && postsPerWeek <= 14) {
    // Mild penalty for over-posting; 14/week -> 60
    return 100 - ((postsPerWeek - 5) / 9) * 40;
  }
  if (postsPerWeek > 14) return 50; // very high cadence — likely automated
  // Below 2/week
  if (postsPerWeek >= 1) return 60 + ((postsPerWeek - 1) / 1) * 40; // 1->60, 2->100
  return postsPerWeek * 60; // 0->0, 1->60
}

// Reach: how many people are seeing posts relative to followers.
// IG: avg likes / followers as a proxy when no view counts available;
//     if reels view data exists, use avgViewsPerPost / followers (unbounded ratio).
// TikTok: avgViews / followers ratio.
function scoreReach(metrics: Metrics, followers: number): number {
  if (followers <= 0) return 0;
  const denom = followers;
  const numer = metrics.avgViewsPerPost ?? metrics.avgLikesPerPost * 10; // crude fallback
  const ratio = numer / denom;
  // Anchors: 0.1=25, 0.3=50, 0.7=75, 1.5+=100
  if (ratio >= 1.5) return 100;
  if (ratio >= 0.7) return 75 + ((ratio - 0.7) / 0.8) * 25;
  if (ratio >= 0.3) return 50 + ((ratio - 0.3) / 0.4) * 25;
  if (ratio >= 0.1) return 25 + ((ratio - 0.1) / 0.2) * 25;
  return Math.max(0, (ratio / 0.1) * 25);
}

// Conversation quality: comments / likes ratio.
// Healthy band: 1%-5% — too low = passive audience, too high = controversy/bots.
function scoreConversation(avgComments: number, avgLikes: number): number {
  if (avgLikes <= 0) return 0;
  const ratio = (avgComments / avgLikes) * 100; // percent
  if (ratio >= 1 && ratio <= 5) return 100;
  if (ratio > 5 && ratio <= 10) return 100 - ((ratio - 5) / 5) * 30; // 5%->100, 10%->70
  if (ratio > 10) return 60;
  // Below 1%
  return Math.max(0, (ratio / 1) * 100);
}

function gradeFor(score: number): Rating["grade"] {
  if (score >= 90) return "A+";
  if (score >= 80) return "A";
  if (score >= 70) return "B";
  if (score >= 60) return "C";
  if (score >= 50) return "D";
  return "F";
}

interface RateInput {
  platform: Platform;
  profile: InstagramProfile | TikTokProfile;
  metrics: Metrics;
  posts: InstagramPost[] | TikTokVideo[];
  organicContent: OrganicContentMetrics;
}

export function rateProfile({
  platform,
  profile,
  metrics,
  organicContent,
}: RateInput): Rating {
  const followers = profile.followers;
  const er = metrics.engagementRate;

  const engagementScore =
    platform === "instagram"
      ? scoreAgainstBand(er, igBandFor(followers))
      : scoreAgainstBand(er, TT_BAND);

  const consistencyScore = scoreConsistency(metrics.postingFrequency);
  const reachScore = scoreReach(metrics, followers);
  const conversationScore = scoreConversation(
    metrics.avgCommentsPerPost,
    metrics.avgLikesPerPost
  );
  const organicContentScore = scoreOrganicContent(organicContent, followers);

  const score = Math.round(
    engagementScore * WEIGHTS.engagement +
      consistencyScore * WEIGHTS.consistency +
      reachScore * WEIGHTS.reach +
      conversationScore * WEIGHTS.conversation +
      organicContentScore * WEIGHTS.organicContent
  );

  const notes: string[] = [];
  if (engagementScore >= 85)
    notes.push(`Engagement rate of ${er}% is excellent for this follower tier.`);
  else if (engagementScore < 40)
    notes.push(`Engagement rate of ${er}% is below average for this follower tier.`);

  if (consistencyScore >= 85) notes.push("Posting cadence is in the ideal 2–5/week range.");
  else if (metrics.postingFrequency < 1)
    notes.push("Posting frequency is low — consider more consistent activity.");
  else if (metrics.postingFrequency > 7)
    notes.push("Very high posting cadence — quality may suffer from quantity.");

  if (reachScore >= 85) notes.push("Posts are reaching well beyond the follower base.");
  else if (reachScore < 30) notes.push("Reach is limited relative to follower count.");

  if (conversationScore >= 85)
    notes.push("Comment-to-like ratio indicates an actively engaged audience.");
  else if (conversationScore < 30)
    notes.push("Audience is mostly passive — few comments per like.");

  if (organicContentScore >= 85)
    notes.push(
      `${organicContent.count} organic mentions in the last 30 days from ${organicContent.uniqueAuthors} unique creators — strong organic content.`
    );
  else if (organicContentScore < 30 && organicContent.count > 0)
    notes.push(
      `Only ${organicContent.count} organic mentions in the last 30 days — organic content is below tier average.`
    );
  else if (organicContent.count === 0)
    notes.push("No organic mentions detected in the last 30 days.");

  return {
    score,
    grade: gradeFor(score),
    breakdown: {
      engagement: Math.round(engagementScore),
      consistency: Math.round(consistencyScore),
      reach: Math.round(reachScore),
      conversation: Math.round(conversationScore),
      organicContent: Math.round(organicContentScore),
    },
    notes,
  };
}
