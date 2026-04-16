import { and, eq } from "drizzle-orm";
import { getDb } from "./client";
import { profiles, posts, profileSnapshots, mentions } from "./schema";
import {
  OrganicContentMetrics,
  InstagramPost,
  InstagramProfile,
  Mention,
  MentionSource,
  Metrics,
  Platform,
  ProfileAnalytics,
  Rating,
  TikTokProfile,
  TikTokVideo,
} from "../types";
import {
  calcInstagramBreakdown,
  calcInstagramMetrics,
  calcTikTokMetrics,
} from "../metrics";
import { aggregateOrganicContent } from "../mentions";
import { rateProfile } from "../rating";

interface UpsertInput {
  platform: Platform;
  profile: InstagramProfile | TikTokProfile;
  posts: InstagramPost[] | TikTokVideo[];
  mentions: Mention[];
  organicContent: OrganicContentMetrics;
  metrics: Metrics;
  rating: Rating;
}

/**
 * Upserts a profile and all its posts in a single logical operation.
 * Also writes a daily snapshot (deduped via UNIQUE constraint).
 * No-op if no DB is configured.
 */
export async function persistAnalytics(input: UpsertInput): Promise<void> {
  const db = getDb();
  if (!db) return;

  const {
    platform,
    profile,
    posts: items,
    mentions: mentionItems,
    organicContent,
    metrics,
    rating,
  } = input;
  const now = new Date();

  // 1. Upsert profile, return its id.
  const profileValues = {
    platform,
    username: profile.username,
    displayName: profile.displayName,
    bio: profile.bio,
    avatarUrl: profile.avatarUrl,
    followers: profile.followers,
    following: profile.following ?? null,
    isVerified: profile.isVerified ?? null,
    mediaCount:
      platform === "instagram"
        ? (profile as InstagramProfile).mediaCount
        : null,
    totalLikes:
      platform === "tiktok" ? (profile as TikTokProfile).totalLikes : null,
    videoCount:
      platform === "tiktok" ? (profile as TikTokProfile).videoCount : null,
    lastFetchedAt: now,
  };

  const [profileRow] = await db
    .insert(profiles)
    .values(profileValues)
    .onConflictDoUpdate({
      target: [profiles.platform, profiles.username],
      set: {
        displayName: profileValues.displayName,
        bio: profileValues.bio,
        avatarUrl: profileValues.avatarUrl,
        followers: profileValues.followers,
        following: profileValues.following,
        isVerified: profileValues.isVerified,
        mediaCount: profileValues.mediaCount,
        totalLikes: profileValues.totalLikes,
        videoCount: profileValues.videoCount,
        lastFetchedAt: now,
      },
    })
    .returning({ id: profiles.id });

  const profileId = profileRow.id;

  // 2. Upsert each post.
  if (items.length > 0) {
    const postValues = items.map((item) => {
      if (platform === "instagram") {
        const p = item as InstagramPost;
        return {
          profileId,
          externalId: p.id,
          caption: p.caption,
          type: p.type,
          isReel: p.isReel,
          views: p.views ?? null,
          likes: p.likes,
          comments: p.comments,
          shares: null,
          saves: null,
          permalink: p.permalink,
          thumbnailUrl: p.thumbnailUrl,
          postedAt: p.timestamp ? new Date(p.timestamp) : null,
          lastFetchedAt: now,
        };
      }
      const v = item as TikTokVideo;
      return {
        profileId,
        externalId: v.id,
        caption: v.description,
        type: "TIKTOK_VIDEO",
        isReel: null,
        views: v.views,
        likes: v.likes,
        comments: v.comments,
        shares: v.shares,
        saves: v.saves,
        permalink: null,
        thumbnailUrl: null,
        postedAt: v.createTime ? new Date(v.createTime) : null,
        lastFetchedAt: now,
      };
    });

    await db
      .insert(posts)
      .values(postValues)
      .onConflictDoUpdate({
        target: [posts.profileId, posts.externalId],
        set: {
          caption: posts.caption,
          views: posts.views,
          likes: posts.likes,
          comments: posts.comments,
          shares: posts.shares,
          saves: posts.saves,
          lastFetchedAt: now,
        },
      });
  }

  // 3. Upsert mentions (organic content created by other accounts about this profile).
  if (mentionItems.length > 0) {
    const mentionValues = mentionItems.map((m) => ({
      profileId,
      source: m.source,
      externalId: m.id,
      sourceUsername: m.sourceUsername || null,
      caption: m.caption,
      postedAt: m.postedAt ? new Date(m.postedAt) : null,
      likes: m.likes,
      comments: m.comments,
      views: m.views ?? null,
      permalink: m.permalink,
      thumbnailUrl: m.thumbnailUrl,
      lastFetchedAt: now,
    }));

    await db
      .insert(mentions)
      .values(mentionValues)
      .onConflictDoUpdate({
        target: [mentions.profileId, mentions.source, mentions.externalId],
        set: {
          caption: mentions.caption,
          likes: mentions.likes,
          comments: mentions.comments,
          views: mentions.views,
          lastFetchedAt: now,
        },
      });
  }

  // 4. Write/update snapshot. Same-day re-fetches now UPDATE the existing row
  // (was DO NOTHING) so refreshed metrics — including new mention counts —
  // are reflected.
  const today = now.toISOString().slice(0, 10); // YYYY-MM-DD
  const snapshotValues = {
    profileId,
    followers: profile.followers,
    following: profile.following ?? null,
    mediaCount:
      platform === "instagram"
        ? (profile as InstagramProfile).mediaCount
        : null,
    videoCount:
      platform === "tiktok" ? (profile as TikTokProfile).videoCount : null,
    totalLikes:
      platform === "tiktok" ? (profile as TikTokProfile).totalLikes : null,
    avgLikesPerPost: metrics.avgLikesPerPost,
    avgCommentsPerPost: metrics.avgCommentsPerPost,
    avgViewsPerPost: metrics.avgViewsPerPost ?? null,
    engagementRate: metrics.engagementRate,
    postingFrequency: metrics.postingFrequency,
    ratingScore: rating.score,
    ratingGrade: rating.grade,
    mentionCount30d: organicContent.count,
    mentionTotalLikes30d: organicContent.totalLikes,
    mentionTotalComments30d: organicContent.totalComments,
    mentionTotalViews30d: organicContent.totalViews,
    mentionUniqueAuthors30d: organicContent.uniqueAuthors,
    snapshotDate: today,
    takenAt: now,
  };

  await db
    .insert(profileSnapshots)
    .values(snapshotValues)
    .onConflictDoUpdate({
      target: [profileSnapshots.profileId, profileSnapshots.snapshotDate],
      set: {
        followers: snapshotValues.followers,
        following: snapshotValues.following,
        mediaCount: snapshotValues.mediaCount,
        videoCount: snapshotValues.videoCount,
        totalLikes: snapshotValues.totalLikes,
        avgLikesPerPost: snapshotValues.avgLikesPerPost,
        avgCommentsPerPost: snapshotValues.avgCommentsPerPost,
        avgViewsPerPost: snapshotValues.avgViewsPerPost,
        engagementRate: snapshotValues.engagementRate,
        postingFrequency: snapshotValues.postingFrequency,
        ratingScore: snapshotValues.ratingScore,
        ratingGrade: snapshotValues.ratingGrade,
        mentionCount30d: snapshotValues.mentionCount30d,
        mentionTotalLikes30d: snapshotValues.mentionTotalLikes30d,
        mentionTotalComments30d: snapshotValues.mentionTotalComments30d,
        mentionTotalViews30d: snapshotValues.mentionTotalViews30d,
        mentionUniqueAuthors30d: snapshotValues.mentionUniqueAuthors30d,
        takenAt: now,
      },
    });
}

