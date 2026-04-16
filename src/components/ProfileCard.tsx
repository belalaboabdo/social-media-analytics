import { useState } from "react";
import { ProfileData, InstagramProfile, TikTokProfile, DataSource } from "@/lib/types";

function formatNumber(n: number): string {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + "M";
  if (n >= 1_000) return (n / 1_000).toFixed(1) + "K";
  return n.toString();
}

function relativeTime(iso: string): string {
  const now = Date.now();
  const then = new Date(iso).getTime();
  const diffSec = Math.max(0, Math.round((now - then) / 1000));
  if (diffSec < 60) return "just now";
  const diffMin = Math.round(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.round(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.round(diffHr / 24);
  if (diffDay < 30) return `${diffDay}d ago`;
  const diffMo = Math.round(diffDay / 30);
  return `${diffMo}mo ago`;
}

function SourceBadge({ source, lastFetchedAt }: { source: DataSource; lastFetchedAt: string }) {
  const rel = relativeTime(lastFetchedAt);
  if (source === "live") {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400">
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
        Live · updated {rel}
      </span>
    );
  }
  if (source === "cache") {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400">
        <span className="w-1.5 h-1.5 rounded-full bg-gray-400" />
        Cached · updated {rel}
      </span>
    );
  }
  // stale
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-amber-700 dark:text-amber-400">
      <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
      API unavailable · showing data from {rel}
    </span>
  );
}

export default function ProfileCard({
  profile,
  source,
  lastFetchedAt,
}: {
  profile: ProfileData;
  source?: DataSource;
  lastFetchedAt?: string;
}) {
  const isInstagram = profile.platform === "instagram";
  const isTikTok = profile.platform === "tiktok";

  return (
    <div className="bg-white dark:bg-gray-800 rounded-2xl p-6 shadow-sm border border-gray-100 dark:border-gray-700">
      <div className="flex items-center gap-4">
        <Avatar url={profile.avatarUrl} name={profile.displayName} />

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-bold truncate">{profile.displayName}</h2>
            {isTikTok && (profile as TikTokProfile).isVerified && (
              <span className="text-blue-500 text-sm">Verified</span>
            )}
          </div>
          <p className="text-gray-500 dark:text-gray-400">
            @{profile.username}
          </p>
          <div className="mt-1 flex items-center gap-3 flex-wrap">
            <span className="inline-block px-2 py-0.5 rounded text-xs font-medium bg-gray-100 dark:bg-gray-700 capitalize">
              {profile.platform}
            </span>
            {source && lastFetchedAt && (
              <SourceBadge source={source} lastFetchedAt={lastFetchedAt} />
            )}
          </div>
        </div>
      </div>

      {profile.bio && (
        <p className="mt-4 text-sm text-gray-600 dark:text-gray-300 line-clamp-3">
          {profile.bio}
        </p>
      )}

      <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-4 text-center">
        <Stat label="Followers" value={formatNumber(profile.followers)} />
        {profile.following !== undefined && (
          <Stat label="Following" value={formatNumber(profile.following)} />
        )}
        {isInstagram && (
          <Stat label="Posts" value={formatNumber((profile as InstagramProfile).mediaCount)} />
        )}
        {isTikTok && (
          <>
            <Stat label="Videos" value={formatNumber((profile as TikTokProfile).videoCount)} />
            <Stat label="Total Likes" value={formatNumber((profile as TikTokProfile).totalLikes)} />
          </>
        )}
      </div>
    </div>
  );
}

function Avatar({ url, name }: { url: string; name: string }) {
  const [failed, setFailed] = useState(false);

  if (url && !failed) {
    return (
      <img
        src={url}
        alt={name}
        className="w-16 h-16 rounded-full object-cover"
        onError={() => setFailed(true)}
      />
    );
  }

  return (
    <div className="w-16 h-16 rounded-full bg-gray-200 dark:bg-gray-600 flex items-center justify-center text-2xl font-bold text-gray-400">
      {name.charAt(0).toUpperCase()}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-lg font-bold">{value}</p>
      <p className="text-xs text-gray-500 dark:text-gray-400">{label}</p>
    </div>
  );
}
