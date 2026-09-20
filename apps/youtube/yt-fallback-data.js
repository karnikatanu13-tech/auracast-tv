/**
 * YouTube catalog configuration.
 *
 * NOTE: No hardcoded videos live here anymore.
 * All video content is fetched live from YouTube Data API v3
 * using the configured API key (see yt-api.js HARDCODED_YOUTUBE_API_KEY
 * and server yt-config.json / YOUTUBE_API_KEY env).
 *
 * TOPICS below are UI labels only — each maps to a live search query
 * in CATEGORY_QUERIES. No video IDs, thumbnails, or metadata are stored.
 */

export const FALLBACK_VIDEOS = [];

export const TOPICS = [
  { id: "all", label: "All" },
  { id: "trending", label: "Trending" },
  { id: "tech", label: "Tech & AI" },
  { id: "coding", label: "Coding" },
  { id: "gaming", label: "Gaming" },
  { id: "music", label: "Music" },
  { id: "science", label: "Science" }
];

/**
 * Live search query per topic. Used by YouTubeService.getVideos()
 * when the server's mostPopular chart isn't specific enough.
 */
export const CATEGORY_QUERIES = {
  all: "",
  trending: "",
  tech: "technology AI gadgets review",
  coding: "coding programming tutorial javascript python",
  gaming: "gaming walkthrough gameplay",
  music: "official music video",
  science: "science documentary space"
};
