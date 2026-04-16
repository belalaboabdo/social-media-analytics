export type Platform = "instagram" | "tiktok";

export interface ProfileData {
  platform: Platform;
  username: string;
  displayName: string;
  bio: string;
  avatarUrl: string;
  followers: number;
  following?: number;
  isVerified?: boolean;
}

export interface InstagramProfile extends ProfileData {
  platform: "instagram";
  mediaCount: number;
}

export interface TikTokProfile extends ProfileData {
  platform: "tiktok";
  totalLikes: number;
  videoCount: number;
}

export interface InstagramPost {
  id: string;
  caption: string;
  timestamp: string;
  type: "IMAGE" | "VIDEO" | "CAROUSEL_ALBUM";
  isReel: boolean;
  likes: number;
  comments: number;
  views?: number;
  permalink: string;
  thumbnailUrl: string;
}

export interface TikTokVideo {
  id: string;
  description: string;
  createTime: string;
  views: number;
  likes: number;
  comments: number;
  shares: number;
  saves: number;
}

export interface Metrics {
  avgLikesPerPost: number;
  avgCommentsPerPost: number;
  engagementRate: number;
  postingFrequency: number; // posts per week
  avgViewsPerPost?: number;
  avgSharesPerPost?: number;
  avgSavesPerPost?: number;
}

export interface Rating {
  score: number; // 0-100
  grade: "A+" | "A" | "B" | "C" | "D" | "F";
  breakdown: {
    engagement: number;
    consistency: number;
    reach: number;
    conversation: number;
    organicContent: number;
  };
  notes: string[];
}

export type MentionSource = "ig_reels" | "tt_keyword";

export interface Mention {
  id: string;
  source: MentionSource;
  sourceUsername: string;
  caption: string;
  postedAt: string; // ISO
  likes: number;
  comments: number;
  views?: number;
  permalink: string;
  thumbnailUrl: string;
}

export interface OrganicContentMetrics {
  count: number;
  totalLikes: number;
  totalComments: number;
  totalViews: number;
  uniqueAuthors: number;
  recentMentions: Mention[]; // top 10 by recency for UI display
}

export interface InstagramBreakdown {
  reels: { metrics: Metrics; posts: InstagramPost[] };
  posts: { metrics: Metrics; posts: InstagramPost[] };
}

export type DataSource = "live" | "cache" | "stale";

export interface ProfileAnalytics {
  profile: InstagramProfile | TikTokProfile;
  metrics: Metrics;
  recentPosts: InstagramPost[] | TikTokVideo[];
  breakdown?: InstagramBreakdown;
  rating: Rating;
  organicContent: OrganicContentMetrics;
  source: DataSource;
  lastFetchedAt: string; // ISO timestamp
}

export interface ApiErrorResponse {
  error: string;
  code: "USER_NOT_FOUND" | "RATE_LIMITED" | "API_ERROR" | "INVALID_INPUT" | "TOKEN_EXPIRED";
  platform: Platform;
}
