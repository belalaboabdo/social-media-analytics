import { TikTokProfile, TikTokVideo } from "./types";
import { isMockUsername, getMockTikTok } from "./mock";

const BASE_URL = "https://ensembledata.com/apis";

function getToken(): string {
  const token = process.env.ENSEMBLE_DATA_TOKEN;
  if (!token) throw new Error("ENSEMBLE_DATA_TOKEN is not configured");
  return token;
}

export async function getTikTokUser(username: string): Promise<TikTokProfile> {
  if (isMockUsername(username)) {
    return getMockTikTok().profile;
  }

  const params = new URLSearchParams({
    username,
    token: getToken(),
  });

  const res = await fetch(`${BASE_URL}/tt/user/info?${params}`);

  if (!res.ok) {
    const status = res.status;
    if (status === 404) throw new Error("USER_NOT_FOUND");
    if (status === 495) throw new Error("RATE_LIMITED");
    throw new Error(`API_ERROR:${status}`);
  }

  const json = await res.json();
  const data = json.data;

  if (!data) throw new Error("USER_NOT_FOUND");

  const user = data.user || data.userInfo?.user || data;
  const stats = data.stats || data.userInfo?.stats || data;

  return {
    platform: "tiktok",
    username: user.uniqueId || user.unique_id || username,
    displayName: user.nickname || username,
    bio: user.signature || "",
    avatarUrl: user.avatarLarger || user.avatarMedium || user.avatarThumb || "",
    followers: stats.followerCount || stats.follower_count || 0,
    following: stats.followingCount || stats.following_count || 0,
    isVerified: user.verified || false,
    totalLikes: stats.heartCount || stats.heart_count || stats.total_favorited || 0,
    videoCount: stats.videoCount || stats.video_count || stats.aweme_count || 0,
  };
}

export async function getTikTokVideos(username: string): Promise<TikTokVideo[]> {
  if (isMockUsername(username)) {
    return getMockTikTok().videos;
  }

  const params = new URLSearchParams({
    username,
    depth: "1",
    token: getToken(),
  });

  const res = await fetch(`${BASE_URL}/tt/user/posts?${params}`);

  if (!res.ok) {
    if (res.status === 495) throw new Error("RATE_LIMITED");
    throw new Error(`API_ERROR:${res.status}`);
  }

  const json = await res.json();
  const posts = json.data || [];

  // Handle both array and object with nested posts
  const videoList = Array.isArray(posts) ? posts : posts.videos || posts.itemList || posts.aweme_list || [];

  return videoList.map((v: Record<string, unknown>) => {
    const stats = (v.stats || v.statistics || {}) as Record<string, unknown>;
    const createTime = v.createTime || v.create_time;

    return {
      id: String(v.id || v.aweme_id || ""),
      description: String(v.desc || v.video_description || ""),
      createTime: typeof createTime === "number"
        ? new Date(createTime * 1000).toISOString()
        : String(createTime || ""),
      views: Number(stats.playCount || stats.play_count || v.playCount || v.play_count || 0),
      likes: Number(stats.diggCount || stats.digg_count || v.diggCount || v.digg_count || 0),
      comments: Number(stats.commentCount || stats.comment_count || v.commentCount || v.comment_count || 0),
      shares: Number(stats.shareCount || stats.share_count || v.shareCount || v.share_count || 0),
      saves: Number(
        stats.collectCount || stats.collect_count || v.collectCount || v.collect_count || 0
      ),
    };
  });
}
