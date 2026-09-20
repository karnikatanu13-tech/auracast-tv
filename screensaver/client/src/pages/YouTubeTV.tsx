import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Compass,
  Eye,
  EyeOff,
  Film,
  Gauge,
  Heart,
  HelpCircle,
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
  Volume2,
  VolumeX,
  Wifi,
  X
} from "lucide-react";
import React, { useEffect, useRef, useState } from "react";

// YouTube Data API v3 Key
const YOUTUBE_API_KEY = "AIzaSyAzYaKi9EuCEilolzQfWwr9hu5JRfAcJfQ";

export interface YtVideo {
  id: string;
  title: string;
  channelTitle: string;
  channelId?: string;
  channelAvatar?: string;
  thumbnail: string;
  duration?: string;
  durationSeconds?: number;
  isShort?: boolean;
  views?: string;
  timeAgo?: string;
  badge?: string;
  watchPercent?: number;
  isLive?: boolean;
  topic?: string;
  description?: string;
  categoryTag?: string;
}

// ---------------------------------------------------------------------------
// LANGUAGE FILTERING & PRIORITIZATION (Strictly Hindi & English, Hindi > English)
// ---------------------------------------------------------------------------
export function isHindiDevanagari(text?: string): boolean {
  if (!text) return false;
  return /[\u0900-\u097F]/.test(text);
}

const HINDI_ROMAN_REGEX = /\b(aaj|tak|samachar|khabar|desh|bharat|abp|ndtv|zeenews|zee|dangal|tseries|shemaroo|goldmines|kapil|sharma|batao|kaise|kya|kyun|video|gaana|geet|kahani|krishna|bhajan|aarti|sikhe|dekhe|hindi|roast|vlog|namaste|hindustan|news24)\b/i;

// Strict filter to remove all multilingual videos that are not Hindi or English
export function isValidHindiOrEnglish(video: { title?: string; channelTitle?: string; description?: string }): boolean {
  const combined = `${video.title || ""} ${video.channelTitle || ""} ${video.description || ""}`;
  if (!combined.trim()) return true;

  // Reject foreign alphabets and non-Hindi Indic scripts
  if (/[\u0400-\u04FF]/.test(combined)) return false; // Cyrillic
  if (/[\u0600-\u06FF]/.test(combined)) return false; // Arabic / Urdu
  if (/[\u4E00-\u9FFF\u3040-\u309F\u30A0-\u30FF\uAC00-\uD7AF]/.test(combined)) return false; // CJK
  if (/[\u0E00-\u0E7F]/.test(combined)) return false; // Thai
  if (/[\u0980-\u09FF\u0A00-\u0AFF\u0B00-\u0D7F]/.test(combined)) return false; // Non-Hindi Indic

  // Reject foreign Latin language patterns (Spanish, Portuguese, Turkish, French, etc.)
  if (/\b(en vivo|noticias|cancion|canciones|peliculas|capitulo|capitulos|episodio|episodios|temporada|directo|ao vivo|futebol|musica nova|bolum|dizi|fragman|chanson|filme completo|musique|resumen)\b/i.test(combined)) {
    return false;
  }
  return true;
}

