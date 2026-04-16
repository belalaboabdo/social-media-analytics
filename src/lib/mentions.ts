import { OrganicContentMetrics, Mention } from "./types";

/**
 * Aggregates a list of mentions into organic-content metrics suitable for
 * scoring and display. Sorts recent mentions desc by postedAt and keeps
 * the top 10 for the UI.
 */
export function aggregateOrganicContent(mentions: Mention[]): OrganicContentMetrics {
  if (mentions.length === 0) {
    return {
      count: 0,
      totalLikes: 0,
      totalComments: 0,
      totalViews: 0,
      uniqueAuthors: 0,
      recentMentions: [],
    };
  }

  const totalLikes = mentions.reduce((sum, m) => sum + (m.likes || 0), 0);
  const totalComments = mentions.reduce((sum, m) => sum + (m.comments || 0), 0);
  const totalViews = mentions.reduce((sum, m) => sum + (m.views || 0), 0);
  const authors = new Set(mentions.map((m) => m.sourceUsername).filter(Boolean));

  const recent = [...mentions]
    .sort((a, b) => (b.postedAt || "").localeCompare(a.postedAt || ""))
    .slice(0, 10);

  return {
    count: mentions.length,
    totalLikes,
    totalComments,
    totalViews,
    uniqueAuthors: authors.size,
    recentMentions: recent,
  };
}
