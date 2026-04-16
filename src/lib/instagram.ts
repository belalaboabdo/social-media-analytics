import { InstagramProfile, InstagramPost } from "./types";
import { isMockUsername, getMockInstagram } from "./mock";

const BASE_URL = "https://ensembledata.com/apis";

function getToken(): string {
  const token = process.env.ENSEMBLE_DATA_TOKEN;
  if (!token) throw new Error("ENSEMBLE_DATA_TOKEN is not configured");
  return token;
}

export async function getInstagramUser(
  username: string
): Promise<{ profile: InstagramProfile; posts: InstagramPost[] }> {
  if (isMockUsername(username)) {
    return getMockInstagram();
  }

  const params = new URLSearchParams({
    username,
    token: getToken(),
  });

  const res = await fetch(`${BASE_URL}/instagram/user/detailed-info?${params}`);

  if (!res.ok) {
    const status = res.status;
    if (status === 404) throw new Error("USER_NOT_FOUND");
    if (status === 495) throw new Error("RATE_LIMITED");
    throw new Error(`API_ERROR:${status}`);
  }

  const json = await res.json();
  const data = json.data;

  if (!data) throw new Error("USER_NOT_FOUND");

  const profile: InstagramProfile = {
    platform: "instagram",
    username: data.username || username,
    displayName: data.full_name || username,
    bio: data.biography || "",
    avatarUrl: data.profile_pic_url_hd || data.profile_pic_url || "",
    followers: data.edge_followed_by?.count || 0,
    following: data.edge_follow?.count || 0,
    mediaCount: data.edge_owner_to_timeline_media?.count || 0,
  };

  const edges = data.edge_owner_to_timeline_media?.edges || [];
  const posts: InstagramPost[] = edges.map((edge: Record<string, unknown>) => {
    const node = (edge.node || edge) as Record<string, unknown>;

    const likeCount =
      Number((node.edge_media_preview_like as Record<string, unknown>)?.count) ||
      Number(node.like_count) ||
      0;
    const commentCount =
      Number((node.edge_media_to_comment as Record<string, unknown>)?.count) ||
      Number(node.comment_count) ||
      0;

    let caption = "";
    const captionEdges = (node.edge_media_to_caption as Record<string, unknown>)?.edges;
    if (Array.isArray(captionEdges) && captionEdges.length > 0) {
      caption = String((captionEdges[0] as Record<string, unknown>)?.node &&
        ((captionEdges[0] as Record<string, unknown>).node as Record<string, unknown>)?.text || "");
    }

    const timestamp = node.taken_at_timestamp;
    const typename = node.__typename as string;
    const productType = node.product_type as string | undefined;

    let type: "IMAGE" | "VIDEO" | "CAROUSEL_ALBUM" = "IMAGE";
    if (typename === "GraphVideo") type = "VIDEO";
    if (typename === "GraphSidecar") type = "CAROUSEL_ALBUM";

    const isReel = productType === "clips";

    const viewCount =
      Number(node.video_view_count) ||
      Number(node.video_play_count) ||
      Number(node.play_count) ||
      undefined;

    return {
      id: String(node.id || ""),
      caption,
      timestamp: typeof timestamp === "number"
        ? new Date(timestamp * 1000).toISOString()
        : "",
      type,
      isReel,
      likes: likeCount,
      comments: commentCount,
      views: viewCount,
      permalink: node.shortcode
        ? `https://www.instagram.com/p/${node.shortcode}/`
        : "",
      thumbnailUrl: String(node.display_url || node.thumbnail_src || ""),
    };
  });

  return { profile, posts };
}
