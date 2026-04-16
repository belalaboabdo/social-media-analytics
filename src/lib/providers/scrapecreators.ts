import {
  InstagramPost,
  InstagramProfile,
  Mention,
  TikTokProfile,
  TikTokVideo,
} from "../types";
import {
  getMockInstagram,
  getMockInstagramMentions,
  getMockTikTok,
  getMockTikTokMentions,
  isMockUsername,
} from "../mock";
import { DataProvider } from "./types";

const BASE_URL = "https://api.scrapecreators.com";
const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

function getApiKey(): string {
  const key = process.env.SCRAPECREATORS_API_KEY;
  if (!key) throw new Error("SCRAPECREATORS_API_KEY is not configured");
  return key;
}

async function scFetch(path: string, params: Record<string, string>): Promise<unknown> {
  const url = new URL(path, BASE_URL);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);

  const res = await fetch(url.toString(), {
    headers: { "x-api-key": getApiKey() },
  });

  if (!res.ok) {
    if (res.status === 404) throw new Error("USER_NOT_FOUND");
    if (res.status === 429) throw new Error("RATE_LIMITED");
    if (res.status === 402) throw new Error("RATE_LIMITED"); // out of credits
    throw new Error(`API_ERROR:${res.status}`);
  }

  return res.json();
}

// ---------- Instagram ----------

async function fetchInstagramProfile(username: string) {
  const data = (await scFetch("/v1/instagram/profile", { handle: username })) as Record<string, unknown>;

  // ScrapeCreators wraps the profile in { data: { user: { ... } } }.
  // Unwrap defensively to handle possible shape variations.
  const inner = (data.data || data) as Record<string, unknown>;
  const user = (inner.user || inner) as Record<string, unknown>;

  const profile: InstagramProfile = {
    platform: "instagram",
    username: String(user.username || username),
    displayName: String(user.full_name || user.fullName || user.username || username),
    bio: String(user.biography || user.bio || ""),
    avatarUrl: String(
      user.profile_pic_url_hd || user.profile_pic_url || user.profilePicUrl || ""
    ),
    followers: Number(
      (user.edge_followed_by as Record<string, unknown>)?.count ||
        user.follower_count ||
        user.followerCount ||
        0
    ),
    following: Number(
      (user.edge_follow as Record<string, unknown>)?.count ||
        user.following_count ||
        user.followingCount ||
        0
    ),
    mediaCount: Number(
      (user.edge_owner_to_timeline_media as Record<string, unknown>)?.count ||
        user.media_count ||
        user.mediaCount ||
        0
    ),
  };

  return profile;
}

async function fetchInstagramPosts(username: string): Promise<InstagramPost[]> {
  const data = (await scFetch("/v2/instagram/user/posts", {
    handle: username,
  })) as Record<string, unknown>;

  const items = (data.posts || data.items || data.data || []) as Array<Record<string, unknown>>;

  return items.map((item) => {
    const productType = item.product_type as string | undefined;
    const isReel = productType === "clips" || item.is_reel === true;
    const mediaType = (item.media_type || item.type) as number | string | undefined;

    let type: InstagramPost["type"] = "IMAGE";
    if (mediaType === 2 || mediaType === "VIDEO") type = "VIDEO";
    if (mediaType === 8 || mediaType === "CAROUSEL_ALBUM") type = "CAROUSEL_ALBUM";

    const ts = item.taken_at_timestamp || item.taken_at || item.timestamp;
    const timestamp = typeof ts === "number" ? new Date(ts * 1000).toISOString() : String(ts || "");

    return {
      id: String(item.id || item.pk || ""),
      caption: String(
        (item.caption as Record<string, unknown>)?.text || item.caption || ""
      ),
      timestamp,
      type,
      isReel,
      likes: Number(item.like_count || item.likeCount || 0),
      comments: Number(item.comment_count || item.commentCount || 0),
      views: Number(item.play_count || item.video_view_count || item.views || 0) || undefined,
      permalink: String(item.permalink || (item.code ? `https://www.instagram.com/p/${item.code}/` : "")),
      thumbnailUrl: String(item.display_url || item.thumbnail_url || item.image_url || ""),
    };
  });
}

