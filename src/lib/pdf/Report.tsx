import {
  Document,
  Page,
  Text,
  View,
  StyleSheet,
} from "@react-pdf/renderer";
import { ProfileAnalytics, Metrics, Rating, OrganicContentMetrics } from "@/lib/types";

const styles = StyleSheet.create({
  page: { padding: 40, fontSize: 10, fontFamily: "Helvetica", color: "#1f2937" },
  h1: { fontSize: 22, fontWeight: 700, marginBottom: 4 },
  subtle: { color: "#6b7280", fontSize: 10, marginBottom: 16 },
  platformBlock: { marginBottom: 24 },
  h2: {
    fontSize: 16,
    fontWeight: 700,
    borderBottom: "1pt solid #e5e7eb",
    paddingBottom: 4,
    marginBottom: 10,
  },
  h3: { fontSize: 12, fontWeight: 700, marginTop: 12, marginBottom: 6 },
  row: { flexDirection: "row", flexWrap: "wrap", marginBottom: 8 },
  card: {
    width: "33%",
    padding: 6,
  },
  cardInner: {
    border: "1pt solid #e5e7eb",
    borderRadius: 4,
    padding: 6,
    height: 42,
    justifyContent: "center",
  },
  cardLabel: { color: "#6b7280", fontSize: 8 },
  cardValue: { fontSize: 13, fontWeight: 700 },
  ratingHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    border: "1pt solid #e5e7eb",
    borderRadius: 4,
    padding: 10,
    marginBottom: 8,
  },
  grade: { fontSize: 28, fontWeight: 700 },
  scoreText: { fontSize: 18, fontWeight: 700 },
  subRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 3,
  },
  noteRow: { color: "#4b5563", fontSize: 9, marginTop: 2 },
  table: { marginTop: 6, border: "1pt solid #e5e7eb", borderRadius: 4 },
  tHead: {
    flexDirection: "row",
    backgroundColor: "#f9fafb",
    borderBottom: "1pt solid #e5e7eb",
    padding: 4,
    fontSize: 8,
    fontWeight: 700,
    color: "#6b7280",
  },
  tRow: {
    flexDirection: "row",
    borderBottom: "1pt solid #f3f4f6",
    padding: 4,
    fontSize: 8,
  },
  caption: { flex: 3 },
  num: { flex: 1, textAlign: "right" },
  date: { flex: 1.2, textAlign: "right", color: "#6b7280" },
});

function fmt(n: number | undefined): string {
  if (n === undefined || n === null) return "—";
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + "M";
  if (n >= 1_000) return (n / 1_000).toFixed(1) + "K";
  return n.toString();
}

