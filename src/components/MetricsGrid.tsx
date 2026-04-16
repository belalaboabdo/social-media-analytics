import { Metrics, Platform } from "@/lib/types";

function formatValue(value: number, suffix = ""): string {
  if (value >= 1_000_000) return (value / 1_000_000).toFixed(1) + "M" + suffix;
  if (value >= 1_000) return (value / 1_000).toFixed(1) + "K" + suffix;
  return value.toString() + suffix;
}

export default function MetricsGrid({
  metrics,
  platform,
}: {
  metrics: Metrics;
  platform: Platform;
}) {
  const cards: { label: string; value: string }[] = [
    { label: "Avg Likes / Post", value: formatValue(metrics.avgLikesPerPost) },
    { label: "Avg Comments / Post", value: formatValue(metrics.avgCommentsPerPost) },
    { label: "Engagement Rate", value: metrics.engagementRate + "%" },
    { label: "Posting Frequency", value: metrics.postingFrequency + " / week" },
  ];

  if (metrics.avgViewsPerPost !== undefined && metrics.avgViewsPerPost > 0) {
    cards.splice(0, 0, {
      label: platform === "tiktok" ? "Avg Views / Video" : "Avg Views / Post",
      value: formatValue(metrics.avgViewsPerPost),
    });
  }

  if (platform === "tiktok") {
    if (metrics.avgSharesPerPost !== undefined) {
      cards.push({
        label: "Avg Shares / Video",
        value: formatValue(metrics.avgSharesPerPost),
      });
    }
    if (metrics.avgSavesPerPost !== undefined) {
      cards.push({
        label: "Avg Saves / Video",
        value: formatValue(metrics.avgSavesPerPost),
      });
    }
  }

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
      {cards.map((card) => (
        <div
          key={card.label}
          className="bg-white dark:bg-gray-800 rounded-xl p-4 shadow-sm border border-gray-100 dark:border-gray-700 text-center"
        >
          <p className="text-2xl font-bold">{card.value}</p>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">{card.label}</p>
        </div>
      ))}
    </div>
  );
}
