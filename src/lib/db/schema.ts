import {
  pgTable,
  serial,
  text,
  integer,
  bigint,
  boolean,
  real,
  timestamp,
  date,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export const profiles = pgTable(
  "profiles",
  {
    id: serial("id").primaryKey(),
    platform: text("platform").notNull(), // 'instagram' | 'tiktok'
    username: text("username").notNull(),
    displayName: text("display_name"),
    bio: text("bio"),
    avatarUrl: text("avatar_url"),
    followers: integer("followers"),
    following: integer("following"),
    isVerified: boolean("is_verified"),
    mediaCount: integer("media_count"), // IG only
    totalLikes: bigint("total_likes", { mode: "number" }), // TT only
    videoCount: integer("video_count"), // TT only
    lastFetchedAt: timestamp("last_fetched_at", { withTimezone: true }).notNull(),
  },
  (t) => ({
    platformUsernameIdx: uniqueIndex("profiles_platform_username_idx").on(
      t.platform,
      t.username
    ),
  })
);

export const posts = pgTable(
  "posts",
  {
    id: serial("id").primaryKey(),
    profileId: integer("profile_id")
      .references(() => profiles.id, { onDelete: "cascade" })
      .notNull(),
    externalId: text("external_id").notNull(),
    caption: text("caption"),
    type: text("type"), // 'IMAGE' | 'VIDEO' | 'CAROUSEL_ALBUM' | 'TIKTOK_VIDEO'
    isReel: boolean("is_reel"),
    views: integer("views"),
    likes: integer("likes"),
    comments: integer("comments"),
    shares: integer("shares"), // TT only
    saves: integer("saves"), // TT only
    permalink: text("permalink"),
    thumbnailUrl: text("thumbnail_url"),
    postedAt: timestamp("posted_at", { withTimezone: true }),
    lastFetchedAt: timestamp("last_fetched_at", { withTimezone: true }).notNull(),
  },
  (t) => ({
    profileExternalIdx: uniqueIndex("posts_profile_external_idx").on(
      t.profileId,
      t.externalId
    ),
  })
);

export const profileSnapshots = pgTable(
  "profile_snapshots",
  {
    id: serial("id").primaryKey(),
    profileId: integer("profile_id")
      .references(() => profiles.id, { onDelete: "cascade" })
      .notNull(),
    followers: integer("followers"),
    following: integer("following"),
    mediaCount: integer("media_count"),
    videoCount: integer("video_count"),
    totalLikes: bigint("total_likes", { mode: "number" }),
    avgLikesPerPost: integer("avg_likes_per_post"),
    avgCommentsPerPost: integer("avg_comments_per_post"),
    avgViewsPerPost: integer("avg_views_per_post"),
    engagementRate: real("engagement_rate"),
    postingFrequency: real("posting_frequency"),
    ratingScore: integer("rating_score"),
    ratingGrade: text("rating_grade"),
    mentionCount30d: integer("mention_count_30d"),
    mentionTotalLikes30d: integer("mention_total_likes_30d"),
    mentionTotalComments30d: integer("mention_total_comments_30d"),
    mentionTotalViews30d: integer("mention_total_views_30d"),
    mentionUniqueAuthors30d: integer("mention_unique_authors_30d"),
    snapshotDate: date("snapshot_date").notNull(),
    takenAt: timestamp("taken_at", { withTimezone: true }).notNull(),
  },
  (t) => ({
    profileDateIdx: uniqueIndex("profile_snapshots_profile_date_idx").on(
      t.profileId,
      t.snapshotDate
    ),
  })
);

export const mentions = pgTable(
  "mentions",
  {
    id: serial("id").primaryKey(),
    profileId: integer("profile_id")
      .references(() => profiles.id, { onDelete: "cascade" })
      .notNull(),
    source: text("source").notNull(), // 'ig_reels' | 'tt_keyword'
    externalId: text("external_id").notNull(),
    sourceUsername: text("source_username"),
    caption: text("caption"),
    postedAt: timestamp("posted_at", { withTimezone: true }),
    likes: integer("likes"),
    comments: integer("comments"),
    views: integer("views"),
    permalink: text("permalink"),
    thumbnailUrl: text("thumbnail_url"),
    lastFetchedAt: timestamp("last_fetched_at", { withTimezone: true }).notNull(),
  },
  (t) => ({
    profileSourceExternalIdx: uniqueIndex(
      "mentions_profile_source_external_idx"
    ).on(t.profileId, t.source, t.externalId),
  })
);

export type ProfileRow = typeof profiles.$inferSelect;
export type PostRow = typeof posts.$inferSelect;
export type ProfileSnapshotRow = typeof profileSnapshots.$inferSelect;
export type MentionRow = typeof mentions.$inferSelect;