function fmtDate(iso: string): string {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function MetricsCards({
  metrics,
  isTikTok,
}: {
  metrics: Metrics;
  isTikTok: boolean;
}) {
  const cards: { label: string; value: string }[] = [
    { label: "Engagement Rate", value: metrics.engagementRate + "%" },
    { label: "Avg Likes / Post", value: fmt(metrics.avgLikesPerPost) },
    { label: "Avg Comments / Post", value: fmt(metrics.avgCommentsPerPost) },
    { label: "Posting / Week", value: String(metrics.postingFrequency) },
  ];
  if (metrics.avgViewsPerPost)
    cards.unshift({ label: "Avg Views", value: fmt(metrics.avgViewsPerPost) });
  if (isTikTok && metrics.avgSharesPerPost !== undefined)
    cards.push({ label: "Avg Shares", value: fmt(metrics.avgSharesPerPost) });
  if (isTikTok && metrics.avgSavesPerPost !== undefined)
    cards.push({ label: "Avg Saves", value: fmt(metrics.avgSavesPerPost) });

  return (
    <View style={styles.row}>
      {cards.map((c) => (
        <View key={c.label} style={styles.card}>
          <View style={styles.cardInner}>
            <Text style={styles.cardValue}>{c.value}</Text>
            <Text style={styles.cardLabel}>{c.label}</Text>
          </View>
        </View>
      ))}
    </View>
  );
}

function RatingBlock({ rating }: { rating: Rating }) {
  const subs: { key: keyof Rating["breakdown"]; label: string }[] = [
    { key: "engagement", label: "Engagement (35%)" },
    { key: "consistency", label: "Consistency (15%)" },
    { key: "reach", label: "Reach (15%)" },
    { key: "conversation", label: "Conversation (15%)" },
    { key: "organicContent", label: "Organic Content (20%)" },
  ];
  return (
    <View>
      <View style={styles.ratingHeader}>
        <View>
          <Text style={styles.cardLabel}>Account Rating</Text>
          <Text style={styles.scoreText}>{rating.score} / 100</Text>
        </View>
        <Text style={styles.grade}>{rating.grade}</Text>
      </View>
      {subs.map((s) => (
        <View key={s.key} style={styles.subRow}>
          <Text>{s.label}</Text>
          <Text>{rating.breakdown[s.key]}</Text>
        </View>
      ))}
      {rating.notes.length > 0 && (
        <View style={{ marginTop: 6 }}>
          {rating.notes.map((n, i) => (
            <Text key={i} style={styles.noteRow}>
              • {n}
            </Text>
          ))}
        </View>
      )}
    </View>
  );
}

function OrganicContentBlock({ em }: { em: OrganicContentMetrics }) {
  return (
    <View>
      <View style={styles.row}>
        {[
          { label: "Mentions", value: fmt(em.count) },
          { label: "Unique Creators", value: fmt(em.uniqueAuthors) },
          { label: "Total Views", value: fmt(em.totalViews) },
          { label: "Total Likes", value: fmt(em.totalLikes) },
          { label: "Total Comments", value: fmt(em.totalComments) },
        ].map((c) => (
          <View key={c.label} style={styles.card}>
            <View style={styles.cardInner}>
              <Text style={styles.cardValue}>{c.value}</Text>
              <Text style={styles.cardLabel}>{c.label}</Text>
            </View>
          </View>
        ))}
      </View>

      {em.recentMentions.length > 0 && (
        <View style={styles.table}>
          <View style={styles.tHead}>
            <Text style={styles.caption}>Mention</Text>
            <Text style={styles.num}>By</Text>
            <Text style={styles.num}>Likes</Text>
            <Text style={styles.num}>Comm</Text>
            <Text style={styles.date}>Date</Text>
          </View>
          {em.recentMentions.slice(0, 8).map((m) => (
            <View key={`${m.source}-${m.id}`} style={styles.tRow}>
              <Text style={styles.caption}>
                {(m.caption || "(no caption)").slice(0, 50)}
              </Text>
              <Text style={styles.num}>@{(m.sourceUsername || "?").slice(0, 14)}</Text>
              <Text style={styles.num}>{fmt(m.likes)}</Text>
              <Text style={styles.num}>{fmt(m.comments)}</Text>
              <Text style={styles.date}>{fmtDate(m.postedAt)}</Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

function PlatformBlock({
  label,
  data,
}: {
  label: string;
  data: ProfileAnalytics;
}) {
  const isTikTok = data.profile.platform === "tiktok";
  const igPosts = !isTikTok ? (data.recentPosts as import("@/lib/types").InstagramPost[]) : [];
  const ttVideos = isTikTok ? (data.recentPosts as import("@/lib/types").TikTokVideo[]) : [];

  return (
    <View style={styles.platformBlock}>
      <Text style={styles.h2}>
        {label} — @{data.profile.username}
      </Text>
      <Text style={styles.subtle}>
        {data.profile.displayName} · {fmt(data.profile.followers)} followers
      </Text>

      <RatingBlock rating={data.rating} />

      <Text style={styles.h3}>Organic Content (last 30 days)</Text>
      <OrganicContentBlock em={data.organicContent} />

      <Text style={styles.h3}>Overall Metrics</Text>
      <MetricsCards metrics={data.metrics} isTikTok={isTikTok} />

      {!isTikTok && data.breakdown && data.breakdown.reels.posts.length > 0 && (
        <>
          <Text style={styles.h3}>
            Reels ({data.breakdown.reels.posts.length})
          </Text>
          <MetricsCards metrics={data.breakdown.reels.metrics} isTikTok={false} />
        </>
      )}

      {!isTikTok && data.breakdown && data.breakdown.posts.posts.length > 0 && (
        <>
          <Text style={styles.h3}>
            Posts ({data.breakdown.posts.posts.length})
          </Text>
          <MetricsCards metrics={data.breakdown.posts.metrics} isTikTok={false} />
        </>
      )}

      <Text style={styles.h3}>Recent Content</Text>
      {isTikTok ? (
        <View style={styles.table}>
          <View style={styles.tHead}>
            <Text style={styles.caption}>Description</Text>
            <Text style={styles.num}>Views</Text>
            <Text style={styles.num}>Likes</Text>
            <Text style={styles.num}>Comm</Text>
            <Text style={styles.num}>Shares</Text>
            <Text style={styles.num}>Saves</Text>
            <Text style={styles.date}>Date</Text>
          </View>
          {ttVideos.slice(0, 12).map((v) => (
            <View key={v.id} style={styles.tRow}>
              <Text style={styles.caption}>
                {(v.description || "(no description)").slice(0, 60)}
              </Text>
              <Text style={styles.num}>{fmt(v.views)}</Text>
              <Text style={styles.num}>{fmt(v.likes)}</Text>
              <Text style={styles.num}>{fmt(v.comments)}</Text>
              <Text style={styles.num}>{fmt(v.shares)}</Text>
              <Text style={styles.num}>{fmt(v.saves)}</Text>
              <Text style={styles.date}>{fmtDate(v.createTime)}</Text>
            </View>
          ))}
        </View>
      ) : (
        <View style={styles.table}>
          <View style={styles.tHead}>
            <Text style={styles.caption}>Caption</Text>
            <Text style={styles.num}>Type</Text>
            <Text style={styles.num}>Views</Text>
            <Text style={styles.num}>Likes</Text>
            <Text style={styles.num}>Comm</Text>
            <Text style={styles.date}>Date</Text>
          </View>
          {igPosts.slice(0, 12).map((p) => (
            <View key={p.id} style={styles.tRow}>
              <Text style={styles.caption}>
                {(p.caption || "(no caption)").slice(0, 60)}
              </Text>
              <Text style={styles.num}>
                {p.isReel ? "Reel" : p.type === "CAROUSEL_ALBUM" ? "Carousel" : p.type === "VIDEO" ? "Video" : "Image"}
              </Text>
              <Text style={styles.num}>{p.views ? fmt(p.views) : "—"}</Text>
              <Text style={styles.num}>{fmt(p.likes)}</Text>
              <Text style={styles.num}>{fmt(p.comments)}</Text>
              <Text style={styles.date}>{fmtDate(p.timestamp)}</Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

export function ReportDocument({
  username,
  instagram,
  tiktok,
}: {
  username: string;
  instagram: ProfileAnalytics | null;
  tiktok: ProfileAnalytics | null;
}) {
  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <Text style={styles.h1}>Social Media Analytics Report</Text>
        <Text style={styles.subtle}>
          @{username} · Generated {new Date().toLocaleDateString()}
        </Text>
        {instagram && <PlatformBlock label="Instagram" data={instagram} />}
        {tiktok && <PlatformBlock label="TikTok" data={tiktok} />}
      </Page>
    </Document>
  );
}