async function fetchInstagramReelsMentions(username: string): Promise<Mention[]> {
  const cutoff = Date.now() - THIRTY_DAYS_MS;
  const all: Mention[] = [];
  let cursor: string | undefined;

  while (true) {
    const params: Record<string, string> = { query: username };
    if (cursor) params.cursor = cursor;

    const data = (await scFetch("/v2/instagram/reels/search", params)) as Record<string, unknown>;
    const items = (data.reels || data.items || data.data || []) as Array<Record<string, unknown>>;

    if (items.length === 0) break;

    let pageHasOldItem = false;
    for (const item of items) {
      const ts = item.taken_at_timestamp || item.taken_at || item.timestamp;
      const postedMs = typeof ts === "number" ? ts * 1000 : Date.parse(String(ts || ""));
      if (!isFinite(postedMs)) continue;

      if (postedMs < cutoff) {
        pageHasOldItem = true;
        continue;
      }

      const userObj = (item.owner || item.user || {}) as Record<string, unknown>;
      all.push({
        id: String(item.id || item.pk || ""),
        source: "ig_reels",
        sourceUsername: String(userObj.username || ""),
        caption: String(
          (item.caption as Record<string, unknown>)?.text || item.caption || ""
        ),
        postedAt: new Date(postedMs).toISOString(),
        likes: Number(item.like_count || 0),
        comments: Number(item.comment_count || 0),
        views: Number(item.video_play_count || item.video_view_count || item.play_count || 0) || undefined,
        permalink: String(
          item.url || item.permalink ||
          (item.shortcode ? `https://www.instagram.com/reel/${item.shortcode}/` : "") ||
          (item.code ? `https://www.instagram.com/reel/${item.code}/` : "")
        ),
        thumbnailUrl: String(item.display_url || item.thumbnail_src || item.thumbnail_url || ""),
      });
    }

    // Stop if we've hit the 30-day boundary or there's no next page.
    cursor = (data.next_cursor || data.cursor || data.next_max_id) as string | undefined;
    if (!cursor || pageHasOldItem) break;
  }

  return all;
}

// ---------- TikTok ----------

async function fetchTikTokProfile(username: string): Promise<TikTokProfile> {
  // Use a loose `any` shape here because ScrapeCreators' TikTok response can
  // nest the user/stats inside `userInfo`, and the exact shape isn't tested live.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const data = (await scFetch("/v1/tiktok/profile", { handle: username })) as any;
  const userInfo = data.userInfo || {};
  const user = (data.user || userInfo.user || data.data || data) as Record<string, unknown>;
  const stats = (data.stats || userInfo.stats || data.data || {}) as Record<string, unknown>;

  return {
    platform: "tiktok",
    username: String(user.uniqueId || user.unique_id || username),
    displayName: String(user.nickname || user.uniqueId || username),
    bio: String(user.signature || ""),
    avatarUrl: String(user.avatarLarger || user.avatarMedium || user.avatarThumb || ""),
    followers: Number(stats.followerCount || stats.follower_count || 0),
    following: Number(stats.followingCount || stats.following_count || 0),
    isVerified: Boolean(user.verified),
    totalLikes: Number(stats.heartCount || stats.heart_count || 0),
    videoCount: Number(stats.videoCount || stats.video_count || 0),
  };
}