/**
 * Returns the most recently persisted analytics for a profile, rebuilt
 * into the same shape the API routes return for live fetches.
 *
 * Returns null if no DB is configured or the profile has never been fetched.
 */
export async function getCachedAnalytics(
  platform: Platform,
  username: string
): Promise<{ data: ProfileAnalytics; lastFetchedAt: Date } | null> {
  const db = getDb();
  if (!db) return null;

  const profileRows = await db
    .select()
    .from(profiles)
    .where(and(eq(profiles.platform, platform), eq(profiles.username, username)))
    .limit(1);

  if (profileRows.length === 0) return null;
  const p = profileRows[0];

  const [postRows, mentionRows] = await Promise.all([
    db.select().from(posts).where(eq(posts.profileId, p.id)),
    db.select().from(mentions).where(eq(mentions.profileId, p.id)),
  ]);

  // Build a lookup of post permalinks by base ID (without the _ownerID
  // suffix) so we can backfill mentions that were persisted without a permalink.
  const postPermalinkById = new Map<string, string>();
  for (const row of postRows) {
    if (row.permalink) {
      postPermalinkById.set(row.externalId, row.permalink);
      postPermalinkById.set(row.externalId.split("_")[0], row.permalink);
    }
  }

  // Rebuild Mention[] from rows for both platforms.
  const allMentions: Mention[] = mentionRows.map((row) => ({
    id: row.externalId,
    source: row.source as MentionSource,
    sourceUsername: row.sourceUsername ?? "",
    caption: row.caption ?? "",
    postedAt: row.postedAt ? row.postedAt.toISOString() : "",
    likes: row.likes ?? 0,
    comments: row.comments ?? 0,
    views: row.views ?? undefined,
    permalink: row.permalink || postPermalinkById.get(row.externalId) || "",
    thumbnailUrl: row.thumbnailUrl ?? "",
  }));

  if (platform === "instagram") {
    const profile: InstagramProfile = {
      platform: "instagram",
      username: p.username,
      displayName: p.displayName ?? username,
      bio: p.bio ?? "",
      avatarUrl: p.avatarUrl ?? "",
      followers: p.followers ?? 0,
      following: p.following ?? 0,
      mediaCount: p.mediaCount ?? 0,
    };

    const igPosts: InstagramPost[] = postRows.map((row) => ({
      id: row.externalId,
      caption: row.caption ?? "",
      timestamp: row.postedAt ? row.postedAt.toISOString() : "",
      type: (row.type ?? "IMAGE") as InstagramPost["type"],
      isReel: row.isReel ?? false,
      likes: row.likes ?? 0,
      comments: row.comments ?? 0,
      views: row.views ?? undefined,
      permalink: row.permalink ?? "",
      thumbnailUrl: row.thumbnailUrl ?? "",
    }));

    // Sort posts by date desc to mirror what the API returns.
    igPosts.sort((a, b) => (b.timestamp || "").localeCompare(a.timestamp || ""));

    const igMentions = allMentions.filter((m) => m.source === "ig_reels");
    const organicContent = aggregateOrganicContent(igMentions);

    const metrics = calcInstagramMetrics(igPosts, profile.followers);
    const breakdown = calcInstagramBreakdown(igPosts, profile.followers);
    const rating = rateProfile({
      platform: "instagram",
      profile,
      metrics,
      posts: igPosts,
      organicContent,
    });

    return {
      data: {
        profile,
        metrics,
        recentPosts: igPosts,
        breakdown,
        rating,
        organicContent,
        source: "cache",
        lastFetchedAt: p.lastFetchedAt.toISOString(),
      },
      lastFetchedAt: p.lastFetchedAt,
    };
  }

  // TikTok
  const profile: TikTokProfile = {
    platform: "tiktok",
    username: p.username,
    displayName: p.displayName ?? username,
    bio: p.bio ?? "",
    avatarUrl: p.avatarUrl ?? "",
    followers: p.followers ?? 0,
    following: p.following ?? 0,
    isVerified: p.isVerified ?? false,
    totalLikes: p.totalLikes ?? 0,
    videoCount: p.videoCount ?? 0,
  };

  const videos: TikTokVideo[] = postRows.map((row) => ({
    id: row.externalId,
    description: row.caption ?? "",
    createTime: row.postedAt ? row.postedAt.toISOString() : "",
    views: row.views ?? 0,
    likes: row.likes ?? 0,
    comments: row.comments ?? 0,
    shares: row.shares ?? 0,
    saves: row.saves ?? 0,
  }));

  videos.sort((a, b) => (b.createTime || "").localeCompare(a.createTime || ""));

  const ttMentions = allMentions.filter((m) => m.source === "tt_keyword");
  const organicContent = aggregateOrganicContent(ttMentions);

  const metrics = calcTikTokMetrics(videos, profile.followers);
  const rating = rateProfile({
    platform: "tiktok",
    profile,
    metrics,
    posts: videos,
    organicContent,
  });

  return {
    data: {
      profile,
      metrics,
      recentPosts: videos,
      rating,
      organicContent,
      source: "cache",
      lastFetchedAt: p.lastFetchedAt.toISOString(),
    },
    lastFetchedAt: p.lastFetchedAt,
  };
}
