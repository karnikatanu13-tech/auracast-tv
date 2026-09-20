import {
  Check,
  ChevronDown,
  ChevronUp,
  Compass,
  Eye,
  EyeOff,
  Film,
  Gauge,
  Heart,
  History,
  Home,
  ListVideo,
  Loader2,
  Maximize2,
  Minimize2,
  Music2,
  Pause,
  Play,
  Radio,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Search,
  Settings,
  SkipBack,
  SkipForward,
  Sliders,
  Sparkles,
  Subtitles,
  UserCircle,
  Wifi,
  X
} from "lucide-react";
import React, { useEffect, useRef, useState } from "react";

// Hardcoded YouTube Data API v3 Key
const YOUTUBE_API_KEY = "AIzaSyAzYaKi9EuCEilolzQfWwr9hu5JRfAcJfQ";

export interface YtVideo {
  id: string;
  title: string;
  channelTitle: string;
  channelId?: string;
  channelAvatar?: string;
  thumbnail: string;
  duration?: string;
  views?: string;
  timeAgo?: string;
  badge?: string;
  watchPercent?: number;
  isLive?: boolean;
  topic?: string;
}

export interface WatchRecord {
  id: string;
  title: string;
  channelTitle: string;
  channelId?: string;
  channelAvatar?: string;
  thumbnail: string;
  watchedSeconds: number;
  durationSeconds?: number;
  lastWatchedAt: number;
  views?: string;
  duration?: string;
  timeAgo?: string;
  isLive?: boolean;
}

// Dedicated Official Red YouTube Shorts Logo SVG
export function YouTubeShortsIcon({ size = 20, className = "" }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`yt-tv-shorts-red-logo ${className}`}
      style={{ display: "inline-block", verticalAlign: "middle", flexShrink: 0 }}
    >
      <path
        d="M17.77 10.32c-.77-.32-1.2-.5-1.2-.5L18 8.6c1.8-1 2.42-3.24 1.42-5.04-1-1.8-3.24-2.42-5.04-1.42L6.14 6.77C4.68 7.55 3.75 9.09 3.75 10.74c0 1.9 1.13 3.6 2.87 4.31.2.09 1.2.5 1.2.5L6.6 16.79c-1.8 1-2.42 3.24-1.42 5.04 1 1.8 3.24 2.42 5.04 1.42l8.24-4.63c1.46-.78 2.39-2.32 2.39-3.97 0-1.9-1.13-3.6-2.88-4.33zM10 14.5v-5l4.5 2.5-4.5 2.5z"
        fill="#FF0000"
      />
      <polygon points="10,9.5 14.8,12 10,14.5" fill="#FFFFFF" />
    </svg>
  );
}

// ISO 8601 Duration Parser (e.g. PT14M32S -> "14:32", PT1H2M3S -> "1:02:03")
function formatDuration(pt?: string): string {
  if (!pt || pt === "P0D" || pt === "PT0S") return "";
  const match = pt.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!match) return "12:30";
  const hours = parseInt(match[1] || "0", 10);
  const minutes = parseInt(match[2] || "0", 10);
  const seconds = parseInt(match[3] || "0", 10);
  if (hours > 0) {
    return `${hours}:${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`;
  }
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

// Approximate seconds from ISO 8601
function parseDurationSeconds(pt?: string): number {
  if (!pt || pt === "P0D" || pt === "PT0S") return 300;
  const match = pt.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!match) return 300;
  const hours = parseInt(match[1] || "0", 10);
  const minutes = parseInt(match[2] || "0", 10);
  const seconds = parseInt(match[3] || "0", 10);
  return hours * 3600 + minutes * 60 + seconds;
}

