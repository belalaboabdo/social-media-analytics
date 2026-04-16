import { InstagramPost, TikTokVideo, Metrics, InstagramBreakdown } from "./types";

function calcPostingFrequency(timestamps: string[]): number {
  if (timestamps.length < 2) return 0;
  const sorted = timestamps.map((t) => new Date(t).getTime()).sort((a, b) => a - b);
  const daySpan = (sorted[sorted.length - 1] - sorted[0]) / (1000 * 60 * 60 * 24);
  if (daySpan === 0) return 0;
  return (timestamps.length / daySpan) * 7;
}

export function calcInstagramMetrics(
  posts: InstagramPost[],
  followers: number
): Metrics {
  if (posts.length === 0) {
    return {
      avgLikesPerPost: 0,
      avgCommentsPerPost: 0,
      engagementRate: 0,
      postingFrequency: 0,
    };
  }

  const totalLikes = posts.reduce((sum, p) => sum + p.likes, 0);
  const totalComments = posts.reduce((sum, p) => sum + p.comments, 0);
  const avgLikes = totalLikes / posts.length;
  const avgComments = totalComments / posts.length;

  // Average views over posts that actually expose a view count (Reels primarily)
  const postsWithViews = posts.filter((p) => typeof p.views === "number" && p.views! > 0);
  const avgViews =
    postsWithViews.length > 0
      ? postsWithViews.reduce((sum, p) => sum + (p.views || 0), 0) / postsWithViews.length
      : undefined;

  return {
    avgLikesPerPost: Math.round(avgLikes),
    avgCommentsPerPost: Math.round(avgComments),
    avgViewsPerPost: avgViews !== undefined ? Math.round(avgViews) : undefined,
    engagementRate:
      followers > 0
        ? parseFloat(((avgLikes + avgComments) / followers * 100).toFixed(2))
        : 0,
    postingFrequency: parseFloat(
      calcPostingFrequency(posts.map((p) => p.timestamp)).toFixed(1)
    ),
  };
}

export function calcInstagramBreakdown(
  posts: InstagramPost[],
  followers: number
): InstagramBreakdown {
  const reels = posts.filter((p) => p.isReel);
  const nonReels = posts.filter((p) => !p.isReel);
  return {
    reels: { metrics: calcInstagramMetrics(reels, followers), posts: reels },
    posts: { metrics: calcInstagramMetrics(nonReels, followers), posts: nonReels },
  };
}

export function calcTikTokMetrics(
  videos: TikTokVideo[],
  followers: number
): Metrics {
  if (videos.length === 0) {
    return {
      avgLikesPerPost: 0,
      avgCommentsPerPost: 0,
      avgViewsPerPost: 0,
      avgSharesPerPost: 0,
      engagementRate: 0,
      postingFrequency: 0,
    };
  }

  const totalViews = videos.reduce((sum, v) => sum + v.views, 0);
  const totalLikes = videos.reduce((sum, v) => sum + v.likes, 0);
  const totalComments = videos.reduce((sum, v) => sum + v.comments, 0);
  const totalShares = videos.reduce((sum, v) => sum + v.shares, 0);
  const totalSaves = videos.reduce((sum, v) => sum + (v.saves || 0), 0);
  const avgViews = totalViews / videos.length;
  const avgLikes = totalLikes / videos.length;
  const avgComments = totalComments / videos.length;
  const avgShares = totalShares / videos.length;
  const avgSaves = totalSaves / videos.length;

  return {
    avgLikesPerPost: Math.round(avgLikes),
    avgCommentsPerPost: Math.round(avgComments),
    avgViewsPerPost: Math.round(avgViews),
    avgSharesPerPost: Math.round(avgShares),
    avgSavesPerPost: Math.round(avgSaves),
    engagementRate:
      avgViews > 0
        ? parseFloat(((avgLikes + avgComments + avgShares) / avgViews * 100).toFixed(2))
        : 0,
    postingFrequency: parseFloat(
      calcPostingFrequency(videos.map((v) => v.createTime)).toFixed(1)
    ),
  };
}
