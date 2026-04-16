import { NextRequest, NextResponse } from "next/server";
import { calcInstagramMetrics, calcInstagramBreakdown } from "@/lib/metrics";
import { aggregateOrganicContent } from "@/lib/mentions";
import { rateProfile } from "@/lib/rating";
import { ApiErrorResponse, ProfileAnalytics } from "@/lib/types";
import { getCachedAnalytics, persistAnalytics } from "@/lib/db/repository";
import { isMockUsername } from "@/lib/mock";
import { getProvider } from "@/lib/providers";

const USERNAME_RE = /^[a-zA-Z0-9_.]{1,30}$/;
const CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

export async function GET(request: NextRequest) {
  const username = request.nextUrl.searchParams.get("username")?.trim();

  if (!username || !USERNAME_RE.test(username)) {
    return NextResponse.json<ApiErrorResponse>(
      { error: "Username is required and must be valid", code: "INVALID_INPUT", platform: "instagram" },
      { status: 400 }
    );
  }

  const isMock = isMockUsername(username);
  const provider = getProvider();

  // 1. Try cache first (within TTL). Skip for mock.
  let cached: Awaited<ReturnType<typeof getCachedAnalytics>> = null;
  if (!isMock) {
    cached = await getCachedAnalytics("instagram", username);
    if (cached && Date.now() - cached.lastFetchedAt.getTime() < CACHE_TTL_MS) {
      return NextResponse.json(cached.data);
    }
  }

  // 2. Cache miss (or stale) — fetch live in parallel.
  try {
    const [{ profile, posts }, mentionList] = await Promise.all([
      provider.getInstagramProfile(username),
      provider.getInstagramMentions(username),
    ]);

    // Backfill empty mention permalinks from posts (the reels search
    // endpoint sometimes omits URLs for posts we already fetched).
    const postPermalinks = new Map(
      posts.filter((p) => p.permalink).map((p) => [p.id.split("_")[0], p.permalink])
    );
    for (const m of mentionList) {
      if (!m.permalink) m.permalink = postPermalinks.get(m.id) || "";
    }

    const metrics = calcInstagramMetrics(posts, profile.followers);
    const breakdown = calcInstagramBreakdown(posts, profile.followers);
    const organicContent = aggregateOrganicContent(mentionList);
    const rating = rateProfile({
      platform: "instagram",
      profile,
      metrics,
      posts,
      organicContent,
    });

    const now = new Date();
    const result: ProfileAnalytics = {
      profile,
      metrics,
      recentPosts: posts,
      breakdown,
      rating,
      organicContent,
      source: "live",
      lastFetchedAt: now.toISOString(),
    };

    if (!isMock) {
      try {
        await persistAnalytics({
          platform: "instagram",
          profile,
          posts,
          mentions: mentionList,
          organicContent,
          metrics,
          rating,
        });
      } catch (dbErr) {
        console.error("Instagram persist error:", dbErr);
      }
    }

    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";

    if (message === "USER_NOT_FOUND") {
      return NextResponse.json<ApiErrorResponse>(
        { error: "Instagram user not found", code: "USER_NOT_FOUND", platform: "instagram" },
        { status: 404 }
      );
    }

    // 3. API failed — fall back to stale cache if we have anything.
    if (cached) {
      return NextResponse.json({
        ...cached.data,
        source: "stale",
      });
    }

    if (message === "RATE_LIMITED") {
      return NextResponse.json<ApiErrorResponse>(
        { error: "Too many requests, please try again later", code: "RATE_LIMITED", platform: "instagram" },
        { status: 429 }
      );
    }
    console.error("Instagram API error:", message, { username });
    return NextResponse.json<ApiErrorResponse>(
      { error: "The Instagram API is temporarily unavailable", code: "API_ERROR", platform: "instagram" },
      { status: 502 }
    );
  }
}