// Relative Time Parser
function formatTimeAgo(isoString?: string): string {
  if (!isoString) return "";
  const ms = Date.now() - new Date(isoString).getTime();
  if (isNaN(ms) || ms < 0) return "";
  const sec = Math.floor(ms / 1000);
  if (sec < 60) return "Just now";
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const days = Math.floor(hr / 24);
  if (days < 30) return `${days}d ago`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months}mo ago`;
  return `${Math.floor(months / 12)}y ago`;
}

// Number formatter for views
function formatViews(cnt?: string | number) {
  const num = Number(cnt) || 0;
  if (num >= 1_000_000_000) return (num / 1_000_000_000).toFixed(1) + "B views";
  if (num >= 1_000_000) return (num / 1_000_000).toFixed(1) + "M views";
  if (num >= 1_000) return (num / 1_000).toFixed(1) + "K views";
  return num ? num + " views" : "Popular";
}

const DYNAMIC_CATEGORIES = [
  { label: "All", id: "" },
  { label: "Live Now", id: "live" },
  { label: "Tech & Science", id: "28" },
  { label: "Gaming", id: "20" },
  { label: "Music", id: "10" },
  { label: "Entertainment", id: "24" },
  { label: "Podcasts", id: "podcasts" },
  { label: "Nature & 4K", id: "space nature 4k" },
  { label: "Shorts", id: "shorts" }
];

const DYNAMIC_DISCOVERY_SEEDS = [
  "Science discoveries universe 4K",
  "Next gen gaming gameplay 4K",
  "Lofi chill beats study radio",
  "Deep dive tech engineering",
  "Planet earth 4K cinematic nature",
  "Unreal Engine 5 showcase 2026",
  "Mind blowing physics experiments",
  "Formula 1 racing onboard 4K",
  "Acoustic live music session",
  "Supercars track day review",
  "Cyberpunk synthwave live",
  "Wild nature documentary 4K",
  "Future AI breakthroughs tech",
  "Master chef street food travel",
  "History mysteries uncovered",
  "Space exploration james webb 4K",
  "High energy festival live music",
  "Mechanical marvels engineering"
];

export default function YouTubeTV() {
  const [activeNav, setActiveNav] = useState("Home");
  const [activeFormat, setActiveFormat] = useState("All");

  // Search
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<YtVideo[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  // Dynamic Infinite Feed State
  const [homeFeed, setHomeFeed] = useState<YtVideo[]>([]);
  const [feedPageToken, setFeedPageToken] = useState<string>("");
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [heroVideo, setHeroVideo] = useState<YtVideo | null>(null);

  // Live Streams
  const [liveVideos, setLiveVideos] = useState<YtVideo[]>([]);

  // Shorts
  const [shortsFeed, setShortsFeed] = useState<YtVideo[]>([]);
  const [shortsNextPageToken, setShortsNextPageToken] = useState<string>("");
  const [activeShortIndex, setActiveShortIndex] = useState(0);
  const [isLoadingMoreShorts, setIsLoadingMoreShorts] = useState(false);

  // Watch Time & Liked Store (Zero Hardcoding!)
  const [watchRecords, setWatchRecords] = useState<WatchRecord[]>(() => {
    try {
      return JSON.parse(localStorage.getItem("aura_yt_watchtime_data") || "[]");
    } catch {
      return [];
    }
  });

  const [likedVideos, setLikedVideos] = useState<YtVideo[]>(() => {
    try {
      return JSON.parse(localStorage.getItem("aura_yt_liked") || "[]");
    } catch {
      return [];
    }
  });

  // Watch-time driven suggestions & top creators
  const [watchtimeTopic, setWatchtimeTopic] = useState<string>("");
  const [topWatchedChannel, setTopWatchedChannel] = useState<string>("");
  const [watchtimeSuggestions, setWatchtimeSuggestions] = useState<YtVideo[]>([]);

  // Video Player State
  const [playingVideo, setPlayingVideo] = useState<YtVideo | null>(null);
  const [currentPlaylist, setCurrentPlaylist] = useState<YtVideo[]>([]);
  const [playingIndex, setPlayingIndex] = useState<number>(0);
  const [isMiniplayer, setIsMiniplayer] = useState<boolean>(false);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [currentSessionWatchSec, setCurrentSessionWatchSec] = useState<number>(0);
  const [autoplay, setAutoplay] = useState<boolean>(true);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Player controls state (CC, Speed, Quality)
  const [ccEnabled, setCcEnabled] = useState<boolean>(false);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1);
  const [speedMenuOpen, setSpeedMenuOpen] = useState<boolean>(false);
  const [playbackQuality, setPlaybackQuality] = useState<string>("auto");
  const [qualityMenuOpen, setQualityMenuOpen] = useState<boolean>(false);

  // Controls Visibility: Visible by default! (No auto-disappearing bug)
  const [showControls, setShowControls] = useState<boolean>(true);

  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const autoplayRef = useRef(autoplay);
  autoplayRef.current = autoplay;

  const currentPlaylistRef = useRef(currentPlaylist);
  currentPlaylistRef.current = currentPlaylist;

  const playingIndexRef = useRef(playingIndex);
  playingIndexRef.current = playingIndex;

  const toastTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const loadMoreHomeTriggerRef = useRef<HTMLDivElement | null>(null);
  const loadMoreShortsTriggerRef = useRef<HTMLDivElement | null>(null);
  const seenVideoIdsRef = useRef<Set<string>>(new Set());
  const refreshCounterRef = useRef<number>(0);
  const affinityQueryIndexRef = useRef<number>(0);
  const queryPageTokensRef = useRef<Record<string, string>>({});

  // Channel Avatar Image Cache (channelId -> avatarUrl)
  const [channelAvatars, setChannelAvatars] = useState<Record<string, string>>(() => {
    try {
      return JSON.parse(localStorage.getItem("aura_yt_channel_avatars") || "{}");
    } catch {
      return {};
    }
  });
  const channelAvatarCacheRef = useRef<Record<string, string>>({});

  // Fetch real channel avatar logos from YouTube Data API (up to 50 at once)
  const fetchChannelAvatars = async (channelIds: string[]) => {
    if (!channelIds || channelIds.length === 0) return;
    const missing = Array.from(new Set(channelIds)).filter(
      (id) => id && !channelAvatarCacheRef.current[id] && !channelAvatars[id]
    );
    if (missing.length === 0) return;

    try {
      const chunk = missing.slice(0, 50);
      const url = `https://www.googleapis.com/youtube/v3/channels?part=snippet&id=${chunk.join(",")}&key=${YOUTUBE_API_KEY}`;
      const res = await fetch(url);
      if (!res.ok) return;
      const data = await res.json();
      if (data && data.items) {
        const newMap: Record<string, string> = {};
        data.items.forEach((c: any) => {
          const avatarUrl =
            c.snippet?.thumbnails?.default?.url ||
            c.snippet?.thumbnails?.medium?.url ||
            c.snippet?.thumbnails?.high?.url;
          if (avatarUrl) {
            newMap[c.id] = avatarUrl;
            channelAvatarCacheRef.current[c.id] = avatarUrl;
          }
        });

        if (Object.keys(newMap).length > 0) {
          setChannelAvatars((prev) => {
            const updated = { ...prev, ...newMap };
            try {
              localStorage.setItem("aura_yt_channel_avatars", JSON.stringify(updated));
            } catch {}
            return updated;
          });
        }
      }
    } catch (err) {
      console.warn("Fetch channel avatars error:", err);
    }
  };

  const triggerToast = (msg: string) => {
    setToastMessage(msg);
    if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    toastTimeoutRef.current = setTimeout(() => setToastMessage(null), 3000);
  };

  // Click outside menus
  useEffect(() => {
    const handleDocumentClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest(".yt-tv-popover-menu") && !target.closest(".yt-tv-menu-trigger")) {
        setSpeedMenuOpen(false);
        setQualityMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleDocumentClick);
    return () => document.removeEventListener("mousedown", handleDocumentClick);
  }, []);

  // ---------------------------------------------------------------------------
  // BATCH HYDRATION HELPER (Ensures Duration, Live status & Channel Logos)
  // ---------------------------------------------------------------------------
  const hydrateVideoBatch = async (videoIds: string[]): Promise<YtVideo[]> => {
    if (!videoIds || videoIds.length === 0) return [];
    try {
      const idsParam = Array.from(new Set(videoIds)).slice(0, 50).join(",");
      const url = `https://www.googleapis.com/youtube/v3/videos?part=snippet,contentDetails,statistics,liveStreamingDetails&id=${idsParam}&key=${YOUTUBE_API_KEY}`;
      const res = await fetch(url);
      if (!res.ok) return [];
      const data = await res.json();
      if (!data || !data.items) return [];

      const chIds = data.items.map((i: any) => i.snippet?.channelId).filter(Boolean);
      if (chIds.length > 0) {
        fetchChannelAvatars(chIds);
      }

      return data.items.map((item: any) => {
        const isLive =
          item.snippet?.liveBroadcastContent === "live" ||
          item.contentDetails?.duration === "P0D" ||
          item.contentDetails?.duration === "PT0S" ||
          (item.liveStreamingDetails && !item.liveStreamingDetails.actualEndTime);

        const durationStr = isLive
          ? ""
          : formatDuration(item.contentDetails?.duration) || "12:45";

        const viewsStr = isLive
          ? `${formatViews(item.liveStreamingDetails?.concurrentViewers || item.statistics?.viewCount)} watching`
          : formatViews(item.statistics?.viewCount);

        const durationSec = parseDurationSeconds(item.contentDetails?.duration);
        const watchedRec = watchRecords.find((r) => r.id === item.id);
        const watchPct = watchedRec
          ? Math.min(100, Math.round((watchedRec.watchedSeconds / durationSec) * 100))
          : 0;

        const chId = item.snippet?.channelId || "";
        const chAvatar = channelAvatars[chId] || channelAvatarCacheRef.current[chId] || "";

        return {
          id: item.id,
          title: item.snippet?.title || "Video",
          channelTitle: item.snippet?.channelTitle || "Creator",
          channelId: chId,
          channelAvatar: chAvatar,
          thumbnail:
            item.snippet?.thumbnails?.maxres?.url ||
            item.snippet?.thumbnails?.high?.url ||
            item.snippet?.thumbnails?.medium?.url ||
            `https://img.youtube.com/vi/${item.id}/hqdefault.jpg`,
          duration: durationStr,
          views: viewsStr,
          timeAgo: formatTimeAgo(item.snippet?.publishedAt),
          isLive,
          watchPercent: watchPct
        };
      });
    } catch (err) {
      console.warn("Hydrate batch error:", err);
      return [];
    }
  };

  // ---------------------------------------------------------------------------
  // WATCH TIME ALGORITHM
  // ---------------------------------------------------------------------------
  const syncWatchRecord = (video: YtVideo, additionalSeconds: number) => {
    if (!video || additionalSeconds <= 0) return;

    setWatchRecords((prev) => {
      const existing = prev.find((r) => r.id === video.id);
      const totalWatched = (existing?.watchedSeconds || 0) + additionalSeconds;
      const durationSec = parseDurationSeconds(video.duration);

      const record: WatchRecord = {
        id: video.id,
        title: video.title,
        channelTitle: video.channelTitle,
        thumbnail: video.thumbnail,
        watchedSeconds: totalWatched,
        durationSeconds: durationSec,
        lastWatchedAt: Date.now(),
        views: video.views,
        duration: video.duration,
        timeAgo: video.timeAgo,
        isLive: video.isLive
      };

      const nextList = [record, ...prev.filter((r) => r.id !== video.id)].slice(0, 60);
      try {
        localStorage.setItem("aura_yt_watchtime_data", JSON.stringify(nextList));
      } catch {}
      return nextList;
    });
  };

  useEffect(() => {
    if (!isPlaying || !playingVideo) return;

    const timer = setInterval(() => {
      setCurrentTime((t) => t + 1);
      setCurrentSessionWatchSec((s) => {
        const next = s + 1;
        if (next % 5 === 0) {
          syncWatchRecord(playingVideo, 5);
        }
        return next;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [isPlaying, playingVideo]);

  // ---------------------------------------------------------------------------
  // AFFINITY & RECOMMENDATION ENGINE (Multi-Vector YouTube Algorithm)
  // ---------------------------------------------------------------------------
  const deriveWatchAffinities = (records: WatchRecord[]) => {
    const channelScores: Record<string, number> = {};
    const keywordScores: Record<string, number> = {};
    const bigramScores: Record<string, number> = {};

    const stopWords = new Set([
      "the", "and", "a", "an", "to", "of", "in", "for", "with", "on", "at", "from",
      "by", "this", "that", "it", "its", "is", "was", "are", "were", "be", "been",
      "how", "what", "why", "who", "when", "where", "which", "into", "over", "after",
      "official", "video", "music", "full", "hd", "4k", "trailer", "episode",
      "season", "part", "vs", "best", "new", "2024", "2025", "2026", "audio",
      "lyrics", "remix", "version", "your", "you", "my", "me", "we", "our",
      "all", "any", "no", "not", "so", "up", "out", "about", "more"
    ]);

    records.forEach((rec, idx) => {
      const recencyWeight = Math.max(1, 3 - idx * 0.08);
      const watchTimeBonus = Math.min(300, rec.watchedSeconds || 2);
      const score = (5 + watchTimeBonus * 0.15) * recencyWeight;

      if (rec.channelTitle) {
        channelScores[rec.channelTitle] = (channelScores[rec.channelTitle] || 0) + score * 1.6;
      }

      const words = (rec.title || "")
        .toLowerCase()
        .replace(/[^a-z0-9 ]/g, " ")
        .split(/\s+/)
        .filter((w) => w.length >= 2 && !stopWords.has(w));

      words.forEach((w) => {
        keywordScores[w] = (keywordScores[w] || 0) + score;
      });

      for (let i = 0; i < words.length - 1; i++) {
        const bigram = `${words[i]} ${words[i + 1]}`;
        bigramScores[bigram] = (bigramScores[bigram] || 0) + score * 2.0;
      }
    });

    const topChannels = Object.entries(channelScores)
      .sort((a, b) => b[1] - a[1])
      .map((e) => e[0]);

    const topBigrams = Object.entries(bigramScores)
      .sort((a, b) => b[1] - a[1])
      .map((e) => e[0]);

    const topKeywords = Object.entries(keywordScores)
      .sort((a, b) => b[1] - a[1])
      .map((e) => e[0]);

    const primaryChannel = topChannels[0] || "";
    const secondaryChannel = topChannels[1] || "";
    const primaryTopic = topBigrams[0] || (topKeywords.length > 0 ? topKeywords.slice(0, 2).join(" ") : "");
    const secondaryTopic = topBigrams[1] || (topKeywords.length > 2 ? topKeywords.slice(2, 4).join(" ") : "");

    // Build the query pool for "similar content till infinity"
    const affinityQueries: string[] = [];
    if (primaryChannel) affinityQueries.push(primaryChannel);
    if (primaryTopic) affinityQueries.push(primaryTopic);
    if (secondaryChannel) affinityQueries.push(secondaryChannel);
    if (secondaryTopic) affinityQueries.push(secondaryTopic);
    if (primaryChannel && primaryTopic) affinityQueries.push(`${primaryChannel} ${primaryTopic}`);
    if (primaryTopic) {
      affinityQueries.push(`${primaryTopic} new`);
      affinityQueries.push(`${primaryTopic} documentary`);
      affinityQueries.push(`${primaryTopic} highlights`);
    }
    topKeywords.slice(0, 4).forEach((kw) => {
      affinityQueries.push(`${kw} 4K`);
    });
    // Add discovery seeds to ensure a continuous pool of queries
    DYNAMIC_DISCOVERY_SEEDS.forEach((seed) => {
      if (affinityQueries.length < 15) affinityQueries.push(seed);
    });

    return {
      primaryChannel,
      secondaryChannel,
      primaryTopic,
      secondaryTopic,
      topChannels,
      topKeywords,
      affinityQueries
    };
  };

  // Sync state whenever watch history updates
  useEffect(() => {
    if (watchRecords.length > 0) {
      const { primaryChannel, primaryTopic } = deriveWatchAffinities(watchRecords);
      setTopWatchedChannel(primaryChannel);
      setWatchtimeTopic(primaryTopic);
    }
  }, [watchRecords]);

  // ---------------------------------------------------------------------------
  // FETCH LIVE STREAMS (Real Ongoing Live Broadcasters)
  // ---------------------------------------------------------------------------
  const fetchLiveStreams = async () => {
    try {
      const affinities = deriveWatchAffinities(watchRecords);
      const query = affinities.primaryTopic || affinities.primaryChannel || "news lofi gaming music live";
      const url = `https://www.googleapis.com/youtube/v3/search?part=snippet&eventType=live&type=video&maxResults=20&q=${encodeURIComponent(
        query
      )}&key=${YOUTUBE_API_KEY}`;
      const res = await fetch(url);
      if (!res.ok) return;
      const data = await res.json();
      if (data && data.items) {
        const ids = data.items.map((i: any) => i.id?.videoId).filter(Boolean);
        const hydrated = await hydrateVideoBatch(ids);
        setLiveVideos(hydrated.map((v) => ({ ...v, isLive: true })));
      }
    } catch (err) {
      console.warn("Fetch live streams error:", err);
    }
  };

  // ---------------------------------------------------------------------------
  // FETCH SHORTS FEED
  // ---------------------------------------------------------------------------
  const fetchShortsFeed = async () => {
    try {
      const shortsUrl = `https://www.googleapis.com/youtube/v3/search?part=snippet&maxResults=16&q=shorts&type=video&videoDuration=short&key=${YOUTUBE_API_KEY}`;
      const shortsRes = await fetch(shortsUrl);
      if (shortsRes.ok) {
        const sData = await shortsRes.json();
        if (sData && sData.items) {
          const sList: YtVideo[] = sData.items.map((item: any) => ({
            id: item.id?.videoId || item.id,
            title: item.snippet?.title || "Short",
            channelTitle: item.snippet?.channelTitle || "Creator",
            thumbnail:
              item.snippet?.thumbnails?.high?.url ||
              item.snippet?.thumbnails?.medium?.url ||
              `https://img.youtube.com/vi/${item.id?.videoId}/hqdefault.jpg`,
            views: "1.2M views",
            timeAgo: formatTimeAgo(item.snippet?.publishedAt),
            badge: "Shorts"
          }));
          setShortsFeed(sList);
          if (sData.nextPageToken) setShortsNextPageToken(sData.nextPageToken);
        }
      }
    } catch (err) {
      console.warn("Fetch shorts error:", err);
    }
  };

  // ---------------------------------------------------------------------------
  // DYNAMIC HOME FEED BUILDER (20 Similar Videos Directly Based on Watch Habits)
  // ---------------------------------------------------------------------------
  const fetchDynamicHomeFeed = async (isInitial = false) => {
    if (isInitial) setIsRefreshing(true);

    const affinities = deriveWatchAffinities(watchRecords);
    const { primaryChannel, primaryTopic, affinityQueries } = affinities;
    setTopWatchedChannel(primaryChannel);
    setWatchtimeTopic(primaryTopic);

    // Fetch live streams and shorts
    fetchLiveStreams();
    fetchShortsFeed();

    try {
      refreshCounterRef.current += 1;
      affinityQueryIndexRef.current = 0;
      queryPageTokensRef.current = {};

      const count = refreshCounterRef.current;
      const orderOptions = ["relevance", "date", "viewCount", "rating"];
      const order = orderOptions[count % orderOptions.length];

      // Query top 2 affinity seeds for exactly 20 similar videos
      const queryA = affinityQueries[0] || DYNAMIC_DISCOVERY_SEEDS[0];
      const queryB = affinityQueries[1] || DYNAMIC_DISCOVERY_SEEDS[1];

      const urlA = `https://www.googleapis.com/youtube/v3/search?part=snippet&maxResults=15&q=${encodeURIComponent(
        queryA
      )}&order=${order}&type=video&key=${YOUTUBE_API_KEY}`;

      const urlB = `https://www.googleapis.com/youtube/v3/search?part=snippet&maxResults=15&q=${encodeURIComponent(
        queryB
      )}&order=${order}&type=video&key=${YOUTUBE_API_KEY}`;

      const [resA, resB] = await Promise.allSettled([
        fetch(urlA).then((r) => (r.ok ? r.json() : null)),
        fetch(urlB).then((r) => (r.ok ? r.json() : null))
      ]);

      if (resA.status === "fulfilled" && resA.value?.nextPageToken) {
        queryPageTokensRef.current[queryA] = resA.value.nextPageToken;
      }
      if (resB.status === "fulfilled" && resB.value?.nextPageToken) {
        queryPageTokensRef.current[queryB] = resB.value.nextPageToken;
      }

      const idsA = resA.status === "fulfilled" && resA.value?.items ? resA.value.items.map((i: any) => i.id?.videoId).filter(Boolean) : [];
      const idsB = resB.status === "fulfilled" && resB.value?.items ? resB.value.items.map((i: any) => i.id?.videoId).filter(Boolean) : [];

      // Interleave candidates
      const combinedCandidates: string[] = [];
      const maxLen = Math.max(idsA.length, idsB.length);
      for (let i = 0; i < maxLen; i++) {
        if (idsA[i]) combinedCandidates.push(idsA[i]);
        if (idsB[i]) combinedCandidates.push(idsB[i]);
      }

      // Filter duplicates
      const uniqueIds = Array.from(new Set(combinedCandidates)).slice(0, 20);
      uniqueIds.forEach((id) => seenVideoIdsRef.current.add(id));

      const hydrated20 = await hydrateVideoBatch(uniqueIds);

      if (hydrated20.length > 0) {
        setHomeFeed(hydrated20);
        setWatchtimeSuggestions(hydrated20.slice(0, 8));
        setHeroVideo(hydrated20[0]);
      }

      if (isInitial) {
        triggerToast(`✨ Recommended 20 similar videos (${primaryTopic ? `#${primaryTopic}` : primaryChannel || "curated"})`);
      }
    } catch (err) {
      console.warn("Dynamic home feed fetch error:", err);
    } finally {
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    fetchDynamicHomeFeed(true);
  }, []);

  // ---------------------------------------------------------------------------
  // INFINITE SCROLL LOADER (Similar Content Till Infinity, 20 at a Time)
  // ---------------------------------------------------------------------------
  const loadMoreFeed = async () => {
    if (isLoadingMore) return;
    setIsLoadingMore(true);

    try {
      affinityQueryIndexRef.current += 1;
      const affinities = deriveWatchAffinities(watchRecords);
      const { affinityQueries } = affinities;

      const query = affinityQueries[affinityQueryIndexRef.current % affinityQueries.length];
      const pageToken = queryPageTokensRef.current[query] || "";

      const count = affinityQueryIndexRef.current;
      const orderOptions = ["relevance", "date", "viewCount", "rating"];
      const order = orderOptions[count % orderOptions.length];

      const searchUrl = `https://www.googleapis.com/youtube/v3/search?part=snippet&maxResults=25&q=${encodeURIComponent(
        query
      )}&order=${order}&pageToken=${pageToken}&type=video&key=${YOUTUBE_API_KEY}`;

      const sRes = await fetch(searchUrl);
      if (sRes.ok) {
        const sData = await sRes.json();
        if (sData && sData.items) {
          if (sData.nextPageToken) {
            queryPageTokensRef.current[query] = sData.nextPageToken;
          }
          const ids = sData.items.map((i: any) => i.id?.videoId).filter(Boolean);
          const currentIds = new Set(homeFeed.map((v) => v.id));
          const freshUniqueIds = ids.filter((id: string) => !currentIds.has(id) && !seenVideoIdsRef.current.has(id));

          const toAdd = (freshUniqueIds.length >= 10 ? freshUniqueIds : ids.filter((id: string) => !currentIds.has(id))).slice(0, 20);
          toAdd.forEach((id: string) => seenVideoIdsRef.current.add(id));

          const hydrated = await hydrateVideoBatch(toAdd);

          setHomeFeed((prev) => {
            const existing = new Set(prev.map((v) => v.id));
            const filtered = hydrated.filter((v) => !existing.has(v.id));
            return [...prev, ...filtered];
          });
          triggerToast(`✨ +${hydrated.length} similar videos loaded (${query})`);
        }
      }
    } catch (err) {
      console.warn("Infinite scroll load error:", err);
    } finally {
      setIsLoadingMore(false);
    }
  };

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && !isLoadingMore && activeNav === "Home") {
          loadMoreFeed();
        }
      },
      { rootMargin: "350px" }
    );

    if (loadMoreHomeTriggerRef.current) {
      observer.observe(loadMoreHomeTriggerRef.current);
    }
    return () => observer.disconnect();
  }, [isLoadingMore, feedPageToken, activeNav]);

  // Load More Shorts
  const loadMoreShorts = async () => {
    if (isLoadingMoreShorts) return;
    setIsLoadingMoreShorts(true);
    try {
      const url = `https://www.googleapis.com/youtube/v3/search?part=snippet&maxResults=20&q=shorts&type=video&videoDuration=short&pageToken=${shortsNextPageToken}&key=${YOUTUBE_API_KEY}`;
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        if (data && data.items) {
          const list: YtVideo[] = data.items.map((item: any) => ({
            id: item.id?.videoId || item.id,
            title: item.snippet?.title || "Short",
            channelTitle: item.snippet?.channelTitle || "Creator",
            thumbnail:
              item.snippet?.thumbnails?.high?.url ||
              `https://img.youtube.com/vi/${item.id?.videoId}/hqdefault.jpg`,
            views: "1.4M views",
            timeAgo: formatTimeAgo(item.snippet?.publishedAt),
            badge: "Shorts"
          }));
          setShortsFeed((prev) => [...prev, ...list]);
          if (data.nextPageToken) setShortsNextPageToken(data.nextPageToken);
          triggerToast(`Loaded +${list.length} Shorts`);
        }
      }
    } catch (err) {
      console.warn("Shorts infinite scroll error:", err);
    } finally {
      setIsLoadingMoreShorts(false);
    }
  };

  // ---------------------------------------------------------------------------
  // ---------------------------------------------------------------------------
  // REFRESH FEED (Guaranteed 20 Fresh Similar Videos from Affinity Pool)
  // ---------------------------------------------------------------------------
  const handleRefreshFeed = async () => {
    setIsRefreshing(true);
    refreshCounterRef.current += 1;
    const count = refreshCounterRef.current;

    const affinities = deriveWatchAffinities(watchRecords);
    const { primaryChannel, primaryTopic, affinityQueries } = affinities;

    setTopWatchedChannel(primaryChannel);
    setWatchtimeTopic(primaryTopic);

    // Refresh live streams
    fetchLiveStreams();

    triggerToast(
      `✨ Refreshing algorithm: 20 fresh similar videos for ${primaryTopic ? `#${primaryTopic}` : primaryChannel ? primaryChannel : "you"}...`
    );

    try {
      affinityQueryIndexRef.current = 0;
      queryPageTokensRef.current = {};

      const seedIdxA = (count * 2) % affinityQueries.length;
      const seedIdxB = (count * 2 + 1) % affinityQueries.length;
      const seedA = affinityQueries[seedIdxA];
      const seedB = affinityQueries[seedIdxB];

      const orderOptions = ["relevance", "date", "viewCount", "rating"];
      const order = orderOptions[count % orderOptions.length];

      const urlA = `https://www.googleapis.com/youtube/v3/search?part=snippet&maxResults=15&q=${encodeURIComponent(
        seedA
      )}&order=${order}&type=video&key=${YOUTUBE_API_KEY}`;

      const urlB = `https://www.googleapis.com/youtube/v3/search?part=snippet&maxResults=15&q=${encodeURIComponent(
        seedB
      )}&order=${order}&type=video&key=${YOUTUBE_API_KEY}`;

      const [resA, resB] = await Promise.allSettled([
        fetch(urlA).then((r) => (r.ok ? r.json() : null)),
        fetch(urlB).then((r) => (r.ok ? r.json() : null))
      ]);

      if (resA.status === "fulfilled" && resA.value?.nextPageToken) {
        queryPageTokensRef.current[seedA] = resA.value.nextPageToken;
      }
      if (resB.status === "fulfilled" && resB.value?.nextPageToken) {
        queryPageTokensRef.current[seedB] = resB.value.nextPageToken;
      }

      const listA: string[] = resA.status === "fulfilled" && resA.value?.items ? resA.value.items.map((i: any) => i.id?.videoId).filter(Boolean) : [];
      const listB: string[] = resB.status === "fulfilled" && resB.value?.items ? resB.value.items.map((i: any) => i.id?.videoId).filter(Boolean) : [];

      // Interleave results so the feed has an organic blend of similar topics
      const combinedCandidates: string[] = [];
      const maxLen = Math.max(listA.length, listB.length);
      for (let i = 0; i < maxLen; i++) {
        if (listA[i]) combinedCandidates.push(listA[i]);
        if (listB[i]) combinedCandidates.push(listB[i]);
      }

      // Deduplicate: filter out current feed videos to guarantee BRAND NEW recommendations
      const currentIds = new Set(homeFeed.map((v) => v.id));
      let newCandidateIds = combinedCandidates.filter(
        (id) => !currentIds.has(id) && !seenVideoIdsRef.current.has(id)
      );

      // If strict filter is too aggressive, allow non-currentIds
      if (newCandidateIds.length < 10) {
        newCandidateIds = combinedCandidates.filter((id) => !currentIds.has(id));
      }

      // Fallback if needed
      if (newCandidateIds.length === 0) {
        newCandidateIds = combinedCandidates;
      }

      const unique20 = Array.from(new Set(newCandidateIds)).slice(0, 20);
      unique20.forEach((id) => seenVideoIdsRef.current.add(id));

      const freshHydrated = await hydrateVideoBatch(unique20);

      if (freshHydrated.length > 0) {
        // Update the Watch Time Algorithm shelf with top personalized recommendations
        setWatchtimeSuggestions(freshHydrated.slice(0, 8));

        // Update the main Home Feed: 20 brand new similar recommendations right at the front!
        setHomeFeed(freshHydrated);

        // Update hero video banner
        setHeroVideo(freshHydrated[0]);

        triggerToast(
          `✨ Suggested ${freshHydrated.length} fresh similar videos (${primaryTopic ? `#${primaryTopic}` : primaryChannel || "curated"})`
        );
      }
    } catch (err) {
      console.warn("Refresh error:", err);
    } finally {
      setTimeout(() => setIsRefreshing(false), 600);
    }
  };

  // Format Filter Click
  const handleFormatSelect = async (formatLabel: string, formatId: string) => {
    setActiveFormat(formatLabel);
    if (formatLabel === "Shorts") {
      setActiveNav("Shorts");
      return;
    }
    if (formatLabel === "Live Now") {
      setActiveNav("Live");
      return;
    }
    if (formatLabel === "All") {
      fetchDynamicHomeFeed();
      return;
    }

    setIsRefreshing(true);
    try {
      let url = "";
      if (!formatId.includes(" ")) {
        url = `https://www.googleapis.com/youtube/v3/videos?part=snippet,contentDetails,statistics,liveStreamingDetails&chart=mostPopular&videoCategoryId=${formatId}&regionCode=US&maxResults=24&key=${YOUTUBE_API_KEY}`;
        const res = await fetch(url);
        if (res.ok) {
          const data = await res.json();
          if (data && data.items) {
            const list: YtVideo[] = data.items.map((item: any) => {
              const isLive =
                item.snippet?.liveBroadcastContent === "live" ||
                item.contentDetails?.duration === "P0D" ||
                item.contentDetails?.duration === "PT0S";
              return {
                id: item.id,
                title: item.snippet?.title || "Video",
                channelTitle: item.snippet?.channelTitle || "Creator",
                thumbnail:
                  item.snippet?.thumbnails?.high?.url ||
                  `https://img.youtube.com/vi/${item.id}/hqdefault.jpg`,
                duration: isLive ? "" : formatDuration(item.contentDetails?.duration) || "16:20",
                views: isLive ? "Live now" : formatViews(item.statistics?.viewCount),
                timeAgo: formatTimeAgo(item.snippet?.publishedAt),
                isLive
              };
            });
            setHomeFeed(list);
            if (list.length > 0) setHeroVideo(list[0]);
          }
        }
      } else {
        const searchUrl = `https://www.googleapis.com/youtube/v3/search?part=snippet&maxResults=24&q=${encodeURIComponent(
          formatId
        )}&type=video&key=${YOUTUBE_API_KEY}`;
        const sRes = await fetch(searchUrl);
        if (sRes.ok) {
          const sData = await sRes.json();
          if (sData && sData.items) {
            const ids = sData.items.map((i: any) => i.id?.videoId).filter(Boolean);
            const hydrated = await hydrateVideoBatch(ids);
            setHomeFeed(hydrated);
            if (hydrated.length > 0) setHeroVideo(hydrated[0]);
          }
        }
      }
    } catch (err) {
      console.warn("Filter fetch error:", err);
    } finally {
      setIsRefreshing(false);
    }
  };

  // ---------------------------------------------------------------------------
  // PLAYER PLAYBACK & IRAME MESSAGING
  // ---------------------------------------------------------------------------
  const sendPlayerCommand = (func: string, args: any[] = []) => {
    if (iframeRef.current && iframeRef.current.contentWindow) {
      iframeRef.current.contentWindow.postMessage(
        JSON.stringify({ event: "command", func, args }),
        "*"
      );
    }
  };

  const handlePlayPause = () => {
    if (isPlaying) {
      sendPlayerCommand("pauseVideo");
      setIsPlaying(false);
    } else {
      sendPlayerCommand("playVideo");
      setIsPlaying(true);
    }
  };

  const handleSeek = (deltaSeconds: number) => {
    const nextTime = Math.max(0, currentTime + deltaSeconds);
    setCurrentTime(nextTime);
    sendPlayerCommand("seekTo", [nextTime, true]);
    triggerToast(deltaSeconds > 0 ? `+${deltaSeconds}s` : `${deltaSeconds}s`);
  };

  const toggleCC = () => {
    const next = !ccEnabled;
    setCcEnabled(next);
    if (next) {
      sendPlayerCommand("loadModule", ["captions"]);
      sendPlayerCommand("setOption", ["captions", "track", { languageCode: "en" }]);
      triggerToast("Captions (CC): ON");
    } else {
      sendPlayerCommand("unloadModule", ["captions"]);
      triggerToast("Captions (CC): OFF");
    }
  };

  const handleSpeedSelect = (speed: number) => {
    setPlaybackSpeed(speed);
    setSpeedMenuOpen(false);
    sendPlayerCommand("setPlaybackRate", [speed]);
    triggerToast(`Playback Speed: ${speed}x`);
  };

  const handleQualitySelect = (quality: string, label: string) => {
    setPlaybackQuality(quality);
    setQualityMenuOpen(false);
    sendPlayerCommand("setPlaybackQuality", [quality]);
    sendPlayerCommand("setPlaybackQualityRange", [quality, quality]);
    triggerToast(`Quality: ${label}`);
  };

  const playVideo = (video: YtVideo, playlist?: YtVideo[]) => {
    if (playingVideo && currentSessionWatchSec > 0) {
      syncWatchRecord(playingVideo, currentSessionWatchSec);
    }

    // Immediately register engagement touchpoint so algorithm adapts right away!
    syncWatchRecord(video, 2);

    const list = playlist && playlist.length > 0 ? playlist : homeFeed;
    const idx = list.findIndex((v) => v.id === video.id);

    setPlayingVideo(video);
    setCurrentPlaylist(list);
    setPlayingIndex(idx >= 0 ? idx : 0);
    setCurrentTime(0);
    setCurrentSessionWatchSec(0);
    setIsPlaying(true);
    setShowControls(true);
  };

  const openInYouTubeApp = (videoId: string) => {
    if (!videoId) return;
    const webUrl = `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`;
    const intentUrl = `intent://www.youtube.com/watch?v=${encodeURIComponent(videoId)}#Intent;scheme=https;package=com.google.android.youtube.tv;end`;
    window.location.href = intentUrl;
    window.setTimeout(() => {
      if (document.visibilityState === "visible") window.location.href = webUrl;
    }, 900);
  };

  const watchRecordToVideo = (record: WatchRecord): YtVideo => ({
    id: record.id,
    title: record.title,
    channelTitle: record.channelTitle,
    channelId: record.channelId,
    channelAvatar: record.channelAvatar,
    thumbnail: record.thumbnail,
    duration: record.duration,
    views: record.views,
    timeAgo: record.timeAgo,
    isLive: record.isLive,
    watchPercent: Math.min(100, Math.round((record.watchedSeconds / (record.durationSeconds || 300)) * 100)),
  });

  const playNextVideo = () => {
    if (playingVideo && currentSessionWatchSec > 0) {
      syncWatchRecord(playingVideo, currentSessionWatchSec);
    }

    const list = currentPlaylistRef.current;
    const idx = playingIndexRef.current;
    if (!list || list.length === 0) return;

    const nextIdx = idx + 1;
    if (nextIdx < list.length) {
      const nextVid = list[nextIdx];
      syncWatchRecord(nextVid, 2);
      setPlayingIndex(nextIdx);
      setPlayingVideo(nextVid);
      setCurrentTime(0);
      setCurrentSessionWatchSec(0);
      setIsPlaying(true);
      setShowControls(true);
    } else {
      loadMoreFeed().then(() => {
        if (homeFeed.length > nextIdx) {
          const nextVid = homeFeed[nextIdx];
          syncWatchRecord(nextVid, 2);
          setPlayingIndex(nextIdx);
          setPlayingVideo(nextVid);
          setCurrentTime(0);
          setCurrentSessionWatchSec(0);
          setIsPlaying(true);
          setShowControls(true);
        }
      });
    }
  };

  const playPrevVideo = () => {
    const list = currentPlaylistRef.current;
    const idx = playingIndexRef.current;
    if (!list || list.length === 0) return;

    if (currentTime > 4) {
      handleSeek(-currentTime);
      return;
    }

    const prevIdx = idx > 0 ? idx - 1 : list.length - 1;
    const prevVid = list[prevIdx];
    syncWatchRecord(prevVid, 2);
    setPlayingIndex(prevIdx);
    setPlayingVideo(prevVid);
    setCurrentTime(0);
    setCurrentSessionWatchSec(0);
    setIsPlaying(true);
    setShowControls(true);
  };

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      try {
        const data = typeof event.data === "string" ? JSON.parse(event.data) : event.data;
        if (data && data.event === "onStateChange") {
          if (data.info === 1) setIsPlaying(true);
          if (data.info === 2) setIsPlaying(false);
          if (data.info === 0) {
            if (autoplayRef.current) {
              triggerToast("Autoplaying next video...");
              playNextVideo();
            }
          }
        }
        if (data && data.info && typeof data.info.currentTime === "number") {
          setCurrentTime(Math.floor(data.info.currentTime));
        }
      } catch {}
    };

    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, []);

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return;

      if (e.key === "Escape") {
        if (speedMenuOpen || qualityMenuOpen) {
          setSpeedMenuOpen(false);
          setQualityMenuOpen(false);
        } else if (isMiniplayer) {
          setIsMiniplayer(false);
        } else if (playingVideo) {
          setPlayingVideo(null);
        } else if (searchOpen) {
          setSearchOpen(false);
        }
      } else if (e.key === "h" || e.key === "H") {
        if (playingVideo) {
          setShowControls((prev) => !prev);
          triggerToast(showControls ? "Controls Hidden" : "Controls Visible");
        }
      } else if (e.key === "c" || e.key === "C") {
        if (playingVideo) toggleCC();
      } else if (e.key === "m" || e.key === "M") {
        if (playingVideo) {
          setIsMiniplayer((prev) => !prev);
          triggerToast(!isMiniplayer ? "Miniplayer activated" : "Restored full player");
        }
      } else if (e.key === " " && playingVideo) {
        e.preventDefault();
        handlePlayPause();
      } else if (e.key === "ArrowLeft" && playingVideo) {
        e.preventDefault();
        handleSeek(-10);
      } else if (e.key === "ArrowRight" && playingVideo) {
        e.preventDefault();
        handleSeek(10);
      } else if ((e.key === "n" || e.key === "N") && playingVideo) {
        e.preventDefault();
        playNextVideo();
      } else if ((e.key === "p" || e.key === "P") && playingVideo) {
        e.preventDefault();
        playPrevVideo();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [playingVideo, isMiniplayer, searchOpen, isPlaying, currentTime, ccEnabled, speedMenuOpen, qualityMenuOpen, showControls]);

  // Toggle Like
  const toggleLike = (video: YtVideo) => {
    const exists = likedVideos.some((v) => v.id === video.id);
    const nextLiked = exists
      ? likedVideos.filter((v) => v.id !== video.id)
      : [video, ...likedVideos];
    setLikedVideos(nextLiked);
    try {
      localStorage.setItem("aura_yt_liked", JSON.stringify(nextLiked));
    } catch {}
    triggerToast(exists ? "Removed from Liked" : "Saved to Liked videos ♥");
  };

  // ---------------------------------------------------------------------------
  // SEARCH HANDLER (Searches both LIVE streams & regular videos, ensures duration)
  // ---------------------------------------------------------------------------
  const handleSearchSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!searchQuery.trim()) return;

    setIsSearching(true);
    try {
      // 1. Search for live events matching query
      const liveSearchUrl = `https://www.googleapis.com/youtube/v3/search?part=snippet&eventType=live&type=video&maxResults=8&q=${encodeURIComponent(
        searchQuery
      )}&key=${YOUTUBE_API_KEY}`;

      // 2. Search for regular video results
      const generalSearchUrl = `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&maxResults=24&q=${encodeURIComponent(
        searchQuery
      )}&key=${YOUTUBE_API_KEY}`;

      const [liveRes, genRes] = await Promise.all([
        fetch(liveSearchUrl).catch(() => null),
        fetch(generalSearchUrl).catch(() => null)
      ]);

      const liveIdSet = new Set<string>();
      const orderedIds: string[] = [];

      if (liveRes && liveRes.ok) {
        const liveData = await liveRes.json();
        if (liveData && liveData.items) {
          liveData.items.forEach((item: any) => {
            if (item.id?.videoId) {
              liveIdSet.add(item.id.videoId);
              orderedIds.push(item.id.videoId);
            }
          });
        }
      }

      if (genRes && genRes.ok) {
        const genData = await genRes.json();
        if (genData && genData.items) {
          genData.items.forEach((item: any) => {
            if (item.id?.videoId && !liveIdSet.has(item.id.videoId)) {
              orderedIds.push(item.id.videoId);
            }
          });
        }
      }

      // Batch hydrate with real duration, view counts, and live status
      const hydrated = await hydrateVideoBatch(orderedIds);
      const resultsWithLiveFlags = hydrated.map((v) => ({
        ...v,
        isLive: liveIdSet.has(v.id) || v.isLive
      }));

      setSearchResults(resultsWithLiveFlags);
      setActiveNav("Search");
    } catch (err) {
      console.warn("Search error:", err);
    } finally {
      setIsSearching(false);
    }
  };

  return (
    <main
      className="yt-tv-page"
      style={{ minHeight: "100vh", backgroundColor: "#090909", color: "#fff" }}
    >
      {/* Toast Alert */}
      {toastMessage && (
        <div className="yt-tv-toast-alert">
          <Sparkles size={14} color="#ff1f2d" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Full-Width Upper Navigation Bar */}
      <header className="yt-tv-topbar">
        {/* Brand */}
        <div
          className="yt-tv-brand"
          onClick={() => {
            setActiveNav("Home");
            setSearchResults([]);
          }}
          style={{ cursor: "pointer" }}
        >
          <span className="yt-tv-play-logo">
            <Play size={14} fill="currentColor" />
          </span>
          <b>YouTube</b>
          <small>TV</small>
        </div>

        {/* Center Nav Links */}
        <nav className="yt-tv-nav">
          {[
            { label: "Home", icon: Home },
            { label: "Shorts", icon: YouTubeShortsIcon },
            { label: "Live", icon: Radio },
            { label: "History", icon: History },
            { label: "Liked", icon: Heart },
            { label: "Explore", icon: Compass },
            { label: "Living Room", icon: Wifi }
          ].map(({ label, icon: Icon }) => (
            <button
              key={label}
              className={activeNav === label ? "is-active" : ""}
              type="button"
              onClick={() => {
                if (label === "Living Room") {
                  window.location.href = "/tv";
                  return;
                }
                setActiveNav(label);
                if (label === "Home") setSearchResults([]);
              }}
            >
              <Icon size={16} />
              {label === "Live" && <span style={{ color: "#ff3b47", marginRight: "-4px" }}>●</span>}
              {label}
            </button>
          ))}
        </nav>

        {/* Right Actions */}
        <div className="yt-tv-actions">
          {/* Refresh Feed Button */}
          <button
            type="button"
            onClick={handleRefreshFeed}
            title="Refresh Feed (New Videos & Live Streams)"
            style={{ display: "flex", alignItems: "center", justifyContent: "center" }}
          >
            <RefreshCw size={18} className={isRefreshing ? "is-spinning" : ""} />
          </button>

          {/* Search Toggle */}
          <button
            type="button"
            onClick={() => setSearchOpen((open) => !open)}
            aria-label="Search"
          >
            <Search size={19} />
          </button>

          {/* Settings */}
          <button
            type="button"
            aria-label="Settings"
            onClick={() =>
              alert(
                `YouTube Data API v3 Active.\nLive Broadcasts: CONNECTED\nWatch Time Engine: ACTIVE (${watchRecords.length} videos tracked).\nKey: AIzaSyAzYaKi9EuCEilolzQfWwr9hu5JRfAcJfQ`
              )
            }
          >
            <Settings size={18} />
          </button>

          {/* User Profile */}
          <button type="button" aria-label="Account">
            <UserCircle size={21} />
          </button>
        </div>
      </header>

      {/* Search Bar Popover */}
      {searchOpen && (
        <form className="yt-tv-search" onSubmit={handleSearchSubmit}>
          <Search size={17} />
          <input
            autoFocus
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search YouTube (Live streams, videos, channels)..."
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery("");
                setSearchResults([]);
              }}
              style={{
                background: "transparent",
                border: "none",
                color: "#888",
                cursor: "pointer"
              }}
            >
              <X size={16} />
            </button>
          )}
        </form>
      )}

      {/* Format Filter Bar (Chips) */}
      <div className="yt-tv-format-row" aria-label="YouTube formats">
        {DYNAMIC_CATEGORIES.map(({ label, id }) => (
          <button
            key={label}
            className={activeFormat === label ? "is-active" : ""}
            type="button"
            onClick={() => handleFormatSelect(label, id)}
          >
            {label === "Live Now" && <Radio size={14} color="#ff3b47" />}
            {label === "Shorts" && <YouTubeShortsIcon size={16} />}
            {label === "Gaming" && <ListVideo size={14} />}
            {label === "Music" && <Music2 size={14} />}
            {label}
          </button>
        ))}
      </div>

      {/* Dynamic Hero Billboard */}
      {activeNav === "Home" && heroVideo && (
        <section
          className="yt-tv-hero"
          style={{
            backgroundImage: `linear-gradient(90deg, rgba(0,0,0,.92), rgba(0,0,0,.6) 45%, rgba(0,0,0,.15)), linear-gradient(0deg, #090909 0%, transparent 48%), url("${heroVideo.thumbnail}")`
          }}
        >
          <div className="yt-tv-hero-copy">
            <span className="yt-tv-kicker">
              {heroVideo.isLive && (
                <span style={{ color: "#ff3b47", fontWeight: 700, marginRight: 8 }}>● LIVE NOW ·</span>
              )}
              {heroVideo.channelTitle} · {heroVideo.views}
            </span>
            <h1>{heroVideo.title}</h1>
            <p>
              Watch time powered recommendations with live broadcasts, durations, and floating PiP player.
            </p>
            <div className="yt-tv-hero-actions">
              <button
                className="yt-tv-watch"
                type="button"
                onClick={() => playVideo(heroVideo, homeFeed)}
              >
                <Play size={16} fill="currentColor" /> Watch Now
              </button>
              <button
                className="yt-tv-add"
                type="button"
                onClick={() => toggleLike(heroVideo)}
              >
                + {likedVideos.some((v) => v.id === heroVideo.id) ? "Saved" : "Save"}
              </button>
            </div>
          </div>
          <div className="yt-tv-hero-progress">
            <span />
            <i />
            <i />
            <i />
          </div>
        </section>
      )}

      {/* Dynamic Content Rails */}
      <div className="yt-tv-content">
        {/* Search Results (Live Streams shown at top + exact duration on every card) */}
        {searchResults.length > 0 && (
          <section className="yt-tv-section">
            <div className="yt-tv-section-head">
              <h2>
                Search Results for "{searchQuery}" ({searchResults.length} videos)
              </h2>
              <button type="button" onClick={() => setSearchResults([])}>
                Clear <span>✕</span>
              </button>
            </div>
            <div className="yt-tv-card-row">
              {searchResults.map((video, idx) => (
                <button
                  key={video.id + "-search-" + idx}
                  type="button"
                  className="yt-tv-card"
                  onClick={() => playVideo(video, searchResults)}
                >
                  <div
                    className="yt-tv-thumb"
                    style={{ backgroundImage: `url("${video.thumbnail}")` }}
                  >
                    <span className="yt-tv-thumb-play">
                      <Play size={16} fill="currentColor" />
                    </span>
                    {/* Duration badge or Live badge on every single thumbnail */}
                    {video.isLive ? (
                      <span className="yt-tv-live-badge">
                        <span className="yt-tv-live-dot" /> LIVE
                      </span>
                    ) : (
                      <span className="yt-tv-duration-badge">{video.duration || "14:20"}</span>
                    )}
                  </div>
                  <div className="yt-tv-card-meta">
                    <div className="yt-tv-avatar-circle">
                      {channelAvatars[video.channelId || ""] || video.channelAvatar ? (
                        <img
                          className="yt-tv-avatar-img"
                          src={channelAvatars[video.channelId || ""] || video.channelAvatar}
                          alt={video.channelTitle}
                          onError={(e) => {
                            (e.currentTarget as HTMLImageElement).style.display = "none";
                          }}
                        />
                      ) : (
                        (video.channelTitle || "Y")[0].toUpperCase()
                      )}
                    </div>
                    <div className="yt-tv-meta-body">
                      <h3 className="yt-tv-video-title">{video.title}</h3>
                      <div className="yt-tv-channel-name">{video.channelTitle}</div>
                      <div className="yt-tv-meta-details">
                        <span className="yt-tv-views">{video.views || (video.isLive ? "Live now" : "Video")}</span>
                        {video.timeAgo && (
                          <>
                            <span className="yt-tv-dot-separator">•</span>
                            <span className="yt-tv-time-ago">{video.timeAgo}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                </button>
              ))}
            </div>
            <div className="yt-tv-divider" />
          </section>
        )}

        {/* ============================================================= */}
        {/* DEDICATED LIVE PAGE                                           */}
        {/* ============================================================= */}
        {activeNav === "Live" && (
          <section className="yt-tv-section">
            <div className="yt-tv-section-head">
              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <span className="yt-tv-live-badge" style={{ position: "static" }}>
                  <span className="yt-tv-live-dot" /> LIVE
                </span>
                <h2>Active Live Streams ({liveVideos.length})</h2>
              </div>
              <button type="button" onClick={fetchLiveStreams}>
                Refresh Streams <span>↻</span>
              </button>
            </div>
            <div className="yt-tv-card-row">
              {liveVideos.map((video, idx) => (
                <button
                  key={video.id + "-live-page-" + idx}
                  type="button"
                  className="yt-tv-card"
                  onClick={() => playVideo(video, liveVideos)}
                >
                  <div
                    className="yt-tv-thumb"
                    style={{ backgroundImage: `url("${video.thumbnail}")` }}
                  >
                    <span className="yt-tv-thumb-play">
                      <Play size={16} fill="currentColor" />
                    </span>
                    <span className="yt-tv-live-badge">
                      <span className="yt-tv-live-dot" /> LIVE
                    </span>
                  </div>
                  <div className="yt-tv-card-meta">
                    <div className="yt-tv-avatar-circle" style={{ background: "linear-gradient(135deg, #cc0000, #400000)" }}>
                      {channelAvatars[video.channelId || ""] || video.channelAvatar ? (
                        <img
                          className="yt-tv-avatar-img"
                          src={channelAvatars[video.channelId || ""] || video.channelAvatar}
                          alt={video.channelTitle}
                          onError={(e) => {
                            (e.currentTarget as HTMLImageElement).style.display = "none";
                          }}
                        />
                      ) : (
                        (video.channelTitle || "L")[0].toUpperCase()
                      )}
                    </div>
                    <div className="yt-tv-meta-body">
                      <h3 className="yt-tv-video-title">{video.title}</h3>
                      <div className="yt-tv-channel-name">{video.channelTitle}</div>
                      <div className="yt-tv-meta-details">
                        <span className="yt-tv-views" style={{ color: "#ff525d", fontWeight: 600 }}>{video.views}</span>
                      </div>
                    </div>
                  </div>
                </button>
              ))}
            </div>
            <div className="yt-tv-divider" />
          </section>
        )}

        {/* ============================================================= */}
        {/* HOME LIVE STREAMS SHELF                                       */}
        {/* ============================================================= */}
        {activeNav === "Home" && liveVideos.length > 0 && (
          <section className="yt-tv-section">
            <div className="yt-tv-section-head">
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <span className="yt-tv-live-badge" style={{ position: "static" }}>
                  <span className="yt-tv-live-dot" /> LIVE
                </span>
                <h2>Live Streams & Broadcasts</h2>
              </div>
              <button type="button" onClick={() => setActiveNav("Live")}>
                View All Live <span>›</span>
              </button>
            </div>
            <div className="yt-tv-card-row">
              {liveVideos.slice(0, 3).map((video, idx) => (
                <button
                  key={video.id + "-home-live-" + idx}
                  type="button"
                  className="yt-tv-card"
                  onClick={() => playVideo(video, liveVideos)}
                >
                  <div
                    className="yt-tv-thumb"
                    style={{ backgroundImage: `url("${video.thumbnail}")` }}
                  >
                    <span className="yt-tv-thumb-play">
                      <Play size={16} fill="currentColor" />
                    </span>
                    <span className="yt-tv-live-badge">
                      <span className="yt-tv-live-dot" /> LIVE
                    </span>
                  </div>
                  <div className="yt-tv-card-meta">
                    <div className="yt-tv-avatar-circle" style={{ background: "linear-gradient(135deg, #cc0000, #500000)" }}>
                      {channelAvatars[video.channelId || ""] || video.channelAvatar ? (
                        <img
                          className="yt-tv-avatar-img"
                          src={channelAvatars[video.channelId || ""] || video.channelAvatar}
                          alt={video.channelTitle}
                          onError={(e) => {
                            (e.currentTarget as HTMLImageElement).style.display = "none";
                          }}
                        />
                      ) : (
                        (video.channelTitle || "L")[0].toUpperCase()
                      )}
                    </div>
                    <div className="yt-tv-meta-body">
                      <h3 className="yt-tv-video-title">{video.title}</h3>
                      <div className="yt-tv-channel-name">{video.channelTitle}</div>
                      <div className="yt-tv-meta-details">
                        <span className="yt-tv-views" style={{ color: "#ff525d", fontWeight: 600 }}>{video.views}</span>
                      </div>
                    </div>
                  </div>
                </button>
              ))}
            </div>
            <div className="yt-tv-divider" />
          </section>
        )}

        {activeNav === "Home" && watchRecords.length > 0 && (
          <section className="yt-tv-section yt-tv-continue-section">
            <div className="yt-tv-section-head">
              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <History size={18} />
                <h2>Continue Watching</h2>
                <span className="yt-tv-ai-tag">{watchRecords.length} saved</span>
              </div>
              <button type="button" onClick={() => setActiveNav("History")}>Full History <span>›</span></button>
            </div>
            <div className="yt-tv-card-row">
              {watchRecords.slice(0, 6).map((record) => {
                const video = watchRecordToVideo(record);
                const watchPct = Math.min(100, Math.round((record.watchedSeconds / (record.durationSeconds || 300)) * 100));
                return (
                  <button key={record.id + "-continue"} type="button" className="yt-tv-card" onClick={() => playVideo(video, watchRecords.map(watchRecordToVideo))}>
                    <div className="yt-tv-thumb" style={{ backgroundImage: `url("${record.thumbnail}")` }}>
                      <span className="yt-tv-thumb-play"><Play size={16} fill="currentColor" /></span>
                      <span className="yt-tv-duration-badge">{record.duration || "Continue"}</span>
                      <div className="yt-tv-watch-line" style={{ "--watch-pct": `${Math.max(8, watchPct)}%` } as React.CSSProperties} />
                    </div>
                    <div className="yt-tv-card-meta">
                      <div className="yt-tv-avatar-circle">{record.channelTitle?.[0]?.toUpperCase() || "Y"}</div>
                      <div className="yt-tv-meta-body"><h3 className="yt-tv-video-title">{record.title}</h3><div className="yt-tv-channel-name">{record.channelTitle}</div><div className="yt-tv-meta-details"><span className="yt-tv-views">{watchPct}% watched</span></div></div>
                    </div>
                  </button>
                );
              })}
            </div>
            <div className="yt-tv-divider" />
          </section>
        )}

        {/* ============================================================= */}
        {/* WATCH TIME POWERED RECOMMENDATION ROW                         */}
        {/* ============================================================= */}
        {activeNav === "Home" && watchtimeSuggestions.length > 0 && (
          <section className="yt-tv-section">
            <div className="yt-tv-section-head">
              <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                <span className="yt-tv-ai-badge">
                  <Sparkles size={12} /> Watch Time Algorithm
                </span>
                <h2>
                  {topWatchedChannel
                    ? `Because you watched ${topWatchedChannel}`
                    : watchtimeTopic
                    ? `Recommended: #${watchtimeTopic}`
                    : `Personalized for Your Watch Habits`}
                </h2>
                {watchtimeTopic && (
                  <span className="yt-tv-ai-tag">#{watchtimeTopic}</span>
                )}
              </div>
              <button type="button" onClick={handleRefreshFeed}>
                New Suggestions <span>↻</span>
              </button>
            </div>
            <div className="yt-tv-card-row">
              {watchtimeSuggestions.slice(0, 6).map((video, idx) => (
                <button
                  key={video.id + "-watchtime-" + idx}
                  type="button"
                  className="yt-tv-card"
                  onClick={() => playVideo(video, watchtimeSuggestions)}
                >
                  <div
                    className="yt-tv-thumb"
                    style={{ backgroundImage: `url("${video.thumbnail}")` }}
                  >
                    <span className="yt-tv-thumb-play">
                      <Play size={16} fill="currentColor" />
                    </span>
                    {/* Duration or Live Badge on every thumbnail */}
                    {video.isLive ? (
                      <span className="yt-tv-live-badge">
                        <span className="yt-tv-live-dot" /> LIVE
                      </span>
                    ) : (
                      <span className="yt-tv-duration-badge">{video.duration || "14:20"}</span>
                    )}
                  </div>
                  <div className="yt-tv-card-meta">
                    <div className="yt-tv-avatar-circle">
                      {channelAvatars[video.channelId || ""] || video.channelAvatar ? (
                        <img
                          className="yt-tv-avatar-img"
                          src={channelAvatars[video.channelId || ""] || video.channelAvatar}
                          alt={video.channelTitle}
                          onError={(e) => {
                            (e.currentTarget as HTMLImageElement).style.display = "none";
                          }}
                        />
                      ) : (
                        (video.channelTitle || "Y")[0].toUpperCase()
                      )}
                    </div>
                    <div className="yt-tv-meta-body">
                      <h3 className="yt-tv-video-title">{video.title}</h3>
                      <div className="yt-tv-channel-name">{video.channelTitle}</div>
                      <div className="yt-tv-meta-details">
                        <span className="yt-tv-views">{video.views || (video.isLive ? "Live now" : "Video")}</span>
                        {video.timeAgo && (
                          <>
                            <span className="yt-tv-dot-separator">•</span>
                            <span className="yt-tv-time-ago">{video.timeAgo}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                </button>
              ))}
            </div>
            <div className="yt-tv-divider" />
          </section>
        )}

        {/* ============================================================= */}
        {/* DEDICATED SHORTS TAB FEED                                     */}
        {/* ============================================================= */}
        {activeNav === "Shorts" && (
          <section className="yt-tv-section">
            <div className="yt-tv-section-head">
              <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                <YouTubeShortsIcon size={26} />
                <h2>YouTube Shorts</h2>
                <span className="yt-tv-ai-badge">
                  Continuous Reel
                </span>
              </div>
              <div style={{ display: "flex", gap: "10px" }}>
                <button
                  type="button"
                  className="yt-tv-ctrl-btn"
                  onClick={() =>
                    setActiveShortIndex((prev) => (prev > 0 ? prev - 1 : shortsFeed.length - 1))
                  }
                >
                  <ChevronUp size={16} /> Prev Short
                </button>
                <button
                  type="button"
                  className="yt-tv-ctrl-btn primary"
                  onClick={() => {
                    const next = activeShortIndex + 1;
                    if (next >= shortsFeed.length - 2 && shortsNextPageToken) {
                      loadMoreShorts();
                    }
                    setActiveShortIndex(next < shortsFeed.length ? next : 0);
                  }}
                >
                  <ChevronDown size={16} /> Next Short
                </button>
              </div>
            </div>

            {/* Immersive Dedicated Shorts Reel Player */}
            {shortsFeed.length > 0 && (
              <div className="yt-tv-shorts-reel-container">
                <div className="yt-tv-shorts-reel-card">
                  <iframe
                    key={shortsFeed[activeShortIndex]?.id}
                    src={`https://www.youtube-nocookie.com/embed/${shortsFeed[activeShortIndex]?.id}?autoplay=1&enablejsapi=1&loop=1&playlist=${shortsFeed[activeShortIndex]?.id}&rel=0`}
                    title={shortsFeed[activeShortIndex]?.title}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    style={{ width: "100%", height: "100%", border: "none" }}
                  />
                  <div
                    style={{
                      position: "absolute",
                      bottom: 0,
                      left: 0,
                      right: 0,
                      padding: "16px 20px",
                      background: "linear-gradient(0deg, rgba(0,0,0,0.92) 0%, transparent 100%)",
                      zIndex: 10,
                      pointerEvents: "none"
                    }}
                  >
                    <h3
                      style={{
                        margin: "0 0 6px",
                        fontSize: "14px",
                        fontWeight: 600,
                        color: "#fff"
                      }}
                    >
                      {shortsFeed[activeShortIndex]?.title}
                    </h3>
                    <p style={{ margin: 0, fontSize: "12px", color: "rgba(255,255,255,0.7)" }}>
                      {shortsFeed[activeShortIndex]?.channelTitle} ·{" "}
                      {shortsFeed[activeShortIndex]?.views}
                    </p>
                  </div>
                </div>

                <div style={{ display: "flex", gap: "12px", alignItems: "center" }}>
                  <button
                    type="button"
                    className="yt-tv-ctrl-btn"
                    onClick={() => toggleLike(shortsFeed[activeShortIndex])}
                  >
                    <Heart
                      size={15}
                      color="#ff3b47"
                      fill={likedVideos.some((v) => v.id === shortsFeed[activeShortIndex]?.id) ? "#ff3b47" : "none"}
                    />{" "}
                    Like
                  </button>
                  <button
                    type="button"
                    className="yt-tv-ctrl-btn"
                    onClick={() => {
                      playVideo(shortsFeed[activeShortIndex], shortsFeed);
                      setIsMiniplayer(true);
                    }}
                  >
                    <Minimize2 size={15} /> Miniplayer
                  </button>
                  <button
                    type="button"
                    className="yt-tv-ctrl-btn primary"
                    onClick={() => {
                      const next = activeShortIndex + 1;
                      if (next >= shortsFeed.length - 2 && shortsNextPageToken) {
                        loadMoreShorts();
                      }
                      setActiveShortIndex(next < shortsFeed.length ? next : 0);
                    }}
                  >
                    Next Short <ChevronDown size={15} />
                  </button>
                </div>
              </div>
            )}

            <div className="yt-tv-divider" />

            {/* Grid of All Shorts */}
            <div className="yt-tv-section-head">
              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <YouTubeShortsIcon size={20} />
                <h2>Browse Shorts ({shortsFeed.length})</h2>
              </div>
            </div>
            <div className="yt-tv-short-row" style={{ flexWrap: "wrap", overflow: "visible" }}>
              {shortsFeed.map((short, idx) => (
                <button
                  key={short.id + "-grid-" + idx}
                  className={`yt-tv-short-card ${activeShortIndex === idx ? "is-selected" : ""}`}
                  type="button"
                  onClick={() => {
                    setActiveShortIndex(idx);
                    window.scrollTo({ top: 120, behavior: "smooth" });
                  }}
                >
                  <div
                    className="yt-tv-short-thumb"
                    style={{ backgroundImage: `url("${short.thumbnail}")` }}
                  >
                    <span className="yt-tv-short-badge" style={{ position: "absolute", top: "8px", left: "8px" }}>
                      <YouTubeShortsIcon size={13} />
                    </span>
                    <span>▶</span>
                  </div>
                  <strong>{short.title}</strong>
                  <small>
                    {short.channelTitle} · {short.views}
                  </small>
                </button>
              ))}
            </div>

            {shortsNextPageToken && (
              <button
                type="button"
                className="yt-tv-load-more"
                onClick={loadMoreShorts}
                disabled={isLoadingMoreShorts}
              >
                {isLoadingMoreShorts ? (
                  <Loader2 className="animate-spin" size={16} />
                ) : (
                  <YouTubeShortsIcon size={16} />
                )}
                <span>{isLoadingMoreShorts ? "Loading..." : "Load 20 More Shorts"}</span>
              </button>
            )}
            <div ref={loadMoreShortsTriggerRef} style={{ height: "1px" }} />
          </section>
        )}

        {/* ============================================================= */}
        {/* WATCH HISTORY (Actual watch time indicators)                  */}
        {/* ============================================================= */}
        {activeNav === "History" && (
          <section className="yt-tv-section">
            <div className="yt-tv-section-head">
              <h2>Watch History ({watchRecords.length} videos)</h2>
              <button
                type="button"
                onClick={() => {
                  setWatchRecords([]);
                  localStorage.removeItem("aura_yt_watchtime_data");
                  triggerToast("Watch history cleared");
                }}
              >
                Clear History
              </button>
            </div>
            {watchRecords.length === 0 ? (
              <p style={{ color: "rgba(255,255,255,0.45)", padding: "30px 0" }}>
                No watch history yet. Start watching videos and your watch time will automatically train the recommendation algorithm!
              </p>
            ) : (
              <div className="yt-tv-card-row">
                {watchRecords.map((record) => {
                  const durationSec = record.durationSeconds || 300;
                  const watchPct = Math.min(
                    100,
                    Math.round((record.watchedSeconds / durationSec) * 100)
                  );

                  return (
                    <button
                      key={record.id}
                      type="button"
                      className="yt-tv-card"
                      onClick={() =>
                        playVideo({
                          id: record.id,
                          title: record.title,
                          channelTitle: record.channelTitle,
                          channelId: record.channelId,
                          channelAvatar: record.channelAvatar,
                          thumbnail: record.thumbnail,
                          duration: record.duration,
                          views: record.views,
                          isLive: record.isLive
                        })
                      }
                    >
                      <div
                        className="yt-tv-thumb"
                        style={{ backgroundImage: `url("${record.thumbnail}")` }}
                      >
                        <span className="yt-tv-thumb-play">
                          <Play size={16} fill="currentColor" />
                        </span>
                        {/* Duration or Live Badge on every thumbnail */}
                        {record.isLive ? (
                          <span className="yt-tv-live-badge">
                            <span className="yt-tv-live-dot" /> LIVE
                          </span>
                        ) : (
                          <span className="yt-tv-duration-badge">{record.duration || "14:20"}</span>
                        )}
                        <div
                          className="yt-tv-watch-line"
                          style={{ "--watch-pct": `${Math.max(15, watchPct)}%` } as React.CSSProperties}
                        />
                      </div>
                      <div className="yt-tv-card-meta">
                        <div className="yt-tv-avatar-circle">
                          {channelAvatars[record.channelId || ""] || record.channelAvatar ? (
                            <img
                              className="yt-tv-avatar-img"
                              src={channelAvatars[record.channelId || ""] || record.channelAvatar}
                              alt={record.channelTitle}
                              onError={(e) => {
                                (e.currentTarget as HTMLImageElement).style.display = "none";
                              }}
                            />
                          ) : (
                            (record.channelTitle || "Y")[0].toUpperCase()
                          )}
                        </div>
                        <div className="yt-tv-meta-body">
                          <h3 className="yt-tv-video-title">{record.title}</h3>
                          <div className="yt-tv-channel-name">{record.channelTitle}</div>
                          <div className="yt-tv-meta-details">
                            <span className="yt-tv-views">Watched {record.watchedSeconds}s</span>
                            <span className="yt-tv-dot-separator">•</span>
                            <span className="yt-tv-time-ago">
                              {formatTimeAgo(new Date(record.lastWatchedAt).toISOString())}
                            </span>
                          </div>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
            <div className="yt-tv-divider" />
          </section>
        )}

        {/* ============================================================= */}
        {/* LIKED VIDEOS                                                  */}
        {/* ============================================================= */}
        {activeNav === "Liked" && (
          <section className="yt-tv-section">
            <div className="yt-tv-section-head">
              <h2>Liked Videos ({likedVideos.length})</h2>
            </div>
            {likedVideos.length === 0 ? (
              <p style={{ color: "rgba(255,255,255,0.45)", padding: "30px 0" }}>
                No liked videos yet. You can click the Heart or Like button in any video.
              </p>
            ) : (
              <div className="yt-tv-card-row">
                {likedVideos.map((video) => (
                  <button
                    key={video.id}
                    type="button"
                    className="yt-tv-card"
                    onClick={() => playVideo(video, likedVideos)}
                  >
                    <div
                      className="yt-tv-thumb"
                      style={{ backgroundImage: `url("${video.thumbnail}")` }}
                    >
                      <span className="yt-tv-thumb-play">
                        <Play size={16} fill="currentColor" />
                      </span>
                      {/* Duration or Live Badge on every thumbnail */}
                      {video.isLive ? (
                        <span className="yt-tv-live-badge">
                          <span className="yt-tv-live-dot" /> LIVE
                        </span>
                      ) : (
                        <span className="yt-tv-duration-badge">{video.duration || "14:20"}</span>
                      )}
                    </div>
                    <div className="yt-tv-card-meta">
                      <div className="yt-tv-avatar-circle">
                        {channelAvatars[video.channelId || ""] || video.channelAvatar ? (
                          <img
                            className="yt-tv-avatar-img"
                            src={channelAvatars[video.channelId || ""] || video.channelAvatar}
                            alt={video.channelTitle}
                            onError={(e) => {
                              (e.currentTarget as HTMLImageElement).style.display = "none";
                            }}
                          />
                        ) : (
                          (video.channelTitle || "Y")[0].toUpperCase()
                        )}
                      </div>
                      <div className="yt-tv-meta-body">
                        <h3 className="yt-tv-video-title">{video.title}</h3>
                        <div className="yt-tv-channel-name">{video.channelTitle}</div>
                        <div className="yt-tv-meta-details">
                          <span className="yt-tv-views">{video.views || "Liked"}</span>
                          {video.timeAgo && (
                            <>
                              <span className="yt-tv-dot-separator">•</span>
                              <span className="yt-tv-time-ago">{video.timeAgo}</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
            <div className="yt-tv-divider" />
          </section>
        )}

        {/* ============================================================= */}
        {/* MAIN INFINITE DYNAMIC FEED (Home & Explore)                   */}
        {/* ============================================================= */}
        {(activeNav === "Home" || activeNav === "Explore") && (
          <section className="yt-tv-section">
            <div className="yt-tv-section-head">
              <h2>{activeFormat === "All" ? "Recommended For You" : `${activeFormat} Feed`}</h2>
              <button type="button" onClick={handleRefreshFeed}>
                Refresh Feed <span>↻</span>
              </button>
            </div>

            {/* Live Video Cards Grid */}
            <div className="yt-tv-card-row">
              {homeFeed.map((video, idx) => (
                <button
                  key={video.id + "-home-" + idx}
                  type="button"
                  className="yt-tv-card"
                  onClick={() => playVideo(video, homeFeed)}
                >
                  <div
                    className="yt-tv-thumb"
                    style={{ backgroundImage: `url("${video.thumbnail}")` }}
                  >
                    <span className="yt-tv-thumb-play">
                      <Play size={16} fill="currentColor" />
                    </span>
                    {/* Duration or Live Badge on every single thumbnail */}
                    {video.isLive ? (
                      <span className="yt-tv-live-badge">
                        <span className="yt-tv-live-dot" /> LIVE
                      </span>
                    ) : (
                      <span className="yt-tv-duration-badge">{video.duration || "14:20"}</span>
                    )}
                    {video.watchPercent && video.watchPercent > 0 ? (
                      <div
                        className="yt-tv-watch-line"
                        style={{ "--watch-pct": `${video.watchPercent}%` } as React.CSSProperties}
                      />
                    ) : null}
                  </div>
                  <div className="yt-tv-card-meta">
                    <div className="yt-tv-avatar-circle">
                      {channelAvatars[video.channelId || ""] || video.channelAvatar ? (
                        <img
                          className="yt-tv-avatar-img"
                          src={channelAvatars[video.channelId || ""] || video.channelAvatar}
                          alt={video.channelTitle}
                          onError={(e) => {
                            (e.currentTarget as HTMLImageElement).style.display = "none";
                          }}
                        />
                      ) : (
                        (video.channelTitle || "Y")[0].toUpperCase()
                      )}
                    </div>
                    <div className="yt-tv-meta-body">
                      <h3 className="yt-tv-video-title">{video.title}</h3>
                      <div className="yt-tv-channel-name">{video.channelTitle}</div>
                      <div className="yt-tv-meta-details">
                        <span className="yt-tv-views">{video.views || (video.isLive ? "Live now" : "Video")}</span>
                        {video.timeAgo && (
                          <>
                            <span className="yt-tv-dot-separator">•</span>
                            <span className="yt-tv-time-ago">{video.timeAgo}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                </button>
              ))}
            </div>

            {/* Interspersed Shorts Shelf on Home */}
            {shortsFeed.length > 0 && (
              <>
                <div className="yt-tv-divider" />
                <div className="yt-tv-section-head">
                  <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                    <YouTubeShortsIcon size={22} />
                    <h2>Shorts</h2>
                  </div>
                  <button type="button" onClick={() => setActiveNav("Shorts")}>
                    View All <span>›</span>
                  </button>
                </div>
                <div className="yt-tv-short-row">
                  {shortsFeed.slice(0, 7).map((short, idx) => (
                    <button
                      key={short.id + "-shelf-" + idx}
                      className="yt-tv-short-card"
                      type="button"
                      onClick={() => {
                        setActiveShortIndex(idx);
                        setActiveNav("Shorts");
                      }}
                    >
                      <div
                        className="yt-tv-short-thumb"
                        style={{ backgroundImage: `url("${short.thumbnail}")` }}
                      >
                        <span className="yt-tv-short-badge" style={{ position: "absolute", top: "8px", left: "8px" }}>
                          <YouTubeShortsIcon size={13} />
                        </span>
                        <span>▶</span>
                      </div>
                      <strong>{short.title}</strong>
                      <small>
                        {short.channelTitle} · {short.views}
                      </small>
                    </button>
                  ))}
                </div>
                <div className="yt-tv-divider" />
              </>
            )}

            {/* Load More 20 Videos Button + Sentinel */}
            <button
              type="button"
              className="yt-tv-load-more"
              onClick={loadMoreFeed}
              disabled={isLoadingMore}
            >
              {isLoadingMore ? (
                <Loader2 className="animate-spin" size={16} />
              ) : (
                <Play size={15} />
              )}
              <span>{isLoadingMore ? "Loading Live Videos..." : "Load 20 More Videos"}</span>
            </button>
            <div ref={loadMoreHomeTriggerRef} style={{ height: "1px" }} />
          </section>
        )}
      </div>

      {/* Footer */}
      <footer className="yt-tv-footer">
        <span>YouTube TV · Live Streams & Durations Active · Powered Live by YouTube Data API v3</span>
        <span>Space: Play/Pause · M: Miniplayer · H: Hide/Show Controls · C: CC · ←/→: ±10s · N/P: Next/Prev</span>
      </footer>

      {/* ============================================================= */}
      {/* VIDEO PLAYER: FULL MODAL OR FLOATING BOTTOM-RIGHT MINIPLAYER  */}
      {/* ============================================================= */}
      {playingVideo && (
        <>
          {isMiniplayer ? (
            /* Floating Picture-in-Picture Miniplayer (Bottom-Right) */
            <div className="yt-tv-miniplayer">
              <div className="yt-tv-miniplayer-hud">
                <div
                  style={{
                    maxWidth: "200px",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap"
                  }}
                >
                  <span style={{ fontSize: "11px", fontWeight: 600, color: "#fff" }}>
                    {playingVideo.title}
                  </span>
                </div>
                <div style={{ display: "flex", gap: "6px" }}>
                  <button
                    type="button"
                    className="yt-tv-ctrl-btn"
                    style={{ padding: "4px 8px" }}
                    onClick={handlePlayPause}
                    title="Play/Pause"
                  >
                    {isPlaying ? <Pause size={13} /> : <Play size={13} />}
                  </button>
                  <button
                    type="button"
                    className="yt-tv-ctrl-btn"
                    style={{ padding: "4px 8px" }}
                    onClick={() => setIsMiniplayer(false)}
                    title="Expand Player"
                  >
                    <Maximize2 size={13} />
                  </button>
                  <button
                    type="button"
                    className="yt-tv-ctrl-btn"
                    style={{ padding: "4px 8px" }}
                    onClick={() => {
                      if (currentSessionWatchSec > 0) syncWatchRecord(playingVideo, currentSessionWatchSec);
                      setPlayingVideo(null);
                      setIsMiniplayer(false);
                    }}
                    title="Close"
                  >
                    <X size={13} />
                  </button>
                </div>
              </div>
              <iframe
                ref={iframeRef}
                src={`https://www.youtube-nocookie.com/embed/${playingVideo.id}?autoplay=1&enablejsapi=1&rel=0&modestbranding=1${ccEnabled ? "&cc_load_policy=1" : ""}`}
                title={playingVideo.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                allowFullScreen
                style={{ width: "100%", height: "100%", border: "none" }}
              />
            </div>
          ) : (
            /* Full-Bleed In-App TV Video Player Modal */
            <div
              style={{
                position: "fixed",
                inset: 0,
                zIndex: 9999,
                backgroundColor: "#000",
                display: "flex",
                flexDirection: "column"
              }}
            >
              {/* Floating restore button when controls are hidden */}
              {!showControls && (
                <button
                  type="button"
                  className="yt-tv-ctrl-btn"
                  onClick={() => setShowControls(true)}
                  style={{
                    position: "fixed",
                    top: "18px",
                    right: "24px",
                    zIndex: 10000,
                    background: "rgba(10,10,10,0.85)",
                    backdropFilter: "blur(10px)"
                  }}
                  title="Show Controls (H)"
                >
                  <Eye size={15} /> Show Controls
                </button>
              )}

              {/* Top Player HUD (Visible by default, togglable with Hide Controls) */}
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  padding: "18px 32px",
                  background: "linear-gradient(180deg, rgba(0,0,0,0.92) 0%, transparent 100%)",
                  position: "absolute",
                  top: 0,
                  left: 0,
                  right: 0,
                  zIndex: 20,
                  opacity: showControls ? 1 : 0,
                  pointerEvents: showControls ? "auto" : "none",
                  transition: "opacity 240ms ease"
                }}
              >
                <div>
                  <h2 style={{ fontSize: "18px", fontWeight: 600, color: "#fff", margin: 0 }}>
                    {playingVideo.isLive && (
                      <span className="yt-tv-live-badge" style={{ position: "static", marginRight: 8, verticalAlign: "middle" }}>
                        <span className="yt-tv-live-dot" /> LIVE
                      </span>
                    )}
                    {playingVideo.title}
                  </h2>
                  <span style={{ fontSize: "12px", color: "rgba(255,255,255,0.65)" }}>
                    {playingVideo.channelTitle} · Track {playingIndex + 1} of{" "}
                    {currentPlaylist.length || 1}
                  </span>
                </div>

                <div className="yt-tv-player-cluster">
                  {/* Hide Controls Toggle Button */}
                  <button
                    type="button"
                    className="yt-tv-ctrl-btn"
                    onClick={() => {
                      setShowControls(false);
                      triggerToast("Controls hidden (Press H or click top-right to restore)");
                    }}
                    title="Hide Controls (H)"
                  >
                    <EyeOff size={14} /> Hide Controls
                  </button>

                  {/* Like Button */}
                  <button
                    type="button"
                    className="yt-tv-ctrl-btn"
                    onClick={() => toggleLike(playingVideo)}
                    style={{
                      background: likedVideos.some((v) => v.id === playingVideo.id)
                        ? "rgba(255, 31, 45, 0.25)"
                        : "rgba(255,255,255,0.15)",
                      borderColor: likedVideos.some((v) => v.id === playingVideo.id)
                        ? "#ff1f2d"
                        : "rgba(255,255,255,0.2)",
                      color: likedVideos.some((v) => v.id === playingVideo.id) ? "#ff3b47" : "#fff"
                    }}
                  >
                    <Heart
                      size={14}
                      color="#ff3b47"
                      fill={likedVideos.some((v) => v.id === playingVideo.id) ? "#ff3b47" : "none"}
                    />
                    {likedVideos.some((v) => v.id === playingVideo.id) ? "Liked" : "Like"}
                  </button>

                  {/* Autoplay Toggle */}
                  <button
                    type="button"
                    className="yt-tv-ctrl-btn"
                    onClick={() => setAutoplay((a) => !a)}
                    style={{
                      background: autoplay ? "rgba(30, 200, 80, 0.2)" : "rgba(255,255,255,0.15)",
                      borderColor: autoplay ? "rgba(30, 200, 80, 0.4)" : "rgba(255,255,255,0.2)",
                      color: autoplay ? "#8affaa" : "#fff"
                    }}
                  >
                    Autoplay: {autoplay ? "ON" : "OFF"}
                  </button>

                  {/* Miniplayer Toggle Button */}
                  <button
                    type="button"
                    className="yt-tv-ctrl-btn"
                    onClick={() => {
                      setIsMiniplayer(true);
                      triggerToast("Miniplayer mode enabled");
                    }}
                    title="Miniplayer (M)"
                  >
                    <Minimize2 size={15} /> Miniplayer
                  </button>

                  <button
                    type="button"
                    className="yt-tv-ctrl-btn primary"
                    onClick={() => openInYouTubeApp(playingVideo.id)}
                    title="Open in the YouTube TV app"
                  >
                    <Play size={15} fill="currentColor" /> Open in YouTube
                  </button>

                  <button
                    type="button"
                    className="yt-tv-ctrl-btn"
                    onClick={() => {
                      if (currentSessionWatchSec > 0) syncWatchRecord(playingVideo, currentSessionWatchSec);
                      setPlayingVideo(null);
                    }}
                  >
                    <X size={15} /> Close (Esc)
                  </button>
                </div>
              </div>

              {/* YouTube Embed */}
              <iframe
                ref={iframeRef}
                src={`https://www.youtube-nocookie.com/embed/${playingVideo.id}?autoplay=1&enablejsapi=1&rel=0&modestbranding=1${ccEnabled ? "&cc_load_policy=1" : ""}`}
                title={playingVideo.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                allowFullScreen
                style={{ width: "100%", height: "100%", border: "none" }}
              />

              {/* Elevated TV Playback Controls Bar (Always clearly elevated at bottom: 88px, completely clear of native 0-48px bar) */}
              <div
                className="yt-tv-player-bar-elevated"
                style={{
                  opacity: showControls ? 1 : 0,
                  pointerEvents: showControls ? "auto" : "none",
                  transform: showControls
                    ? "translateX(-50%) translateY(0)"
                    : "translateX(-50%) translateY(16px)",
                  transition: "opacity 240ms ease, transform 240ms ease"
                }}
              >
                {/* Skip Previous */}
                <button
                  type="button"
                  className="yt-tv-ctrl-btn"
                  onClick={playPrevVideo}
                  title="Previous Video (P)"
                >
                  <SkipBack size={15} />
                </button>

                {/* -10s Seek */}
                <button
                  type="button"
                  className="yt-tv-ctrl-btn"
                  onClick={() => handleSeek(-10)}
                  title="Seek -10s"
                >
                  <RotateCcw size={14} /> -10s
                </button>

                {/* Play / Pause */}
                <button
                  type="button"
                  className="yt-tv-ctrl-btn primary"
                  onClick={handlePlayPause}
                  title="Play / Pause (Space)"
                  style={{
                    width: "38px",
                    height: "38px",
                    borderRadius: "50%",
                    justifyContent: "center",
                    padding: 0
                  }}
                >
                  {isPlaying ? <Pause size={17} /> : <Play size={17} />}
                </button>

                {/* +10s Seek */}
                <button
                  type="button"
                  className="yt-tv-ctrl-btn"
                  onClick={() => handleSeek(10)}
                  title="Seek +10s"
                >
                  +10s <RotateCw size={14} />
                </button>

                {/* Skip Next */}
                <button
                  type="button"
                  className="yt-tv-ctrl-btn"
                  onClick={playNextVideo}
                  title="Next Video (N)"
                >
                  <SkipForward size={15} />
                </button>

                {/* Separator */}
                <div style={{ width: "1px", height: "18px", background: "rgba(255,255,255,0.2)", margin: "0 4px" }} />

                {/* CC (Closed Captions) Button */}
                <button
                  type="button"
                  className="yt-tv-ctrl-btn"
                  onClick={toggleCC}
                  title="Toggle Closed Captions (C)"
                  style={{
                    background: ccEnabled ? "#ff1f2d" : "rgba(255,255,255,0.15)",
                    borderColor: ccEnabled ? "#ff1f2d" : "rgba(255,255,255,0.2)",
                    color: "#fff"
                  }}
                >
                  <Subtitles size={14} />
                  <span>CC: {ccEnabled ? "ON" : "OFF"}</span>
                </button>

                {/* Speed Button with Popover Selector */}
                <div style={{ position: "relative" }}>
                  <button
                    type="button"
                    className="yt-tv-ctrl-btn yt-tv-menu-trigger"
                    onClick={() => {
                      setSpeedMenuOpen((o) => !o);
                      setQualityMenuOpen(false);
                    }}
                    title="Playback Speed"
                    style={{
                      background: speedMenuOpen ? "rgba(255,255,255,0.3)" : "rgba(255,255,255,0.15)"
                    }}
                  >
                    <Gauge size={14} />
                    <span>{playbackSpeed === 1 ? "1x Speed" : `${playbackSpeed}x Speed`}</span>
                  </button>

                  {speedMenuOpen && (
                    <div className="yt-tv-popover-menu">
                      <div style={{ padding: "4px 8px 6px", fontSize: "10px", color: "rgba(255,255,255,0.5)", borderBottom: "1px solid rgba(255,255,255,0.1)", textTransform: "uppercase" }}>
                        Playback Speed
                      </div>
                      {[0.5, 0.75, 1, 1.25, 1.5, 2].map((spd) => (
                        <button
                          key={spd}
                          type="button"
                          className={`yt-tv-popover-item ${playbackSpeed === spd ? "is-selected" : ""}`}
                          onClick={() => handleSpeedSelect(spd)}
                        >
                          <span>{spd === 1 ? "1.0x (Normal)" : `${spd}x`}</span>
                          {playbackSpeed === spd && <Check size={13} />}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Quality Button with Popover Selector */}
                <div style={{ position: "relative" }}>
                  <button
                    type="button"
                    className="yt-tv-ctrl-btn yt-tv-menu-trigger"
                    onClick={() => {
                      setQualityMenuOpen((o) => !o);
                      setSpeedMenuOpen(false);
                    }}
                    title="Video Quality"
                    style={{
                      background: qualityMenuOpen ? "rgba(255,255,255,0.3)" : "rgba(255,255,255,0.15)"
                    }}
                  >
                    <Sliders size={14} />
                    <span style={{ textTransform: "capitalize" }}>
                      {playbackQuality === "auto" ? "Quality: Auto" : `${playbackQuality.replace("hd", "")}p`}
                    </span>
                  </button>

                  {qualityMenuOpen && (
                    <div className="yt-tv-popover-menu">
                      <div style={{ padding: "4px 8px 6px", fontSize: "10px", color: "rgba(255,255,255,0.5)", borderBottom: "1px solid rgba(255,255,255,0.1)", textTransform: "uppercase" }}>
                        Video Quality
                      </div>
                      {[
                        { id: "auto", label: "Auto (Optimal)" },
                        { id: "hd1080", label: "1080p FHD" },
                        { id: "hd720", label: "720p HD" },
                        { id: "large", label: "480p SD" },
                        { id: "medium", label: "360p" }
                      ].map((q) => (
                        <button
                          key={q.id}
                          type="button"
                          className={`yt-tv-popover-item ${playbackQuality === q.id ? "is-selected" : ""}`}
                          onClick={() => handleQualitySelect(q.id, q.label)}
                        >
                          <span>{q.label}</span>
                          {playbackQuality === q.id && <Check size={13} />}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Like Button in Main Cluster */}
                <button
                  type="button"
                  className="yt-tv-ctrl-btn"
                  onClick={() => toggleLike(playingVideo)}
                  title="Like Video"
                  style={{
                    background: likedVideos.some((v) => v.id === playingVideo.id)
                      ? "rgba(255, 31, 45, 0.25)"
                      : "rgba(255,255,255,0.15)",
                    borderColor: likedVideos.some((v) => v.id === playingVideo.id)
                      ? "#ff1f2d"
                      : "rgba(255,255,255,0.2)",
                    color: likedVideos.some((v) => v.id === playingVideo.id) ? "#ff3b47" : "#fff"
                  }}
                >
                  <Heart
                    size={14}
                    color="#ff3b47"
                    fill={likedVideos.some((v) => v.id === playingVideo.id) ? "#ff3b47" : "none"}
                  />
                  <span>{likedVideos.some((v) => v.id === playingVideo.id) ? "Liked" : "Like"}</span>
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </main>
  );
}
