"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useState, useCallback, Suspense } from "react";
import { ProfileAnalytics, ApiErrorResponse, Platform } from "@/lib/types";
import SearchBar from "@/components/SearchBar";
import ProfileCard from "@/components/ProfileCard";
import MetricsGrid from "@/components/MetricsGrid";
import PostsTable from "@/components/PostsTable";
import RatingCard from "@/components/RatingCard";
import MentionsCard from "@/components/MentionsCard";
import ErrorAlert from "@/components/ErrorAlert";
import LoadingSpinner from "@/components/LoadingSpinner";
import DownloadPdfButton from "@/components/DownloadPdfButton";

interface PlatformState {
  loading: boolean;
  data: ProfileAnalytics | null;
  error: string | null;
  errorCode: string | null;
}

function ResultsContent() {
  const searchParams = useSearchParams();
  const username = searchParams.get("username") || "";
  const platformParam = searchParams.get("platform") || "both";

  const [instagram, setInstagram] = useState<PlatformState>({
    loading: false,
    data: null,
    error: null,
    errorCode: null,
  });
  const [tiktok, setTiktok] = useState<PlatformState>({
    loading: false,
    data: null,
    error: null,
    errorCode: null,
  });

  const fetchPlatform = useCallback(
    async (platform: Platform, setState: typeof setInstagram) => {
      setState({ loading: true, data: null, error: null, errorCode: null });
      try {
        const res = await fetch(
          `/api/${platform}?username=${encodeURIComponent(username)}`
        );
        if (!res.ok) {
          const body: ApiErrorResponse = await res.json();
          setState({ loading: false, data: null, error: body.error, errorCode: body.code });
          return;
        }
        const data: ProfileAnalytics = await res.json();
        setState({ loading: false, data, error: null, errorCode: null });
      } catch {
        setState({
          loading: false,
          data: null,
          error: "Failed to connect to the server",
          errorCode: null,
        });
      }
    },
    [username]
  );

  useEffect(() => {
    if (!username) return;
    if (platformParam === "instagram" || platformParam === "both") {
      fetchPlatform("instagram", setInstagram);
    }
    if (platformParam === "tiktok" || platformParam === "both") {
      fetchPlatform("tiktok", setTiktok);
    }
  }, [username, platformParam, fetchPlatform]);

  if (!username) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4">
        <p className="text-gray-500">No username provided.</p>
      </div>
    );
  }

  const showInstagram = platformParam === "instagram" || platformParam === "both";
  const showTiktok = platformParam === "tiktok" || platformParam === "both";

  return (
    <div className="min-h-screen px-4 py-8 max-w-5xl mx-auto">
      <div className="mb-8">
        <SearchBar
          defaultUsername={username}
          defaultPlatform={platformParam as Platform | "both"}
        />
      </div>

      <div className="mb-6 flex justify-end">
        <DownloadPdfButton
          username={username}
          instagram={showInstagram ? instagram.data : null}
          tiktok={showTiktok ? tiktok.data : null}
        />
      </div>

      <div className="space-y-10">
        {showInstagram && (
          <PlatformSection
            label="Instagram"
            state={instagram}
            platform="instagram"
            isBothMode={platformParam === "both"}
            onRetry={() => fetchPlatform("instagram", setInstagram)}
          />
        )}

        {showTiktok && (
          <PlatformSection
            label="TikTok"
            state={tiktok}
            platform="tiktok"
            isBothMode={platformParam === "both"}
            onRetry={() => fetchPlatform("tiktok", setTiktok)}
          />
        )}
      </div>
    </div>
  );
}

function PlatformSection({
  label,
  state,
  platform,
  isBothMode,
  onRetry,
}: {
  label: string;
  state: PlatformState;
  platform: Platform;
  isBothMode: boolean;
  onRetry: () => void;
}) {
  const isNotFound = state.errorCode === "USER_NOT_FOUND";

  return (
    <section>
      <h2 className="text-2xl font-bold mb-4">{label}</h2>

      {state.loading && <LoadingSpinner label={`Fetching ${label} data...`} />}

      {state.error && isNotFound && isBothMode ? (
        <div className="bg-gray-50 dark:bg-gray-800/50 border border-gray-200 dark:border-gray-700 rounded-xl p-4 flex items-start gap-3">
          <span className="text-gray-400 text-lg leading-none">i</span>
          <p className="text-sm text-gray-600 dark:text-gray-400">
            No {label} account found for this username. Usernames often differ between platforms.
          </p>
        </div>
      ) : state.error ? (
        <ErrorAlert message={state.error} onRetry={onRetry} />
      ) : null}

      {state.data && (
        <div className="space-y-6">
          <ProfileCard
            profile={state.data.profile}
            source={state.data.source}
            lastFetchedAt={state.data.lastFetchedAt}
          />
          <RatingCard rating={state.data.rating} />
          <MentionsCard organicContent={state.data.organicContent} />
          <MetricsGrid metrics={state.data.metrics} platform={platform} />

          {platform === "instagram" && state.data.breakdown ? (
            <>
              {state.data.breakdown.reels.posts.length > 0 && (
                <div>
                  <h3 className="text-lg font-semibold mb-3">
                    Reels{" "}
                    <span className="text-sm font-normal text-gray-500">
                      ({state.data.breakdown.reels.posts.length})
                    </span>
                  </h3>
                  <div className="mb-3">
                    <MetricsGrid
                      metrics={state.data.breakdown.reels.metrics}
                      platform="instagram"
                    />
                  </div>
                  <div className="bg-white dark:bg-gray-800 rounded-xl p-4 shadow-sm border border-gray-100 dark:border-gray-700">
                    <PostsTable
                      posts={state.data.breakdown.reels.posts}
                      platform="instagram"
                    />
                  </div>
                </div>
              )}

              {state.data.breakdown.posts.posts.length > 0 && (
                <div>
                  <h3 className="text-lg font-semibold mb-3">
                    Posts{" "}
                    <span className="text-sm font-normal text-gray-500">
                      ({state.data.breakdown.posts.posts.length})
                    </span>
                  </h3>
                  <div className="mb-3">
                    <MetricsGrid
                      metrics={state.data.breakdown.posts.metrics}
                      platform="instagram"
                    />
                  </div>
                  <div className="bg-white dark:bg-gray-800 rounded-xl p-4 shadow-sm border border-gray-100 dark:border-gray-700">
                    <PostsTable
                      posts={state.data.breakdown.posts.posts}
                      platform="instagram"
                    />
                  </div>
                </div>
              )}
            </>
          ) : (
            <div>
              <h3 className="text-lg font-semibold mb-3">Recent Posts</h3>
              <div className="bg-white dark:bg-gray-800 rounded-xl p-4 shadow-sm border border-gray-100 dark:border-gray-700">
                <PostsTable posts={state.data.recentPosts} platform={platform} />
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

export default function ResultsPage() {
  return (
    <Suspense fallback={<LoadingSpinner label="Loading..." />}>
      <ResultsContent />
    </Suspense>
  );
}