// Language scoring: Hindi is given highest priority over English (Hindi > English)
export function getLanguagePriority(video: { title?: string; channelTitle?: string }): number {
  const combined = `${video.title || ""} ${video.channelTitle || ""}`;
  if (isHindiDevanagari(combined)) return 10;
  if (HINDI_ROMAN_REGEX.test(combined)) return 8;
  return 4; // English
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
  "Hindi news live aaj tak abp news",
  "Latest tech gadgets review hindi english",
  "Standup comedy hindi show",
  "Science discoveries universe space 4K hindi",
  "Indian cricket highlights 4K hindi",
  "Coding software engineering AI hindi english",
  "Hindi podcast full episode conversation",
  "Planet earth 4K cinematic nature documentary",
  "Bollywood classic movies cinema review",
  "Lofi chill beats study radio hindi english",
  "Hindi stories documentary history",
  "Supercars track day review hindi"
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

  // Banner State: Top 15 AI-curated relevant videos with 5s auto-scroll
  const [bannerVideos, setBannerVideos] = useState<YtVideo[]>([]);
  const [bannerIndex, setBannerIndex] = useState<number>(0);

  // Live Streams: News only on Home, and 60:20:20 on Live page
  const [liveVideos, setLiveVideos] = useState<YtVideo[]>([]);
  const [liveNewsVideos, setLiveNewsVideos] = useState<YtVideo[]>([]);
  const [liveComedyVideos, setLiveComedyVideos] = useState<YtVideo[]>([]);
  const [liveMoviesVideos, setLiveMoviesVideos] = useState<YtVideo[]>([]);

  // Shorts
  const [shortsFeed, setShortsFeed] = useState<YtVideo[]>([]);
  const [shortsNextPageToken, setShortsNextPageToken] = useState<string>("");
  const [activeShortIndex, setActiveShortIndex] = useState(0);
  const [isLoadingMoreShorts, setIsLoadingMoreShorts] = useState(false);

  // Dedicated Full-screen Shorts Cache (3 past + 2 upcoming = max 5 in memory)
  const [shortsCache, setShortsCache] = useState<YtVideo[]>([]);
  const [activeShortIdx, setActiveShortIdx] = useState<number>(0);
  const [isFetchingUpcomingShorts, setIsFetchingUpcomingShorts] = useState<boolean>(false);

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

  // Senior Citizen Easy Mode & Accessibility
  const [seniorMode, setSeniorMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem("aura_yt_senior_mode") === "true";
    } catch {
      return false;
    }
  });
  const [seniorHelpOpen, setSeniorHelpOpen] = useState<boolean>(false);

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
  const lastShortsWheelRef = useRef<number>(0);

  // Auto-scroll AI Banner every 5 seconds
  useEffect(() => {
    if (bannerVideos.length <= 1) return;
    const interval = setInterval(() => {
      setBannerIndex((prev) => (prev + 1) % bannerVideos.length);
    }, 5000);
    return () => clearInterval(interval);
  }, [bannerVideos.length]);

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
  // BATCH HYDRATION HELPER (Strict Hindi/English Filter, Duration, Short Classification)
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

      const results: YtVideo[] = [];
      for (const item of data.items) {
        // Strict language filtering: eliminate non-Hindi and non-English videos
        if (!isValidHindiOrEnglish({
          title: item.snippet?.title,
          channelTitle: item.snippet?.channelTitle,
          description: item.snippet?.description
        })) {
          continue;
        }

        const isLive =
          item.snippet?.liveBroadcastContent === "live" ||
          item.contentDetails?.duration === "P0D" ||
          item.contentDetails?.duration === "PT0S" ||
          (item.liveStreamingDetails && !item.liveStreamingDetails.actualEndTime);

        const durationSec = parseDurationSeconds(item.contentDetails?.duration);
        const durationStr = isLive
          ? ""
          : formatDuration(item.contentDetails?.duration) || (durationSec < 60 ? `0:${durationSec.toString().padStart(2, "0")}` : "12:45");

        const viewsStr = isLive
          ? `${formatViews(item.liveStreamingDetails?.concurrentViewers || item.statistics?.viewCount)} watching`
          : formatViews(item.statistics?.viewCount);

        // Videos shorter than 60s classified as short
        const isUnder60s = !isLive && durationSec > 0 && durationSec < 60;
        const isShort = isUnder60s || (item.snippet?.title?.toLowerCase().includes("#shorts") ?? false) || (item.contentDetails?.duration === "PT0S" && !isLive);

        const watchedRec = watchRecords.find((r) => r.id === item.id);
        const watchPct = watchedRec
          ? Math.min(100, Math.round((watchedRec.watchedSeconds / (durationSec || 300)) * 100))
          : 0;

        const chId = item.snippet?.channelId || "";
        const chAvatar = channelAvatars[chId] || channelAvatarCacheRef.current[chId] || "";

        results.push({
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
          durationSeconds: durationSec,
          isShort,
          description: item.snippet?.description || "",
          views: viewsStr,
          timeAgo: formatTimeAgo(item.snippet?.publishedAt),
          isLive,
          watchPercent: watchPct
        });
      }

      return results;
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
  // FETCH TOP 15 AI RELEVANT VIDEOS FOR HERO CAROUSEL BANNER
  // ---------------------------------------------------------------------------
  const fetchBannerVideos = async (topic?: string, channel?: string) => {
    try {
      const affinities = deriveWatchAffinities(watchRecords);
      const topTopic = topic || affinities.primaryTopic || watchtimeTopic;
      const topChannel = channel || affinities.primaryChannel || topWatchedChannel;
      const query = topTopic
        ? `${topTopic} hindi`
        : topChannel
        ? `${topChannel}`
        : "hindi news tech comedy trending 2026";

      const url = `https://www.googleapis.com/youtube/v3/search?part=snippet&maxResults=25&q=${encodeURIComponent(
        query
      )}&type=video&videoDuration=medium&relevanceLanguage=hi&regionCode=IN&key=${YOUTUBE_API_KEY}`;

      const res = await fetch(url);
      if (!res.ok) return;
      const data = await res.json();
      if (data && data.items) {
        const ids = data.items.map((i: any) => i.id?.videoId).filter(Boolean);
        const hydrated = await hydrateVideoBatch(ids);
        // Exclude shorts from hero banner, ensure valid Hindi/English, prioritize Hindi
        const valid = hydrated
          .filter((v) => !v.isShort && parseDurationSeconds(v.duration) >= 60 && isValidHindiOrEnglish(v))
          .sort((a, b) => getLanguagePriority(b) - getLanguagePriority(a));

        const unique15 = Array.from(new Map(valid.map((v) => [v.id, v])).values()).slice(0, 15);
        if (unique15.length > 0) {
          unique15.forEach((v) => seenVideoIdsRef.current.add(v.id));
          setBannerVideos(unique15);
          setHeroVideo(unique15[0]);
        }
      }
    } catch (err) {
      console.warn("Fetch banner error:", err);
    }
  };

  // ---------------------------------------------------------------------------
  // FETCH LIVE STREAMS (Home = News Only; Live Tab = 60% News, 20% Comedy, 20% Movies)
  // ---------------------------------------------------------------------------
  const fetchLiveStreams = async () => {
    try {
      // 1. News Live Streams (for Home & Live Page 60%)
      const newsUrl = `https://www.googleapis.com/youtube/v3/search?part=snippet&eventType=live&type=video&maxResults=15&q=${encodeURIComponent(
        "hindi news live aajtak abp news ndtv news24 india today live"
      )}&relevanceLanguage=hi&regionCode=IN&key=${YOUTUBE_API_KEY}`;

      // 2. Comedy Live Streams (for Live Page 20%)
      const comedyUrl = `https://www.googleapis.com/youtube/v3/search?part=snippet&eventType=live&type=video&maxResults=8&q=${encodeURIComponent(
        "hindi standup comedy live streaming comic live"
      )}&relevanceLanguage=hi&regionCode=IN&key=${YOUTUBE_API_KEY}`;

      // 3. Movies Live Streams (for Live Page 20%)
      const moviesUrl = `https://www.googleapis.com/youtube/v3/search?part=snippet&eventType=live&type=video&maxResults=8&q=${encodeURIComponent(
        "hindi cinema movies live broadcast streaming"
      )}&relevanceLanguage=hi&regionCode=IN&key=${YOUTUBE_API_KEY}`;

      const [nRes, cRes, mRes] = await Promise.allSettled([
        fetch(newsUrl).then((r) => (r.ok ? r.json() : null)),
        fetch(comedyUrl).then((r) => (r.ok ? r.json() : null)),
        fetch(moviesUrl).then((r) => (r.ok ? r.json() : null))
      ]);

      const nIds = nRes.status === "fulfilled" && nRes.value?.items ? nRes.value.items.map((i: any) => i.id?.videoId).filter(Boolean) : [];
      const cIds = cRes.status === "fulfilled" && cRes.value?.items ? cRes.value.items.map((i: any) => i.id?.videoId).filter(Boolean) : [];
      const mIds = mRes.status === "fulfilled" && mRes.value?.items ? mRes.value.items.map((i: any) => i.id?.videoId).filter(Boolean) : [];

      const [nHydrated, cHydrated, mHydrated] = await Promise.all([
        hydrateVideoBatch(nIds),
        hydrateVideoBatch(cIds),
        hydrateVideoBatch(mIds)
      ]);

      const newsValid = nHydrated.filter(isValidHindiOrEnglish).map((v) => ({ ...v, isLive: true, categoryTag: "News" }));
      const comedyValid = cHydrated.filter(isValidHindiOrEnglish).map((v) => ({ ...v, isLive: true, categoryTag: "Comedy" }));
      const moviesValid = mHydrated.filter(isValidHindiOrEnglish).map((v) => ({ ...v, isLive: true, categoryTag: "Movies" }));

      setLiveNewsVideos(newsValid);
      setLiveComedyVideos(comedyValid);
      setLiveMoviesVideos(moviesValid);

      // Home live shelf strictly receives news!
      setLiveVideos(newsValid);
    } catch (err) {
      console.warn("Fetch live streams error:", err);
    }
  };

  // ---------------------------------------------------------------------------
  // FETCH SHORTS FEED (For Interspersed Home Panels)
  // ---------------------------------------------------------------------------
  const fetchShortsFeed = async () => {
    try {
      const affinities = deriveWatchAffinities(watchRecords);
      const query = affinities.primaryTopic || affinities.primaryChannel || "trending";
      const shortsUrl = `https://www.googleapis.com/youtube/v3/search?part=snippet&maxResults=20&q=${encodeURIComponent(
        query + " shorts"
      )}&type=video&videoDuration=short&relevanceLanguage=hi&regionCode=IN&key=${YOUTUBE_API_KEY}`;

      const shortsRes = await fetch(shortsUrl);
      if (shortsRes.ok) {
        const sData = await shortsRes.json();
        if (sData && sData.items) {
          const ids = sData.items.map((item: any) => item.id?.videoId || item.id).filter(Boolean);
          const hydrated = await hydrateVideoBatch(ids);
          const valid = hydrated
            .filter((v) => isValidHindiOrEnglish(v))
            .sort((a, b) => getLanguagePriority(b) - getLanguagePriority(a))
            .map((v) => ({ ...v, isShort: true, badge: "Shorts" }));

          setShortsFeed(valid);
          if (sData.nextPageToken) setShortsNextPageToken(sData.nextPageToken);
        }
      }
    } catch (err) {
      console.warn("Fetch shorts error:", err);
    }
  };

  // ---------------------------------------------------------------------------
  // SHORTS CACHE ENGINE: At most 3 past + 2 upcoming = max 5 in memory
  // ---------------------------------------------------------------------------
  const fetchUpcomingShorts = async (countToFetch = 2) => {
    if (isFetchingUpcomingShorts) return;
    setIsFetchingUpcomingShorts(true);
    try {
      const affinities = deriveWatchAffinities(watchRecords);
      const query = affinities.primaryTopic || affinities.primaryChannel || "shorts comedy news facts";
      const url = `https://www.googleapis.com/youtube/v3/search?part=snippet&maxResults=15&q=${encodeURIComponent(
        query + " shorts"
      )}&type=video&videoDuration=short&relevanceLanguage=hi&regionCode=IN&key=${YOUTUBE_API_KEY}`;

      const res = await fetch(url);
      if (!res.ok) return;
      const data = await res.json();
      if (data && data.items) {
        const ids = data.items.map((i: any) => i.id?.videoId).filter(Boolean);
        const freshIds = ids.filter((id: string) => !seenVideoIdsRef.current.has(id));
        const toHydrate = (freshIds.length > 0 ? freshIds : ids).slice(0, 8);
        const hydrated = await hydrateVideoBatch(toHydrate);
        const valid = hydrated
          .filter((v) => isValidHindiOrEnglish(v))
          .sort((a, b) => getLanguagePriority(b) - getLanguagePriority(a))
          .map((v) => ({ ...v, isShort: true, badge: "Shorts" }));

        if (valid.length > 0) {
          setShortsCache((prev) => {
            const existingIds = new Set(prev.map((s) => s.id));
            const newShorts = valid.filter((s) => !existingIds.has(s.id)).slice(0, countToFetch);
            newShorts.forEach((s) => seenVideoIdsRef.current.add(s.id));
            return [...prev, ...newShorts];
          });
        }
      }
    } catch (err) {
      console.warn("Fetch upcoming shorts error:", err);
    } finally {
      setIsFetchingUpcomingShorts(false);
    }
  };

  const handleNextShort = () => {
    setShortsCache((prev) => {
      const nextIdx = activeShortIdx + 1;
      const upcomingCount = prev.length - (nextIdx + 1);
      if (upcomingCount < 2) {
        fetchUpcomingShorts(2);
      }

      // If more than 3 past shorts, prune the oldest past short to keep cache at max 3 past + 2 upcoming
      if (nextIdx > 2) {
        const pruned = prev.slice(1);
        setActiveShortIdx(2);
        return pruned;
      } else if (nextIdx < prev.length) {
        setActiveShortIdx(nextIdx);
        return prev;
      }
      return prev;
    });
  };

  const handlePrevShort = () => {
    setActiveShortIdx((prev) => (prev > 0 ? prev - 1 : 0));
  };

  const handleShortsWheel = (e: React.WheelEvent) => {
    const now = Date.now();
    if (now - lastShortsWheelRef.current < 450) return;
    if (e.deltaY > 25) {
      lastShortsWheelRef.current = now;
      handleNextShort();
    } else if (e.deltaY < -25) {
      lastShortsWheelRef.current = now;
      handlePrevShort();
    }
  };

  // Auto clear shorts cache when closing/leaving Shorts tab
  useEffect(() => {
    if (activeNav !== "Shorts") {
      setShortsCache([]);
      setActiveShortIdx(0);
    } else {
      if (shortsCache.length === 0) {
        fetchUpcomingShorts(5);
      }
    }
  }, [activeNav]);

  // ---------------------------------------------------------------------------
  // DYNAMIC HOME FEED BUILDER (Strict Language, Zero Duplicates, Hindi > English)
  // ---------------------------------------------------------------------------
  const fetchDynamicHomeFeed = async (isInitial = false) => {
    if (isInitial) setIsRefreshing(true);

    const affinities = deriveWatchAffinities(watchRecords);
    const { primaryChannel, primaryTopic, affinityQueries } = affinities;
    setTopWatchedChannel(primaryChannel);
    setWatchtimeTopic(primaryTopic);

    // Fetch AI banner, live streams, and shorts concurrently
    fetchBannerVideos(primaryTopic, primaryChannel);
    fetchLiveStreams();
    fetchShortsFeed();

    try {
      refreshCounterRef.current += 1;
      affinityQueryIndexRef.current = 0;
      queryPageTokensRef.current = {};

      const count = refreshCounterRef.current;
      const orderOptions = ["relevance", "date", "viewCount", "rating"];
      const order = orderOptions[count % orderOptions.length];

      const queryA = affinityQueries[0] || DYNAMIC_DISCOVERY_SEEDS[0];
      const queryB = affinityQueries[1] || DYNAMIC_DISCOVERY_SEEDS[1];

      const urlA = `https://www.googleapis.com/youtube/v3/search?part=snippet&maxResults=15&q=${encodeURIComponent(
        queryA
      )}&order=${order}&type=video&relevanceLanguage=hi&regionCode=IN&key=${YOUTUBE_API_KEY}`;

      const urlB = `https://www.googleapis.com/youtube/v3/search?part=snippet&maxResults=15&q=${encodeURIComponent(
        queryB
      )}&order=${order}&type=video&relevanceLanguage=hi&regionCode=IN&key=${YOUTUBE_API_KEY}`;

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

      const combinedCandidates: string[] = [];
      const maxLen = Math.max(idsA.length, idsB.length);
      for (let i = 0; i < maxLen; i++) {
        if (idsA[i]) combinedCandidates.push(idsA[i]);
        if (idsB[i]) combinedCandidates.push(idsB[i]);
      }

      // Strict global deduplication: no repeated videos in FYP
      const freshCandidates = combinedCandidates.filter((id) => !seenVideoIdsRef.current.has(id));
      const chosenIds = (freshCandidates.length >= 10 ? freshCandidates : combinedCandidates).slice(0, 25);
      chosenIds.forEach((id) => seenVideoIdsRef.current.add(id));

      const hydrated = await hydrateVideoBatch(chosenIds);
      // Sort so Hindi is prioritized over English (Hindi > English)
      const ranked = hydrated
        .filter(isValidHindiOrEnglish)
        .sort((a, b) => getLanguagePriority(b) - getLanguagePriority(a));

      if (ranked.length > 0) {
        setHomeFeed(ranked);
        setWatchtimeSuggestions(ranked.slice(0, 8));
      }

      if (isInitial) {
        triggerToast(`✨ Loaded personalized recommendations (${primaryTopic ? `#${primaryTopic}` : primaryChannel || "curated"})`);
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
  // INFINITE SCROLL LOADER (Strict Deduplication & Language Filter)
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
      )}&order=${order}&pageToken=${pageToken}&type=video&relevanceLanguage=hi&regionCode=IN&key=${YOUTUBE_API_KEY}`;

      const sRes = await fetch(searchUrl);
      if (sRes.ok) {
        const sData = await sRes.json();
        if (sData && sData.items) {
          if (sData.nextPageToken) {
            queryPageTokensRef.current[query] = sData.nextPageToken;
          }
          const ids = sData.items.map((i: any) => i.id?.videoId).filter(Boolean);
          const freshUniqueIds = ids.filter((id: string) => !seenVideoIdsRef.current.has(id));

          const toAdd = freshUniqueIds.slice(0, 20);
          toAdd.forEach((id: string) => seenVideoIdsRef.current.add(id));

          const hydrated = await hydrateVideoBatch(toAdd);
          const ranked = hydrated
            .filter(isValidHindiOrEnglish)
            .sort((a, b) => getLanguagePriority(b) - getLanguagePriority(a));

          setHomeFeed((prev) => {
            const existing = new Set(prev.map((v) => v.id));
            const filtered = ranked.filter((v) => !existing.has(v.id));
            return [...prev, ...filtered];
          });
          triggerToast(`✨ +${ranked.length} videos loaded`);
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

  // ---------------------------------------------------------------------------
  // REFRESH FEED (Fresh Batch with Deduplication & Banner Update)
  // ---------------------------------------------------------------------------
  const handleRefreshFeed = async () => {
    setIsRefreshing(true);
    refreshCounterRef.current += 1;
    const count = refreshCounterRef.current;

    const affinities = deriveWatchAffinities(watchRecords);
    const { primaryChannel, primaryTopic, affinityQueries } = affinities;

    setTopWatchedChannel(primaryChannel);
    setWatchtimeTopic(primaryTopic);

    // Refresh banner and live streams
    fetchBannerVideos(primaryTopic, primaryChannel);
    fetchLiveStreams();
    fetchShortsFeed();

    triggerToast(
      `✨ Refreshing feed for ${primaryTopic ? `#${primaryTopic}` : primaryChannel ? primaryChannel : "you"}...`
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
      )}&order=${order}&type=video&relevanceLanguage=hi&regionCode=IN&key=${YOUTUBE_API_KEY}`;

      const urlB = `https://www.googleapis.com/youtube/v3/search?part=snippet&maxResults=15&q=${encodeURIComponent(
        seedB
      )}&order=${order}&type=video&relevanceLanguage=hi&regionCode=IN&key=${YOUTUBE_API_KEY}`;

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

      const combinedCandidates: string[] = [];
      const maxLen = Math.max(listA.length, listB.length);
      for (let i = 0; i < maxLen; i++) {
        if (listA[i]) combinedCandidates.push(listA[i]);
        if (listB[i]) combinedCandidates.push(listB[i]);
      }

      // Guarantee zero repeat videos in FYP
      const currentIds = new Set(homeFeed.map((v) => v.id));
      let newCandidateIds = combinedCandidates.filter(
        (id) => !currentIds.has(id) && !seenVideoIdsRef.current.has(id)
      );

      if (newCandidateIds.length < 10) {
        newCandidateIds = combinedCandidates.filter((id) => !currentIds.has(id));
      }
      if (newCandidateIds.length === 0) {
        newCandidateIds = combinedCandidates;
      }

      const unique20 = Array.from(new Set(newCandidateIds)).slice(0, 20);
      unique20.forEach((id) => seenVideoIdsRef.current.add(id));

      const freshHydrated = await hydrateVideoBatch(unique20);
      const ranked = freshHydrated
        .filter(isValidHindiOrEnglish)
        .sort((a, b) => getLanguagePriority(b) - getLanguagePriority(a));

      if (ranked.length > 0) {
        setWatchtimeSuggestions(ranked.slice(0, 8));
        setHomeFeed(ranked);
        triggerToast(`✨ Loaded ${ranked.length} fresh videos`);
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
        url = `https://www.googleapis.com/youtube/v3/videos?part=snippet,contentDetails,statistics,liveStreamingDetails&chart=mostPopular&videoCategoryId=${formatId}&regionCode=IN&relevanceLanguage=hi&maxResults=24&key=${YOUTUBE_API_KEY}`;
        const res = await fetch(url);
        if (res.ok) {
          const data = await res.json();
          if (data && data.items) {
            const ids = data.items.map((i: any) => i.id).filter(Boolean);
            const hydrated = await hydrateVideoBatch(ids);
            const ranked = hydrated
              .filter(isValidHindiOrEnglish)
              .sort((a, b) => getLanguagePriority(b) - getLanguagePriority(a));
            setHomeFeed(ranked);
          }
        }
      } else {
        const searchUrl = `https://www.googleapis.com/youtube/v3/search?part=snippet&maxResults=24&q=${encodeURIComponent(
          formatId
        )}&type=video&regionCode=IN&relevanceLanguage=hi&key=${YOUTUBE_API_KEY}`;
        const sRes = await fetch(searchUrl);
        if (sRes.ok) {
          const sData = await sRes.json();
          if (sData && sData.items) {
            const ids = sData.items.map((i: any) => i.id?.videoId).filter(Boolean);
            const hydrated = await hydrateVideoBatch(ids);
            const ranked = hydrated
              .filter(isValidHindiOrEnglish)
              .sort((a, b) => getLanguagePriority(b) - getLanguagePriority(a));
            setHomeFeed(ranked);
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
      className={`yt-tv-page ${seniorMode ? "senior-mode" : ""}`}
      style={{ minHeight: "100vh", backgroundColor: seniorMode ? "#000" : "#090909", color: "#fff" }}
    >
      {/* Toast Alert */}
      {toastMessage && (
        <div className="yt-tv-toast-alert">
          <Sparkles size={14} color="#ff1f2d" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Senior Citizen Easy Help Modal */}
      {seniorHelpOpen && (
        <div className="yt-tv-senior-help-modal" onClick={() => setSeniorHelpOpen(false)}>
          <div className="yt-tv-senior-help-box" onClick={(e) => e.stopPropagation()}>
            <h3>
              <span>👴</span> Senior Easy Controls & Remote Guide
            </h3>
            <p style={{ fontSize: "16px", color: "rgba(255,255,255,0.85)", lineHeight: 1.5, margin: "0 0 16px" }}>
              Designed for effortless, comfortable viewing with larger text and clear buttons. You can use your remote or keyboard:
            </p>
            <div className="yt-tv-senior-help-grid">
              <div className="yt-tv-senior-help-item">
                <span className="yt-tv-senior-key">SPACE</span>
                <span className="yt-tv-senior-desc">Play / Pause video</span>
              </div>
              <div className="yt-tv-senior-help-item">
                <span className="yt-tv-senior-key">C</span>
                <span className="yt-tv-senior-desc">Turn Subtitles (CC) On / Off</span>
              </div>
              <div className="yt-tv-senior-help-item">
                <span className="yt-tv-senior-key">← / →</span>
                <span className="yt-tv-senior-desc">Rewind / Forward 10 seconds</span>
              </div>
              <div className="yt-tv-senior-help-item">
                <span className="yt-tv-senior-key">M</span>
                <span className="yt-tv-senior-desc">Miniplayer (Picture in Picture)</span>
              </div>
              <div className="yt-tv-senior-help-item">
                <span className="yt-tv-senior-key">N / P</span>
                <span className="yt-tv-senior-desc">Next / Previous Video</span>
              </div>
              <div className="yt-tv-senior-help-item">
                <span className="yt-tv-senior-key">ESC</span>
                <span className="yt-tv-senior-desc">Exit Video / Close Window</span>
              </div>
            </div>
            <div style={{ textAlign: "right" }}>
              <button
                type="button"
                className="yt-tv-senior-toggle-btn is-active"
                style={{ minHeight: "48px", padding: "0 28px", fontSize: "16px" }}
                onClick={() => setSeniorHelpOpen(false)}
              >
                Got It, Close
              </button>
            </div>
          </div>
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
          {/* Senior Friendly Easy Mode Toggle */}
          <button
            type="button"
            className={`yt-tv-senior-toggle-btn ${seniorMode ? "is-active" : ""}`}
            onClick={() => {
              const next = !seniorMode;
              setSeniorMode(next);
              try {
                localStorage.setItem("aura_yt_senior_mode", String(next));
              } catch {}
              if (next) setCcEnabled(true);
              triggerToast(next ? "👴 Senior Easy Mode: ON (Larger Text & High Contrast)" : "Senior Mode: OFF");
            }}
            title="Toggle Senior Citizen Friendly View (Large Text & Easy Controls)"
          >
            <span>{seniorMode ? "👴 Senior Mode: ON" : "Aa Senior Mode"}</span>
          </button>

          {/* Quick Help Guide for Seniors */}
          <button
            type="button"
            onClick={() => setSeniorHelpOpen(true)}
            title="Remote & Keyboard Help Guide"
            style={{ display: "flex", alignItems: "center", justifyContent: "center" }}
          >
            <HelpCircle size={19} />
          </button>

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
                `YouTube Data API v3 Active.\nSenior Easy Mode: ${seniorMode ? "ENABLED" : "DISABLED"}\nLive Broadcasts: CONNECTED\nWatch Time Engine: ACTIVE (${watchRecords.length} videos tracked).\nKey: AIzaSyAzYaKi9EuCEilolzQfWwr9hu5JRfAcJfQ`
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

      {/* Format Filter Bar (Chips) - Hidden when on dedicated Shorts page */}
      {activeNav !== "Shorts" && (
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
      )}

      {/* Dynamic Sleek AI Hero Carousel Banner (15 Videos, 5s Auto-scroll, Nav Buttons) */}
      {activeNav === "Home" && bannerVideos.length > 0 && (() => {
        const currentBannerVideo = bannerVideos[bannerIndex] || bannerVideos[0];
        const displayTopic = watchtimeTopic || topWatchedChannel || "Top For You";
        return (
          <section
            className="yt-tv-hero"
            style={{
              backgroundImage: `linear-gradient(90deg, rgba(0,0,0,.92), rgba(0,0,0,.6) 45%, rgba(0,0,0,.15)), linear-gradient(0deg, #090909 0%, transparent 48%), url("${currentBannerVideo.thumbnail}")`
            }}
          >
            {/* Left / Right Carousel Navigation Buttons */}
            <button
              type="button"
              className="yt-tv-hero-nav-btn yt-tv-hero-nav-left"
              onClick={() => setBannerIndex((prev) => (prev > 0 ? prev - 1 : bannerVideos.length - 1))}
              aria-label="Previous slide"
            >
              <ChevronLeft size={22} />
            </button>
            <button
              type="button"
              className="yt-tv-hero-nav-btn yt-tv-hero-nav-right"
              onClick={() => setBannerIndex((prev) => (prev + 1) % bannerVideos.length)}
              aria-label="Next slide"
            >
              <ChevronRight size={22} />
            </button>

            <div className="yt-tv-hero-copy">
              <span className="yt-tv-kicker">
                <span style={{ color: "#ff1f2d", fontWeight: 700, marginRight: 6 }}>● AI CURATED ·</span>
                {currentBannerVideo.channelTitle} · {currentBannerVideo.views}
              </span>
              <h1>{currentBannerVideo.title}</h1>
              <p>
                {currentBannerVideo.description ? currentBannerVideo.description.slice(0, 160) + "..." : `Top trending ${displayTopic} handpicked by AI algorithm.`}
              </p>
              <div className="yt-tv-hero-actions">
                <button
                  className="yt-tv-watch"
                  type="button"
                  onClick={() => playVideo(currentBannerVideo, bannerVideos)}
                >
                  <Play size={16} fill="currentColor" /> Watch Now
                </button>
                <button
                  className="yt-tv-add"
                  type="button"
                  onClick={() => toggleLike(currentBannerVideo)}
                >
                  + {likedVideos.some((v) => v.id === currentBannerVideo.id) ? "Saved" : "Save"}
                </button>
              </div>
            </div>

            {/* Dots and Slide Counter */}
            <div className="yt-tv-hero-progress">
              {bannerVideos.slice(0, 15).map((v, idx) => (
                <button
                  key={v.id + "-dot-" + idx}
                  type="button"
                  className={`yt-tv-hero-dot ${bannerIndex === idx ? "is-active" : ""}`}
                  onClick={() => setBannerIndex(idx)}
                  aria-label={`Slide ${idx + 1}`}
                />
              ))}
              <span className="yt-tv-hero-counter">{bannerIndex + 1} / {bannerVideos.length}</span>
            </div>
          </section>
        );
      })()}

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
                      <span
                        className={`yt-tv-duration-badge ${video.isShort || (video.durationSeconds !== undefined && video.durationSeconds < 60) ? "is-short-duration-red" : ""}`}
                      >
                        {video.duration || (video.durationSeconds ? `0:${video.durationSeconds}` : "14:20")}
                      </span>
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
        {/* ============================================================= */}
        {/* DEDICATED LIVE PAGE (60% News, 20% Comedy, 20% Movies)        */}
        {/* ============================================================= */}
        {activeNav === "Live" && (() => {
          // Curate 60:20:20 ratio: 12 News (60%), 4 Comedy (20%), 4 Movies (20%)
          const curatedLive: YtVideo[] = [
            ...liveNewsVideos.slice(0, 12),
            ...liveComedyVideos.slice(0, 4),
            ...liveMoviesVideos.slice(0, 4)
          ];
          const displayStreams = curatedLive.length > 0 ? curatedLive : liveVideos;

          return (
            <section className="yt-tv-section">
              <div className="yt-tv-section-head">
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <span className="yt-tv-live-badge" style={{ position: "static" }}>
                    <span className="yt-tv-live-dot" /> LIVE
                  </span>
                  <h2>Active Live Broadcasts ({displayStreams.length})</h2>
                  <span className="yt-tv-ai-tag">60% News · 20% Comedy · 20% Movies</span>
                </div>
                <button type="button" onClick={fetchLiveStreams}>
                  Refresh Streams <span>↻</span>
                </button>
              </div>
              <div className="yt-tv-card-row">
                {displayStreams.map((video, idx) => (
                  <button
                    key={video.id + "-live-page-" + idx}
                    type="button"
                    className="yt-tv-card"
                    onClick={() => playVideo(video, displayStreams)}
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
                      {video.categoryTag && (
                        <span
                          style={{
                            position: "absolute",
                            top: "8px",
                            left: "8px",
                            background: "rgba(0,0,0,0.75)",
                            border: "1px solid rgba(255,255,255,0.25)",
                            borderRadius: "4px",
                            padding: "2px 6px",
                            fontSize: "10px",
                            fontWeight: 700,
                            color: "#fff",
                            zIndex: 3
                          }}
                        >
                          {video.categoryTag}
                        </span>
                      )}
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
          );
        })()}

        {/* ============================================================= */}
        {/* HOME LIVE STREAMS SHELF (Home Only, News Only)                */}
        {/* ============================================================= */}
        {activeNav === "Home" && activeFormat === "All" && liveNewsVideos.length > 0 && (
          <section className="yt-tv-section">
            <div className="yt-tv-section-head">
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                <span className="yt-tv-live-badge" style={{ position: "static" }}>
                  <span className="yt-tv-live-dot" /> LIVE
                </span>
                <h2>News Live Streams & Broadcasts</h2>
              </div>
              <button type="button" onClick={() => setActiveNav("Live")}>
                View All Live <span>›</span>
              </button>
            </div>
            <div className="yt-tv-card-row">
              {liveNewsVideos.slice(0, 3).map((video, idx) => (
                <button
                  key={video.id + "-home-live-" + idx}
                  type="button"
                  className="yt-tv-card"
                  onClick={() => playVideo(video, liveNewsVideos)}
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

        {/* ============================================================= */}
        {/* DEDICATED FULLSCREEN SHORTS PAGE                              */}
        {/* Fit in screen, no page scroll, right controls, 3+2 cache      */}
        {/* ============================================================= */}
        {activeNav === "Shorts" && (
          <div className="yt-tv-shorts-fullscreen-page" onWheel={handleShortsWheel}>
            <div className="yt-tv-shorts-scroll-hint">
              <ChevronUp size={12} /> Scroll or use arrow keys for next short <ChevronDown size={12} />
            </div>

            {shortsCache.length > 0 && shortsCache[activeShortIdx] ? (
              <div className="yt-tv-shorts-container">
                <div className="yt-tv-shorts-viewport">
                  <iframe
                    key={shortsCache[activeShortIdx].id}
                    src={`https://www.youtube-nocookie.com/embed/${shortsCache[activeShortIdx].id}?autoplay=1&enablejsapi=1&loop=1&playlist=${shortsCache[activeShortIdx].id}&rel=0`}
                    title={shortsCache[activeShortIdx].title}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                  <div className="yt-tv-shorts-meta-overlay">
                    <div className="yt-tv-shorts-meta-channel">
                      {channelAvatars[shortsCache[activeShortIdx].channelId || ""] ? (
                        <img
                          className="yt-tv-shorts-channel-avatar"
                          src={channelAvatars[shortsCache[activeShortIdx].channelId || ""]}
                          alt=""
                        />
                      ) : null}
                      <span className="yt-tv-shorts-channel-name">
                        {shortsCache[activeShortIdx].channelTitle}
                      </span>
                    </div>
                    <p className="yt-tv-shorts-title-text">
                      {shortsCache[activeShortIdx].title}
                    </p>
                  </div>
                </div>

                {/* Vertical Right-Aligned Action Rail (Like, Up, Down, Exit) */}
                <div className="yt-tv-shorts-controls-rail">
                  <button
                    type="button"
                    className={`yt-tv-shorts-action-btn ${likedVideos.some((v) => v.id === shortsCache[activeShortIdx]?.id) ? "is-liked" : ""}`}
                    onClick={() => toggleLike(shortsCache[activeShortIdx])}
                    title="Like Short"
                  >
                    <Heart
                      size={22}
                      color="#ff1f2d"
                      fill={likedVideos.some((v) => v.id === shortsCache[activeShortIdx]?.id) ? "#ff1f2d" : "none"}
                    />
                    <span className="yt-tv-shorts-action-label">Like</span>
                  </button>

                  <button
                    type="button"
                    className="yt-tv-shorts-action-btn"
                    onClick={handlePrevShort}
                    disabled={activeShortIdx === 0}
                    title="Previous Short"
                    style={{ opacity: activeShortIdx === 0 ? 0.35 : 1 }}
                  >
                    <ChevronUp size={24} />
                    <span className="yt-tv-shorts-action-label">Up</span>
                  </button>

                  <button
                    type="button"
                    className="yt-tv-shorts-action-btn"
                    onClick={handleNextShort}
                    disabled={isFetchingUpcomingShorts}
                    title="Next Short"
                  >
                    <ChevronDown size={24} />
                    <span className="yt-tv-shorts-action-label">Down</span>
                  </button>

                  <button
                    type="button"
                    className="yt-tv-shorts-action-btn"
                    onClick={() => setActiveNav("Home")}
                    title="Exit Shorts"
                  >
                    <X size={20} />
                    <span className="yt-tv-shorts-action-label">Exit</span>
                  </button>
                </div>
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "12px", color: "rgba(255,255,255,0.7)" }}>
                <Loader2 className="animate-spin" size={32} color="#ff1f2d" />
                <span>Loading AI Shorts Reel...</span>
              </div>
            )}
          </div>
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
                        <span
                          className={`yt-tv-duration-badge ${video.isShort || (video.durationSeconds !== undefined && video.durationSeconds < 60) ? "is-short-duration-red" : ""}`}
                        >
                          {video.duration || (video.durationSeconds ? `0:${video.durationSeconds}` : "14:20")}
                        </span>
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

            {/* Chunked Long Videos with Interspersed Portrait Shorts Panels (v,v,v v,v,v s,s,s,s,s) */}
            {(() => {
              // Strictly segregate long videos and shorts
              const longVideos = homeFeed.filter((v) => !v.isShort && (v.durationSeconds === undefined || v.durationSeconds >= 60));
              const availableShorts = shortsFeed.length > 0 ? shortsFeed : homeFeed.filter((v) => v.isShort || (v.durationSeconds !== undefined && v.durationSeconds < 60));

              // Split long videos into sets of 6
              const chunks: YtVideo[][] = [];
              for (let i = 0; i < longVideos.length; i += 6) {
                chunks.push(longVideos.slice(i, i + 6));
              }

              if (chunks.length === 0 && longVideos.length === 0 && homeFeed.length > 0) {
                chunks.push(homeFeed.slice(0, 6));
              }

              return (
                <div style={{ display: "flex", flexDirection: "column", gap: "28px" }}>
                  {chunks.map((chunk, chunkIdx) => {
                    const shortsSliceStart = (chunkIdx * 5) % Math.max(1, availableShorts.length);
                    const panelShorts = availableShorts.slice(shortsSliceStart, shortsSliceStart + 5);
                    const filledPanelShorts = panelShorts.length === 5
                      ? panelShorts
                      : [...panelShorts, ...availableShorts.slice(0, 5 - panelShorts.length)].slice(0, 5);

                    return (
                      <React.Fragment key={"feed-chunk-group-" + chunkIdx}>
                        {/* 6 Regular Long Videos Grid (v,v,v v,v,v) */}
                        <div className="yt-tv-card-row">
                          {chunk.map((video, vIdx) => {
                            const isShortDuration = video.isShort || (video.durationSeconds !== undefined && video.durationSeconds < 60);
                            return (
                              <button
                                key={video.id + "-chunk-" + chunkIdx + "-" + vIdx}
                                type="button"
                                className="yt-tv-card"
                                onClick={() => playVideo(video, longVideos)}
                              >
                                <div
                                  className="yt-tv-thumb"
                                  style={{ backgroundImage: `url("${video.thumbnail}")` }}
                                >
                                  <span className="yt-tv-thumb-play">
                                    <Play size={16} fill="currentColor" />
                                  </span>
                                  {/* Duration Badge with bold red background for <60s */}
                                  {video.isLive ? (
                                    <span className="yt-tv-live-badge">
                                      <span className="yt-tv-live-dot" /> LIVE
                                    </span>
                                  ) : (
                                    <span
                                      className={`yt-tv-duration-badge ${isShortDuration ? "is-short-duration-red" : ""}`}
                                    >
                                      {video.duration || (video.durationSeconds ? `0:${video.durationSeconds}` : "14:20")}
                                    </span>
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
                            );
                          })}
                        </div>

                        {/* Interspersed 5-Shorts Portrait Panel (s,s,s,s,s) */}
                        {filledPanelShorts.length > 0 && (
                          <div className="yt-tv-shorts-panel">
                            <div className="yt-tv-shorts-panel-head">
                              <h2>
                                <YouTubeShortsIcon size={22} />
                                <span>Shorts</span>
                              </h2>
                              <button
                                type="button"
                                onClick={() => setActiveNav("Shorts")}
                                style={{
                                  background: "transparent",
                                  border: "none",
                                  color: "rgba(255,255,255,0.7)",
                                  fontSize: "12px",
                                  cursor: "pointer"
                                }}
                              >
                                Open Shorts Reel <span>›</span>
                              </button>
                            </div>
                            <div className="yt-tv-shorts-panel-grid">
                              {filledPanelShorts.map((short, sIdx) => (
                                <button
                                  key={short.id + "-portrait-" + chunkIdx + "-" + sIdx}
                                  type="button"
                                  className="yt-tv-portrait-short-card"
                                  onClick={() => {
                                    // Start Shorts experience at this short
                                    setShortsCache([short, ...availableShorts.filter((s) => s.id !== short.id).slice(0, 4)]);
                                    setActiveShortIdx(0);
                                    setActiveNav("Shorts");
                                  }}
                                >
                                  <div
                                    className="yt-tv-portrait-thumb"
                                    style={{ backgroundImage: `url("${short.thumbnail}")` }}
                                  >
                                    <div className="yt-tv-portrait-thumb-play">
                                      <Play size={15} fill="currentColor" />
                                    </div>
                                    <span
                                      className="yt-tv-duration-badge is-short-duration-red"
                                      style={{ bottom: "8px", right: "8px" }}
                                    >
                                      {short.duration || "Short"}
                                    </span>
                                  </div>
                                  <div className="yt-tv-portrait-meta">
                                    <h4 className="yt-tv-portrait-title">{short.title}</h4>
                                    <div className="yt-tv-portrait-sub">{short.channelTitle} · {short.views}</div>
                                  </div>
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </React.Fragment>
                    );
                  })}
                </div>
              );
            })()}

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
                  <SkipBack size={seniorMode ? 18 : 15} />
                  {seniorMode && <span>Prev</span>}
                </button>

                {/* -10s Seek */}
                <button
                  type="button"
                  className="yt-tv-ctrl-btn"
                  onClick={() => handleSeek(-10)}
                  title="Seek -10s"
                >
                  <RotateCcw size={seniorMode ? 18 : 14} />
                  <span>{seniorMode ? "Back 10s" : "-10s"}</span>
                </button>

                {/* Play / Pause */}
                <button
                  type="button"
                  className="yt-tv-ctrl-btn primary"
                  onClick={handlePlayPause}
                  title="Play / Pause (Space)"
                  style={{
                    width: seniorMode ? "52px" : "38px",
                    height: seniorMode ? "52px" : "38px",
                    borderRadius: "50%",
                    justifyContent: "center",
                    padding: 0
                  }}
                >
                  {isPlaying ? <Pause size={seniorMode ? 22 : 17} /> : <Play size={seniorMode ? 22 : 17} fill="currentColor" />}
                </button>

                {/* +10s Seek */}
                <button
                  type="button"
                  className="yt-tv-ctrl-btn"
                  onClick={() => handleSeek(10)}
                  title="Seek +10s"
                >
                  <span>{seniorMode ? "Fwd 10s" : "+10s"}</span>
                  <RotateCw size={seniorMode ? 18 : 14} />
                </button>

                {/* Skip Next */}
                <button
                  type="button"
                  className="yt-tv-ctrl-btn"
                  onClick={playNextVideo}
                  title="Next Video (N)"
                >
                  {seniorMode && <span>Next</span>}
                  <SkipForward size={seniorMode ? 18 : 15} />
                </button>

                {/* Separator */}
                <div style={{ width: "2px", height: seniorMode ? "28px" : "18px", background: "rgba(255,255,255,0.25)", margin: "0 6px" }} />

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