async function fetchTikTokVideos(username: string): Promise<TikTokVideo[]> {
  const data = (await scFetch("/v3/tiktok/profile/videos", {
    handle: username,
  })) as Record<string, unknown>;
  const items = (data.videos || data.items || data.aweme_list || []) as Array<Record<string, unknown>>;

  return items.map((v) => {
    const stats = (v.stats || v.statistics || {}) as Record<string, unknown>;
    const createTime = v.createTime || v.create_time;
    return {
      id: String(v.id || v.aweme_id || ""),
      description: String(v.desc || v.description || ""),
      createTime:
        typeof createTime === "number"
          ? new Date(createTime * 1000).toISOString()
          : String(createTime || ""),
      views: Number(stats.playCount || stats.play_count || 0),
      likes: Number(stats.diggCount || stats.digg_count || 0),
      comments: Number(stats.commentCount || stats.comment_count || 0),
      shares: Number(stats.shareCount || stats.share_count || 0),
      saves: Number(stats.collectCount || stats.collect_count || 0),
    };
  });
}

async function fetchTikTokKeywordMentions(username: string): Promise<Mention[]> {
  const cutoff = Date.now() - THIRTY_DAYS_MS;
  const all: Mention[] = [];
  let cursor: string | undefined;

  while (true) {
    const params: Record<string, string> = { query: username };
    if (cursor) params.cursor = cursor;

    const data = (await scFetch("/v1/tiktok/search/keyword", params)) as Record<string, unknown>;

    // ScrapeCreators wraps results in search_item_list[].aweme_info.
    // Flatten that structure, falling back to other common shapes.
    const rawItems = (data.search_item_list || data.videos || data.items || data.aweme_list || []) as Array<Record<string, unknown>>;
    const items = rawItems.map((entry) =>
      (entry.aweme_info || entry) as Record<string, unknown>
    );

    if (items.length === 0) break;

    let pageHasOldItem = false;
    for (const item of items) {
      const createTime = item.createTime || item.create_time;
      const postedMs =
        typeof createTime === "number"
          ? createTime * 1000
          : Date.parse(String(createTime || ""));
      if (!isFinite(postedMs)) continue;

      if (postedMs < cutoff) {
        pageHasOldItem = true;
        continue;
      }

      const author = (item.author || {}) as Record<string, unknown>;
      const stats = (item.stats || item.statistics || {}) as Record<string, unknown>;
      const authorUsername = String(author.unique_id || author.uniqueId || "");

      all.push({
        id: String(item.id || item.aweme_id || ""),
        source: "tt_keyword",
        sourceUsername: authorUsername,
        caption: String(item.desc || item.description || ""),
        postedAt: new Date(postedMs).toISOString(),
        likes: Number(stats.diggCount || stats.digg_count || 0),
        comments: Number(stats.commentCount || stats.comment_count || 0),
        views: Number(stats.playCount || stats.play_count || 0) || undefined,
        permalink: String(
          item.share_url ||
            (authorUsername && item.id
              ? `https://www.tiktok.com/@${authorUsername}/video/${item.id}`
              : "")
        ),
        thumbnailUrl: "",
      });
    }

    cursor = (data.cursor || data.next_cursor) as string | undefined;
    const hasMore = data.has_more;
    if (!cursor || pageHasOldItem || hasMore === false || hasMore === 0) break;
  }

  return all;
}

// ---------- Provider ----------

export const scrapeCreatorsProvider: DataProvider = {
  name: "scrapecreators",

  async getInstagramProfile(username) {
    if (isMockUsername(username)) return getMockInstagram();
    const [profile, posts] = await Promise.all([
      fetchInstagramProfile(username),
      fetchInstagramPosts(username),
    ]);
    return { profile, posts };
  },

  async getInstagramMentions(username) {
    if (isMockUsername(username)) return getMockInstagramMentions();
    return fetchInstagramReelsMentions(username);
  },

  async getTikTokProfile(username) {
    if (isMockUsername(username)) return getMockTikTok().profile;
    return fetchTikTokProfile(username);
  },

  async getTikTokVideos(username) {
    if (isMockUsername(username)) return getMockTikTok().videos;
    return fetchTikTokVideos(username);
  },

  async getTikTokMentions(username) {
    if (isMockUsername(username)) return getMockTikTokMentions();
    return fetchTikTokKeywordMentions(username);
  },
};
