import { InstagramPost, TikTokVideo, Platform } from "@/lib/types";

function formatNumber(n: number): string {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + "M";
  if (n >= 1_000) return (n / 1_000).toFixed(1) + "K";
  return n.toString();
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export default function PostsTable({
  posts,
  platform,
}: {
  posts: InstagramPost[] | TikTokVideo[];
  platform: Platform;
}) {
  if (posts.length === 0) {
    return (
      <p className="text-gray-500 dark:text-gray-400 text-center py-8">
        No recent posts found.
      </p>
    );
  }

  if (platform === "tiktok") {
    const videos = posts as TikTokVideo[];
    return (
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-200 dark:border-gray-700 text-left text-gray-500 dark:text-gray-400">
              <th className="pb-2 pr-4">Description</th>
              <th className="pb-2 pr-4 text-right">Views</th>
              <th className="pb-2 pr-4 text-right">Likes</th>
              <th className="pb-2 pr-4 text-right">Comments</th>
              <th className="pb-2 pr-4 text-right">Shares</th>
              <th className="pb-2 pr-4 text-right">Saves</th>
              <th className="pb-2 text-right">Date</th>
            </tr>
          </thead>
          <tbody>
            {videos.map((v) => (
              <tr
                key={v.id}
                className="border-b border-gray-100 dark:border-gray-700/50"
              >
                <td className="py-2 pr-4 max-w-xs truncate">
                  {v.description || "(no description)"}
                </td>
                <td className="py-2 pr-4 text-right font-medium">{formatNumber(v.views)}</td>
                <td className="py-2 pr-4 text-right">{formatNumber(v.likes)}</td>
                <td className="py-2 pr-4 text-right">{formatNumber(v.comments)}</td>
                <td className="py-2 pr-4 text-right">{formatNumber(v.shares)}</td>
                <td className="py-2 pr-4 text-right">{formatNumber(v.saves || 0)}</td>
                <td className="py-2 text-right text-gray-500">{formatDate(v.createTime)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  const igPosts = posts as InstagramPost[];
  const showViews = igPosts.some((p) => typeof p.views === "number" && p.views > 0);
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-gray-200 dark:border-gray-700 text-left text-gray-500 dark:text-gray-400">
            <th className="pb-2 pr-4">Caption</th>
            <th className="pb-2 pr-4 text-right">Type</th>
            {showViews && <th className="pb-2 pr-4 text-right">Views</th>}
            <th className="pb-2 pr-4 text-right">Likes</th>
            <th className="pb-2 pr-4 text-right">Comments</th>
            <th className="pb-2 text-right">Date</th>
          </tr>
        </thead>
        <tbody>
          {igPosts.map((p) => (
            <tr
              key={p.id}
              className="border-b border-gray-100 dark:border-gray-700/50"
            >
              <td className="py-2 pr-4 max-w-xs truncate">
                <a
                  href={p.permalink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:underline"
                >
                  {p.caption || "(no caption)"}
                </a>
              </td>
              <td className="py-2 pr-4 text-right text-xs">
                {p.isReel
                  ? "Reel"
                  : p.type === "CAROUSEL_ALBUM"
                    ? "Carousel"
                    : p.type === "VIDEO"
                      ? "Video"
                      : "Image"}
              </td>
              {showViews && (
                <td className="py-2 pr-4 text-right">
                  {p.views ? formatNumber(p.views) : "—"}
                </td>
              )}
              <td className="py-2 pr-4 text-right">{formatNumber(p.likes)}</td>
              <td className="py-2 pr-4 text-right">{formatNumber(p.comments)}</td>
              <td className="py-2 text-right text-gray-500">{formatDate(p.timestamp)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
