# Social Media Analytics

A Next.js app that fetches public Instagram and TikTok profile data via [EnsembleData](https://ensembledata.com/) and produces engagement metrics, a normalized account rating, and a downloadable PDF report.

## Getting Started

```bash
# 1. Install
npm install

# 2. Configure
cp .env.example .env.local
# then edit .env.local and set ENSEMBLE_DATA_TOKEN
# DATABASE_URL is optional — see "Database setup" below

# 3. Run
npm run dev
```

Open http://localhost:3000 and search any public Instagram or TikTok username.

## Database setup (optional)

The app works fully without a database — leave `DATABASE_URL` blank in `.env.local` and it behaves as a thin wrapper around EnsembleData.

Configuring a database adds three things:

1. **24-hour cache** — repeat lookups within 24h serve from the DB without consuming EnsembleData quota.
2. **Historical snapshots** — one row per profile per day capturing followers, engagement rate, rating, etc., so you can see how an account changes over time.
3. **Stale fallback** — if the EnsembleData API is unavailable (quota exhausted, network error), the app serves the most recent cached data with a clear "API unavailable" indicator instead of failing.

### Setup steps

1. Create a free [Neon](https://neon.tech/) project. The free tier (0.5 GB storage, 190 compute hours/month) is more than enough for personal use.
2. From the Neon dashboard, copy the connection string (it looks like `postgresql://user:pass@host/dbname?sslmode=require`).
3. Paste it into `.env.local` as `DATABASE_URL=...`.
4. Push the schema to your database:
   ```bash
   npm run db:push
   ```
5. (Optional) Open Drizzle Studio to inspect the database:
   ```bash
   npm run db:studio
   ```

That's it. The next time you search a profile, you'll see "Live · updated just now" under the username. Search the same profile again within 24h and the badge will say "Cached · updated 2m ago" — no API call was made.

### Schema

Three tables, defined in `src/lib/db/schema.ts`:

- **`profiles`** — current state of every profile we've fetched (one row per platform+username)
- **`posts`** — current state of every post we've fetched (upserted in place)
- **`profile_snapshots`** — one row per profile per day, capturing key metrics for historical tracking

## Data providers

The app supports two third-party data providers behind a single abstraction (`src/lib/providers/`). The active provider is selected via the `DATA_PROVIDER` env var.

### ScrapeCreators (default)

`DATA_PROVIDER=scrapecreators` — uses [ScrapeCreators](https://scrapecreators.com/) for both Instagram and TikTok. Requires `SCRAPECREATORS_API_KEY`. Free trial includes 100 credits that never expire; paid Freelance tier is $47 for 25,000 credits.

**Endpoints used:**

| Purpose | Endpoint |
|---|---|
| IG profile | `GET /v1/instagram/profile` |
| IG posts | `GET /v2/instagram/user/posts` |
| IG mentions (reels only) | `GET /v2/instagram/reels/search` |
| TT profile | `GET /v1/tiktok/profile` |
| TT videos | `GET /v3/tiktok/profile/videos` |
| TT mentions (keyword) | `GET /v1/tiktok/search/keyword` |

**Cost estimate:** ~1 credit per request. A full fresh search (profile + posts + paginated 30-day mention crawl on both platforms) costs roughly 6–10 credits depending on how many mentions exist. Cache hits cost 0 credits.

**Limitation:** ScrapeCreators only supports IG mention discovery via reels search. Photo tags and feed-post mentions are not available — only reels with the username in the caption.

### EnsembleData (fallback)

`DATA_PROVIDER=ensembledata` — uses [EnsembleData](https://ensembledata.com/). Requires `ENSEMBLE_DATA_TOKEN`. Free trial gives 50 units/day; paid plans start at $100/month.

In this provider, mention methods return empty arrays — organic content tracking is not implemented for the EnsembleData backend in the current version.

### Mock username

To test the UI without consuming any third-party credits, search the username **`demo_creator`**. It bypasses both providers and returns canned data (defined in `src/lib/mock.ts`), including mock organic mentions.

## Features

- Profile lookup for Instagram and TikTok
- Engagement metrics: avg likes/comments, engagement rate, posting frequency
- Instagram: separate breakdowns for **Reels** vs **Posts** (Reels include view counts)
- TikTok: views, shares, and **saves** per video
- **Organic content tracking** — fetches organic content created by *other* accounts (mentions, tags) in the last 30 days, factored into the rating
- Per-platform **account rating** with 5 sub-score breakdown (see below)
- One-click **PDF report** combining both platforms
- **Optional persistence layer** (Postgres + Drizzle) — caches lookups for 24h, captures daily historical snapshots, and falls back to cached data when the upstream API is unavailable

## Rating System

Each platform is rated independently on a 0–100 scale with a letter grade. There is no cross-platform averaging — Instagram and TikTok expose different signals and use different engagement-rate denominators, so a single combined number would be misleading.

### Score components

| Sub-score | Weight | What it measures |
|---|---|---|
| **Engagement** | 35% | Engagement rate, scored against benchmarks for the account's follower tier |
| **Consistency** | 15% | Posting frequency — ideal band is 2–5 posts/week |
| **Reach** | 15% | Average views (or likes-per-follower as fallback) relative to follower count |
| **Conversation** | 15% | Comment-to-like ratio — measures how actively the audience responds |
| **Organic Content** | 20% | Volume of organic content (mentions, tags, keyword matches) created by other accounts in the last 30 days, scored against follower-tier benchmarks |

Each sub-score is computed on a 0–100 scale. The final score is the weighted sum, then mapped to a letter grade.

### Engagement rate definitions (platform-specific)

The two platforms expose different metrics, so engagement rate is calculated differently for each:

- **Instagram**: `(avg likes + avg comments) / followers × 100`
  Followers-based ("ER by followers"). Instagram does not expose view counts for non-Reel content publicly, and saves are private.
- **TikTok**: `(avg likes + avg comments + avg shares) / avg views × 100`
  Views-based ("ER by reach"). Includes shares because TikTok exposes them.

These are not directly comparable as raw numbers — that's why the rating system normalizes each against platform-appropriate benchmarks before scoring.

### Engagement benchmarks

**Instagram** (varies by follower tier — engagement rates naturally drop as accounts grow):

| Follower tier | Excellent (100) | Good (75) | Average (50) | Weak (25) |
|---|---|---|---|---|
| < 1K | 8% | 5% | 3% | 1% |
| 1K – 10K | 5% | 3% | 1.5% | 0.5% |
| 10K – 100K | 3% | 1.8% | 1% | 0.3% |
| 100K – 1M | 2% | 1.2% | 0.6% | 0.2% |
| 1M+ | 1% | 0.6% | 0.3% | 0.1% |

**TikTok** (views-based, less tier-dependent):

| Excellent (100) | Good (75) | Average (50) | Weak (25) |
|---|---|---|---|
| 9% | 6% | 4% | 2% |

Values between band anchors are linearly interpolated.

### Organic Content benchmarks

Volume of organic mentions in the last 30 days, by follower tier:

| Followers | Excellent (100) | Good (75) | Average (50) | Weak (25) |
|---|---|---|---|---|
| <1K | 20 | 10 | 5 | 1 |
| 1K – 10K | 40 | 20 | 8 | 2 |
| 10K – 100K | 100 | 50 | 20 | 5 |
| 100K – 1M | 500 | 200 | 80 | 20 |
| 1M+ | 2000 | 800 | 300 | 80 |

These benchmarks are intentionally rough — they'll get tuned once we have real data from a few accounts. Defined in `src/lib/rating.ts`.

### Other sub-score scoring

- **Consistency**: 2–5 posts/week scores 100. Falls off below (1/week → 60) and above (14/week → 60). Zero activity scores 0; over-posting (>14/week) is capped at 50 since it usually signals automation at the expense of quality.
- **Reach**: ratio of avg views (or fallback signal) to followers. Anchors: 0.1 → 25, 0.3 → 50, 0.7 → 75, 1.5+ → 100.
- **Conversation**: comments-to-likes ratio. Healthy band is 1%–5% (scores 100). Below 1% indicates a passive audience; above 10% often indicates controversy or bot activity (capped at 60).

### Grade bands

| Grade | Score |
|---|---|
| A+ | 90–100 |
| A | 80–89 |
| B | 70–79 |
| C | 60–69 |
| D | 50–59 |
| F | < 50 |

### Notes and caveats

- **Instagram saves are not available.** They're a private metric only exposed via the official Instagram Graph API to authenticated account owners. We do not collect or display them.
- **Instagram view counts** are only present for Reels (and some video posts). Regular feed posts and carousels have no public view count.
- The rating is a heuristic — useful for quick comparison and trend-spotting, not a definitive measure of account quality. Benchmark tables are derived from publicly cited industry averages and can be tuned in `src/lib/rating.ts`.

## Project structure

```
src/
├── app/
│   ├── api/
│   │   ├── instagram/route.ts   # IG profile + metrics + rating
│   │   └── tiktok/route.ts      # TikTok profile + metrics + rating
│   ├── results/page.tsx          # Results page (with PDF download)
│   └── page.tsx                  # Search landing
├── components/
│   ├── DownloadPdfButton.tsx
│   ├── MetricsGrid.tsx
│   ├── PostsTable.tsx
│   ├── ProfileCard.tsx
│   ├── RatingCard.tsx
│   └── SearchBar.tsx
└── lib/
    ├── instagram.ts              # EnsembleData IG client
    ├── tiktok.ts                 # EnsembleData TikTok client
    ├── metrics.ts                # Engagement metric calculations
    ├── rating.ts                 # Rating system (see above)
    ├── types.ts
    └── pdf/Report.tsx            # @react-pdf/renderer report layout
```
