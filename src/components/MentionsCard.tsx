import { OrganicContentMetrics } from "@/lib/types";

function formatNumber(n: number): string {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + "M";
  if (n >= 1_000) return (n / 1_000).toFixed(1) + "K";
  return n.toString();
}

function relativeTime(iso: string): string {
  if (!iso) return "";
  const diffMs = Date.now() - new Date(iso).getTime();
  if (diffMs < 0) return "just now";
  const diffDay = Math.round(diffMs / (1000 * 60 * 60 * 24));
  if (diffDay === 0) return "today";
  if (diffDay === 1) return "1d ago";
  if (diffDay < 30) return `${diffDay}d ago`;
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export default function MentionsCard({
  organicContent,
}: {
  organicContent: OrganicContentMetrics;
}) {
  const { count, totalLikes, totalComments, totalViews, uniqueAuthors, recentMentions } = organicContent;

  return (
    <div className="bg-white dark:bg-gray-800 rounded-2xl p-6 shadow-sm border border-gray-100 dark:border-gray-700">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="text-lg font-semibold">Organic Content</h3>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            Organic content created by other accounts in the last 30 days
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 mb-5">
        <Stat label="Mentions" value={formatNumber(count)} />
        <Stat label="Unique Creators" value={formatNumber(uniqueAuthors)} />
        <Stat label="Total Views" value={formatNumber(totalViews)} />
        <Stat label="Total Likes" value={formatNumber(totalLikes)} />
        <Stat label="Total Comments" value={formatNumber(totalComments)} />
      </div>

      {recentMentions.length === 0 ? (
        <p className="text-sm text-gray-500 dark:text-gray-400 text-center py-4">
          No organic mentions detected.
        </p>
      ) : (
        <div>
          <p className="text-xs text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-2">
            Recent mentions
          </p>
          <ul className="space-y-2">
            {recentMentions.map((m) => (
              <li
                key={`${m.source}-${m.id}`}
                className="flex items-start gap-3 text-sm border-b border-gray-100 dark:border-gray-700/50 last:border-b-0 pb-2 last:pb-0"
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400 mb-0.5">
                    <span className="font-medium text-gray-700 dark:text-gray-300">
                      @{m.sourceUsername || "unknown"}
                    </span>
                    <span>·</span>
                    <span>{relativeTime(m.postedAt)}</span>
                    <span>·</span>
                    <span className="px-1.5 py-0.5 rounded bg-gray-100 dark:bg-gray-700 text-[10px]">
                      {m.source === "ig_reels" ? "IG Reel" : "TikTok"}
                    </span>
                  </div>
                  {(() => {
                    const link =
                      m.permalink ||
                      (m.source === "ig_reels" && m.sourceUsername
                        ? `https://www.instagram.com/${m.sourceUsername}/`
                        : m.source === "tt_keyword" && m.sourceUsername
                          ? `https://www.tiktok.com/@${m.sourceUsername}`
                          : "");
                    return link ? (
                      <a
                        href={link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="hover:underline truncate block"
                      >
                        {m.caption || "(no caption)"}
                      </a>
                    ) : (
                      <p className="truncate">{m.caption || "(no caption)"}</p>
                    );
                  })()}
                </div>
                <div className="text-right text-xs text-gray-500 dark:text-gray-400 shrink-0">
                  {m.views != null && m.views > 0 && <div>▶ {formatNumber(m.views)}</div>}
                  <div>♥ {formatNumber(m.likes)}</div>
                  <div>💬 {formatNumber(m.comments)}</div>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-gray-50 dark:bg-gray-900/50 rounded-lg p-3 text-center">
      <p className="text-xl font-bold">{value}</p>
      <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{label}</p>
    </div>
  );
}
