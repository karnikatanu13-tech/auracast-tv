import React, { useEffect, useRef, useState } from "react";
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Compass,
  Eye,
  EyeOff,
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
  Share2,
  SkipBack,
  SkipForward,
  Sliders,
  Sparkles,
  Subtitles,
  ThumbsDown,
  UserCircle,
  Volume2,
  VolumeX,
  Wifi,
  X
} from "lucide-react";

// Dynamic YouTube Data API v3 Key Loader
const DEFAULT_API_KEY = "AIzaSyAzYaKi9EuCEilolzQfWwr9hu5JRfAcJfQ";

export function getActiveApiKey(): string {
  try {
    return (
      (import.meta as any).env?.VITE_YOUTUBE_API_KEY ||
      localStorage.getItem("aura_yt_api_key") ||
      DEFAULT_API_KEY
    );
  } catch {
    return DEFAULT_API_KEY;
  }
}
const YOUTUBE_API_KEY = getActiveApiKey();

export interface YtVideo {
  id: string;
  title: string;
  channelTitle: string;
  channelId?: string;
  channelAvatar?: string;
  description?: string;
  thumbnail: string;
  duration?: string;
  durationSeconds?: number;
  isShort?: boolean;
  views?: string;
  timeAgo?: string;
  badge?: string;
  watchPercent?: number;
  isLive?: boolean;
  categoryTag?: string;
  langScore?: number;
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
  duration?: string;
  views?: string;
  lastWatchedAt: number;
  isLive?: boolean;
  isShort?: boolean;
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
  if (!match) return "";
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
  if (!pt || pt === "P0D" || pt === "PT0S") return 0;
  const match = pt.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!match) return 0;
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

// Helper to chunk arrays into sub-arrays
function chunkArray<T>(arr: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < arr.length; i += size) {
    chunks.push(arr.slice(i, i + size));
  }
  return chunks;
}

// ---------------------------------------------------------------------------
// DYNAMIC CATEGORY AND REGION SPECIFICATION (ZERO HARDCODED BIAS)
// ---------------------------------------------------------------------------
export interface CategoryItem {
  label: string;
  id: string;
  isVirtual?: boolean;
}

export const VIRTUAL_CATEGORIES: CategoryItem[] = [
  { label: "All", id: "", isVirtual: true },
  { label: "Shorts", id: "shorts", isVirtual: true },
  { label: "Live Now", id: "live", isVirtual: true },
  { label: "Podcasts", id: "podcasts", isVirtual: true },
  { label: "Nature & 4K", id: "nature", isVirtual: true }
];

export const AVAILABLE_REGIONS = [
  { code: "IN", label: "India (IN)" },
  { code: "US", label: "United States (US)" },
  { code: "GB", label: "United Kingdom (GB)" },
  { code: "CA", label: "Canada (CA)" },
  { code: "AU", label: "Australia (AU)" },
  { code: "JP", label: "Japan (JP)" },
  { code: "DE", label: "Germany (DE)" }
];

// Preserves authentic YouTube API rankings without arbitrary language or keyword rejection
function filterAndRankByLanguage(videos: YtVideo[]): YtVideo[] {
  return videos;
}

export default function YouTubeTV() {
  const [activeNav, setActiveNav] = useState("Home");
  const [activeFormat, setActiveFormat] = useState("All");

  // Senior Accessibility Mode
  const [seniorMode, setSeniorMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem("aura_yt_senior_mode") === "true";
    } catch {
      return false;
    }
  });
  const [seniorHelpOpen, setSeniorHelpOpen] = useState(false);

  const toggleSeniorMode = () => {
    setSeniorMode((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("aura_yt_senior_mode", String(next));
      } catch {}
      triggerToast(next ? "Senior Mode Enabled" : "Senior Mode Disabled");
      return next;
    });
  };

  // Search
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<YtVideo[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  // Dynamic Region & Categories State (100% Dynamic YouTube API)
  const [regionCode, setRegionCode] = useState<string>(() => {
    try {
      return localStorage.getItem("aura_yt_region") || "IN";
    } catch {
      return "IN";
    }
  });
  const [categories, setCategories] = useState<CategoryItem[]>(VIRTUAL_CATEGORIES);

  // Dynamic Infinite Feed State (ZERO Hardcoding!)
  const [homeFeed, setHomeFeed] = useState<YtVideo[]>([]);
  const [feedPageToken, setFeedPageToken] = useState<string>("");
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [heroVideo, setHeroVideo] = useState<YtVideo | null>(null);

  // Top 15 AI-Generated Banner Carousel (5s Auto-Scroll & Compact)
  const [bannerVideos, setBannerVideos] = useState<YtVideo[]>([]);
  const [bannerIndex, setBannerIndex] = useState<number>(0);

  // Live Streams: Dynamic Genres from YouTube API
  const [liveVideos, setLiveVideos] = useState<YtVideo[]>([]);
  const [newsLiveVideos, setNewsLiveVideos] = useState<YtVideo[]>([]);
  const [liveCategoryFilter, setLiveCategoryFilter] = useState<string>("All");

  // Shorts Feed & 3+2 Sliding Window Cache
  const [shortsFeed, setShortsFeed] = useState<YtVideo[]>([]);
  const [shortsCache, setShortsCache] = useState<YtVideo[]>([]);
  const [activeShortIndex, setActiveShortIndex] = useState(0);
  const [shortsPageToken, setShortsPageToken] = useState<string>("");
  const [isLoadingMoreShorts, setIsLoadingMoreShorts] = useState(false);
  const seenShortIdsRef = useRef<Set<string>>(new Set());
  const shortsContainerRef = useRef<HTMLDivElement | null>(null);

  // Watch Time & Liked Store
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
  const [topWatchedChannelId, setTopWatchedChannelId] = useState<string>("");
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

  // Player HUD Auto-Hide (4s idle timer)
  const [showControls, setShowControls] = useState<boolean>(true);
  const [hudHovered, setHudHovered] = useState<boolean>(false);
  const hudTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const autoplayRef = useRef(autoplay);
  autoplayRef.current = autoplay;

  const currentPlaylistRef = useRef(currentPlaylist);
  currentPlaylistRef.current = currentPlaylist;

  const playingIndexRef = useRef(playingIndex);
  playingIndexRef.current = playingIndex;

  const toastTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const loadMoreHomeTriggerRef = useRef<HTMLDivElement | null>(null);
  const seenVideoIdsRef = useRef<Set<string>>(new Set());
  const refreshCounterRef = useRef<number>(0);
  const isFetchingFeedRef = useRef<boolean>(false);

  // Channel Avatar Image Cache (channelId -> avatarUrl)
  const [channelAvatars, setChannelAvatars] = useState<Record<string, string>>(() => {
    try {
      return JSON.parse(localStorage.getItem("aura_yt_channel_avatars") || "{}");
    } catch {
      return {};
    }
  });
  const channelAvatarCacheRef = useRef<Record<string, string>>({});

  // Reset 4s HUD Auto-Hide Timer
  const resetHudTimer = () => {
    setShowControls(true);
    if (hudTimeoutRef.current) clearTimeout(hudTimeoutRef.current);
    hudTimeoutRef.current = setTimeout(() => {
      if (!hudHovered) {
        setShowControls(false);
      }
    }, 4000);
  };

  useEffect(() => {
    if (!playingVideo) return;

    resetHudTimer();

    const handleMouseMove = () => resetHudTimer();
    const handleKeyDown = () => resetHudTimer();

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("keydown", handleKeyDown);
      if (hudTimeoutRef.current) clearTimeout(hudTimeoutRef.current);
    };
  }, [playingVideo, hudHovered]);

  // Dynamically fetch assignable categories from official YouTube Data API v3
  const fetchDynamicCategories = async (reg: string) => {
    try {
      const res = await fetch(`/api/yt/categories?regionCode=${encodeURIComponent(reg)}`);
      if (res.ok) {
        const data = await res.json();
        if (data && data.items) {
          const apiCats: CategoryItem[] = data.items
            .filter((c: any) => c.snippet?.assignable)
            .map((c: any) => ({
              id: c.id,
              label: c.snippet?.title || "Category",
              isVirtual: false
            }));
          setCategories([...VIRTUAL_CATEGORIES, ...apiCats]);
        }
      }
    } catch (err) {
      console.warn("Fetch dynamic categories error:", err);
    }
  };

  useEffect(() => {
    fetchDynamicCategories(regionCode);
  }, [regionCode]);

  // Fetch real channel avatar logos from YouTube Data API (up to 50 at once)
  const fetchChannelAvatars = async (channelIds: string[]) => {
    if (!channelIds || channelIds.length === 0) return;
    const missing = Array.from(new Set(channelIds)).filter(
      (id) => id && !channelAvatarCacheRef.current[id] && !channelAvatars[id]
    );
    if (missing.length === 0) return;

    try {
      const chunk = missing.slice(0, 50);
      const url = `https://www.googleapis.com/youtube/v3/channels?part=snippet&id=${chunk.join(",")}&key=${getActiveApiKey()}`;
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
  // BATCH HYDRATION HELPER (Duration, Live Status, Classify Shorts <60s)
  // ---------------------------------------------------------------------------
  const hydrateVideoBatch = async (videoIds: string[]): Promise<YtVideo[]> => {
    if (!videoIds || videoIds.length === 0) return [];
    try {
      const idsParam = Array.from(new Set(videoIds)).slice(0, 50).join(",");
      const url = `https://www.googleapis.com/youtube/v3/videos?part=snippet,contentDetails,statistics,liveStreamingDetails&id=${idsParam}&key=${getActiveApiKey()}`;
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

        const durationSec = parseDurationSeconds(item.contentDetails?.duration);
        // Any video under 60 seconds is classified as a short!
        const isShort = !isLive && durationSec > 0 && durationSec < 60;

        let durationStr = "";
        if (isLive) {
          durationStr = "";
        } else if (isShort) {
          durationStr = `0:${durationSec.toString().padStart(2, "0")}`;
        } else {
          durationStr = formatDuration(item.contentDetails?.duration) || "";
        }

        const viewsStr = isLive
          ? `${formatViews(item.liveStreamingDetails?.concurrentViewers || item.statistics?.viewCount)} watching`
          : formatViews(item.statistics?.viewCount);

        const watchedRec = watchRecords.find((r) => r.id === item.id);
        const watchPct =
          watchedRec && durationSec > 0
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
          description: item.snippet?.description || "",
          thumbnail:
            item.snippet?.thumbnails?.maxres?.url ||
            item.snippet?.thumbnails?.high?.url ||
            item.snippet?.thumbnails?.medium?.url ||
            `https://img.youtube.com/vi/${item.id}/hqdefault.jpg`,
          duration: durationStr,
          durationSeconds: durationSec,
          isShort,
          views: viewsStr,
          timeAgo: formatTimeAgo(item.snippet?.publishedAt),
          isLive,
          badge: isShort ? "Shorts" : undefined,
          watchPercent: watchPct
        };
      });
    } catch (err) {
      console.warn("Hydrate batch error:", err);
      return [];
    }
  };

  // ---------------------------------------------------------------------------
  // WATCH TIME ENGINE
  // ---------------------------------------------------------------------------
  const syncWatchRecord = (video: YtVideo, additionalSeconds: number) => {
    if (!video || additionalSeconds <= 0) return;

    setWatchRecords((prev) => {
      const existing = prev.find((r) => r.id === video.id);
      const totalWatched = (existing?.watchedSeconds || 0) + additionalSeconds;
      const durationSec = video.durationSeconds || parseDurationSeconds(video.duration);

      const record: WatchRecord = {
        id: video.id,
        title: video.title,
        channelTitle: video.channelTitle,
        channelId: video.channelId,
        channelAvatar: video.channelAvatar,
        thumbnail: video.thumbnail,
        watchedSeconds: totalWatched,
        durationSeconds: durationSec,
        lastWatchedAt: Date.now(),
        views: video.views,
        duration: video.duration,
        isLive: video.isLive,
        isShort: video.isShort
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

  // Derive Affinities from Watch History
  const deriveWatchAffinities = (records: WatchRecord[]) => {
    const channelScores: Record<string, number> = {};
    const keywordScores: Record<string, number> = {};

    const stopWords = new Set([
      "the", "and", "a", "an", "to", "of", "in", "for", "with", "on", "at", "from",
      "by", "this", "that", "it", "its", "is", "was", "are", "were", "be", "been",
      "how", "what", "why", "who", "when", "where", "which", "into", "over", "after",
      "official", "video", "music", "full", "hd", "4k", "trailer", "episode",
      "part", "vs", "best", "new", "audio", "lyrics", "version"
    ]);

    records.forEach((rec, idx) => {
      const recencyWeight = Math.max(1, 3 - idx * 0.08);
      const watchBonus = Math.min(300, rec.watchedSeconds || 2);
      const score = (5 + watchBonus * 0.15) * recencyWeight;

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
    });

    const topChannels = Object.entries(channelScores)
      .sort((a, b) => b[1] - a[1])
      .map((e) => e[0]);

    const topKeywords = Object.entries(keywordScores)
      .sort((a, b) => b[1] - a[1])
      .map((e) => e[0]);

    const primaryChannel = topChannels[0] || "";
    const primaryTopic = topKeywords.length > 0 ? topKeywords.slice(0, 2).join(" ") : "";
    const primaryRecord = records.find((r) => r.channelTitle === primaryChannel);
    const primaryChannelId = primaryRecord?.channelId || "";

    return { primaryChannel, primaryTopic, primaryChannelId };
  };

  useEffect(() => {
    if (watchRecords.length > 0) {
      const { primaryChannel, primaryTopic, primaryChannelId } = deriveWatchAffinities(watchRecords);
      setTopWatchedChannel(primaryChannel);
      setWatchtimeTopic(primaryTopic);
      setTopWatchedChannelId(primaryChannelId);
      fetchWatchtimeSuggestions(primaryTopic, primaryChannel, primaryChannelId);
    }
  }, [watchRecords, regionCode]);

  // ---------------------------------------------------------------------------
  // FETCH TOP 15 AI-GENERATED BANNER CAROUSEL (5s Auto-Scroll, Compact)
  // ---------------------------------------------------------------------------
  const fetchBannerVideos = async (topic: string, channel: string) => {
    try {
      const params = new URLSearchParams({ maxResults: "15", regionCode });
      if (topic) params.set("topic", topic);
      if (channel) params.set("channel", channel);
      const res = await fetch(`/api/yt/recommendations?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        if (data && data.items && data.items.length > 0) {
          const hydrated = data.items.map((item: any) => ({
            id: item.id?.videoId || item.id,
            title: item.snippet?.title || "Featured Video",
            channelTitle: item.snippet?.channelTitle || "Creator",
            thumbnail:
              item.snippet?.thumbnails?.maxres?.url ||
              item.snippet?.thumbnails?.high?.url ||
              item.snippet?.thumbnails?.medium?.url ||
              `https://img.youtube.com/vi/${item.id}/hqdefault.jpg`,
            duration: formatDuration(item.contentDetails?.duration),
            views: formatViews(item.statistics?.viewCount),
            timeAgo: formatTimeAgo(item.snippet?.publishedAt),
            description: item.snippet?.description || "",
            badge: "AI Top Pick"
          }));
          const filtered = filterAndRankByLanguage(hydrated);
          if (filtered.length > 0) {
            setBannerVideos(filtered.slice(0, 15));
            setBannerIndex(0);
          }
        }
      }
    } catch (err) {
      console.warn("Fetch banner error:", err);
    }
  };

  // Fetch Watchtime-Based AI Suggestions dynamically from official YouTube API
  const fetchWatchtimeSuggestions = async (topic: string, channel: string, channelId?: string) => {
    try {
      const params = new URLSearchParams({ maxResults: "12", regionCode });
      if (channelId) params.set("channelId", channelId);
      else if (channel) params.set("channel", channel);
      if (topic) params.set("topic", topic);

      const res = await fetch(`/api/yt/recommendations?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        if (data && data.items && data.items.length > 0) {
          const ids = data.items.map((i: any) => i.id?.videoId || i.id).filter(Boolean);
          const hydrated = await hydrateVideoBatch(ids);
          const mapped = hydrated.map((v) => ({
            ...v,
            badge: "Recommended"
          }));
          if (mapped.length > 0) {
            setWatchtimeSuggestions(mapped);
          }
        }
      }
    } catch (err) {
      console.warn("Fetch watchtime suggestions error:", err);
    }
  };

  // 5s Auto-Scroll for Top 15 Banner Carousel
  useEffect(() => {
    if (bannerVideos.length <= 1) return;
    const timer = setInterval(() => {
      setBannerIndex((prev) => (prev + 1) % bannerVideos.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [bannerVideos.length]);

  const handlePrevBanner = () => {
    setBannerIndex((prev) => (prev > 0 ? prev - 1 : bannerVideos.length - 1));
  };

  const handleNextBanner = () => {
    setBannerIndex((prev) => (prev + 1) % bannerVideos.length);
  };

  // ---------------------------------------------------------------------------
  // FETCH LIVE STREAMS: DYNAMIC GENRES FROM YOUTUBE DATA API V3
  // ---------------------------------------------------------------------------
  const fetchLiveStreams = async (category = "All") => {
    try {
      const catParam = category !== "All" ? `&category=${encodeURIComponent(category)}` : "";
      const res = await fetch(`/api/yt/live-streams?regionCode=${regionCode}${catParam}&maxResults=30`);
      if (res.ok) {
        const data = await res.json();
        if (data && data.items) {
          const items: YtVideo[] = data.items.map((item: any) => ({
            id: item.id,
            title: item.title,
            channelTitle: item.channelTitle,
            channelId: item.channelId,
            thumbnail: item.thumbnail,
            duration: "",
            isLive: true,
            badge: item.categoryTag || "Live",
            categoryTag: item.categoryTag || "Live",
            views: item.views || "Live now"
          }));

          setLiveVideos(items);
          setNewsLiveVideos(items.slice(0, 6));
        }
      }
    } catch (err) {
      console.warn("Fetch live streams error:", err);
    }
  };

  // ---------------------------------------------------------------------------
  // FETCH SHORTS FEED & 3+2 SLIDING WINDOW CACHE ENGINE (PAGINATED, INFINITE)
  // ---------------------------------------------------------------------------
  const fetchShortsFeed = async () => {
    try {
      const res = await fetch(`/api/yt/shorts?regionCode=${regionCode}&maxResults=25`);
      if (res.ok) {
        const data = await res.json();
        if (data && data.items) {
          if (data.nextPageToken) setShortsPageToken(data.nextPageToken);
          const ids = data.items.map((i: any) => i.id?.videoId || i.id).filter(Boolean);
          const hydrated = await hydrateVideoBatch(ids);
          const shorts = hydrated.map((v) => ({
            ...v,
            isShort: true,
            badge: "Shorts"
          }));

          const unseen = shorts.filter((v) => !seenShortIdsRef.current.has(v.id));
          unseen.forEach((v) => seenShortIdsRef.current.add(v.id));

          setShortsFeed(unseen);
          setShortsCache(unseen.slice(0, 3));
        }
      }
    } catch (err) {
      console.warn("Fetch shorts error:", err);
    }
  };

  // Sliding Window Cache for Shorts (Cache 3 past + current + 2 upcoming, auto clear on exit)
  useEffect(() => {
    if (activeNav !== "Shorts") {
      // Auto clear cache when closing/leaving Shorts tab
      setShortsCache([]);
      setActiveShortIndex(0);
      return;
    }

    if (shortsFeed.length === 0) {
      fetchShortsFeed();
      return;
    }

    // Sliding window: exactly up to 3 past + current + up to 2 upcoming
    const startIdx = Math.max(0, activeShortIndex - 3);
    const endIdx = Math.min(shortsFeed.length, activeShortIndex + 3);
    setShortsCache(shortsFeed.slice(startIdx, endIdx));

    // Near end -> proactively fetch next page of distinct shorts
    if (activeShortIndex >= shortsFeed.length - 3 && !isLoadingMoreShorts) {
      loadMoreShorts();
    }
  }, [activeNav, activeShortIndex, shortsFeed.length]);

  const handlePrevShort = () => {
    setActiveShortIndex((prev) => (prev > 0 ? prev - 1 : 0));
  };

  const handleNextShort = () => {
    setActiveShortIndex((prev) => {
      const next = prev + 1;
      if (next < shortsFeed.length) {
        return next;
      }
      // Never loop back to 0! Proactively load more shorts and hold position
      loadMoreShorts();
      return prev;
    });
  };

  const loadMoreShorts = async () => {
    if (isLoadingMoreShorts) return;
    setIsLoadingMoreShorts(true);
    try {
      const tokenParam = shortsPageToken ? `&pageToken=${encodeURIComponent(shortsPageToken)}` : "";
      const res = await fetch(`/api/yt/shorts?regionCode=${regionCode}&maxResults=25${tokenParam}`);
      if (res.ok) {
        const data = await res.json();
        if (data && data.items) {
          if (data.nextPageToken) setShortsPageToken(data.nextPageToken);
          const ids = data.items.map((i: any) => i.id?.videoId || i.id).filter(Boolean);
          const hydrated = await hydrateVideoBatch(ids);
          const shorts = hydrated.map((v) => ({
            ...v,
            isShort: true,
            badge: "Shorts"
          }));

          const unseen = shorts.filter((v) => !seenShortIdsRef.current.has(v.id));
          unseen.forEach((v) => seenShortIdsRef.current.add(v.id));

          if (unseen.length > 0) {
            setShortsFeed((prev) => [...prev, ...unseen]);
          }
        }
      }
    } catch (err) {
      console.warn("Load more shorts error:", err);
    } finally {
      setIsLoadingMoreShorts(false);
    }
  };

  // Fullscreen Shorts Wheel & Keyboard Controls (No outer page scroll)
  useEffect(() => {
    if (activeNav !== "Shorts") {
      document.body.style.overflow = "";
      return;
    }

    document.body.style.overflow = "hidden";
    let isTransitioning = false;
    let touchStartY = 0;

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      if (isTransitioning) return;
      if (Math.abs(e.deltaY) < 25) return;

      isTransitioning = true;
      if (e.deltaY > 0) {
        handleNextShort();
      } else {
        handlePrevShort();
      }
      setTimeout(() => {
        isTransitioning = false;
      }, 450);
    };

    const handleTouchStart = (e: TouchEvent) => {
      touchStartY = e.touches[0].clientY;
    };

    const handleTouchEnd = (e: TouchEvent) => {
      if (isTransitioning) return;
      const touchEndY = e.changedTouches[0].clientY;
      const diff = touchStartY - touchEndY;
      if (Math.abs(diff) > 40) {
        isTransitioning = true;
        if (diff > 0) {
          handleNextShort();
        } else {
          handlePrevShort();
        }
        setTimeout(() => {
          isTransitioning = false;
        }, 450);
      }
    };

    const handleShortsKeys = (e: KeyboardEvent) => {
      if (e.key === "ArrowDown" || e.key === "PageDown") {
        e.preventDefault();
        handleNextShort();
      } else if (e.key === "ArrowUp" || e.key === "PageUp") {
        e.preventDefault();
        handlePrevShort();
      } else if (e.key === "Escape") {
        setActiveNav("Home");
      }
    };

    const container = shortsContainerRef.current;
    if (container) {
      container.addEventListener("wheel", handleWheel, { passive: false });
      container.addEventListener("touchstart", handleTouchStart, { passive: true });
      container.addEventListener("touchend", handleTouchEnd, { passive: true });
    }
    window.addEventListener("keydown", handleShortsKeys);

    return () => {
      document.body.style.overflow = "";
      if (container) {
        container.removeEventListener("wheel", handleWheel);
        container.removeEventListener("touchstart", handleTouchStart);
        container.removeEventListener("touchend", handleTouchEnd);
      }
      window.removeEventListener("keydown", handleShortsKeys);
    };
  }, [activeNav, shortsFeed.length, activeShortIndex]);

  // ---------------------------------------------------------------------------
  // DYNAMIC HOME FEED BUILDER (ZERO Hardcoding!)
  // ---------------------------------------------------------------------------
  const fetchDynamicHomeFeed = async (isInitial = false) => {
    if (isFetchingFeedRef.current) return;
    isFetchingFeedRef.current = true;
    if (isInitial) setIsRefreshing(true);

    const affinities = deriveWatchAffinities(watchRecords);
    const { primaryChannel, primaryTopic } = affinities;
    setTopWatchedChannel(primaryChannel);
    setWatchtimeTopic(primaryTopic);

    // Fetch Banner, Live Streams, Shorts, and Watchtime Suggestions in parallel
    fetchBannerVideos(primaryTopic, primaryChannel);
    fetchLiveStreams();
    fetchShortsFeed(1);
    fetchWatchtimeSuggestions(primaryTopic, primaryChannel);

    try {
      refreshCounterRef.current += 1;
      const res = await fetch("/api/yt/home-feed?maxResults=24");
      if (res.ok) {
        const data = await res.json();
        if (data && data.items) {
          if (data.nextPageToken) setFeedPageToken(data.nextPageToken);
          const ids = data.items.map((i: any) => i.id?.videoId || i.id).filter(Boolean);
          const hydrated = await hydrateVideoBatch(ids);
          const filtered = filterAndRankByLanguage(hydrated);

          filtered.forEach((v) => seenVideoIdsRef.current.add(v.id));

          setHomeFeed(filtered);
          if (filtered.length > 0) setHeroVideo(filtered[0]);

          if (isInitial) {
            triggerToast(
              `✨ Recommended ${filtered.length} videos in Hindi & English`
            );
          }
        }
      }
    } catch (err) {
      console.warn("Fetch dynamic home feed error:", err);
    } finally {
      setIsRefreshing(false);
      isFetchingFeedRef.current = false;
    }
  };

  useEffect(() => {
    fetchDynamicHomeFeed(true);
  }, []);

  // ---------------------------------------------------------------------------
  // INFINITE SCROLL LOADER (20 at a time, strictly deduplicated against FYP)
  // ---------------------------------------------------------------------------
  const loadMoreFeed = async () => {
    if (isLoadingMore || isFetchingFeedRef.current) return;
    setIsLoadingMore(true);

    try {
      const url = feedPageToken
        ? `/api/yt/home-feed?pageToken=${encodeURIComponent(feedPageToken)}&maxResults=24`
        : `/api/yt/home-feed?maxResults=24`;

      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        if (data && data.items) {
          if (data.nextPageToken) setFeedPageToken(data.nextPageToken);
          const ids = data.items.map((i: any) => i.id?.videoId || i.id).filter(Boolean);

          // Deduplicate: No video should ever come again in FYP!
          const newIds = ids.filter((id: string) => !seenVideoIdsRef.current.has(id));
          if (newIds.length > 0) {
            newIds.forEach((id: string) => seenVideoIdsRef.current.add(id));
            const hydrated = await hydrateVideoBatch(newIds);
            const filtered = filterAndRankByLanguage(hydrated);

            setHomeFeed((prev) => {
              const existingSet = new Set(prev.map((v) => v.id));
              const unique = filtered.filter((v) => !existingSet.has(v.id));
              return [...prev, ...unique];
            });
            triggerToast(`✨ +${filtered.length} videos loaded`);
          }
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
        if (entries[0].isIntersecting && !isLoadingMore && activeNav === "Home" && activeFormat === "All") {
          loadMoreFeed();
        }
      },
      { rootMargin: "350px" }
    );

    if (loadMoreHomeTriggerRef.current) {
      observer.observe(loadMoreHomeTriggerRef.current);
    }
    return () => observer.disconnect();
  }, [isLoadingMore, feedPageToken, activeNav, activeFormat]);

  // ---------------------------------------------------------------------------
  // FORMAT FILTER SELECTOR (Podcasts, Nature & 4K, Tech, Gaming, Music, etc.)
  // ---------------------------------------------------------------------------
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
      let videos: YtVideo[] = [];

      if (formatId === "podcasts") {
        const res = await fetch("/api/yt/podcasts");
        if (res.ok) {
          const data = await res.json();
          if (data && data.items) {
            const ids = data.items.map((i: any) => i.id?.videoId || i.id).filter(Boolean);
            videos = await hydrateVideoBatch(ids);
          }
        }
      } else if (formatId === "nature") {
        const res = await fetch("/api/yt/nature");
        if (res.ok) {
          const data = await res.json();
          if (data && data.items) {
            const ids = data.items.map((i: any) => i.id?.videoId || i.id).filter(Boolean);
            videos = await hydrateVideoBatch(ids);
          }
        }
      } else if (formatId) {
        // YouTube category IDs (28 = Tech, 20 = Gaming, 10 = Music, 24 = Entertainment)
        const res = await fetch(`/api/yt/home-feed?videoCategoryId=${formatId}`);
        if (res.ok) {
          const data = await res.json();
          if (data && data.items) {
            const ids = data.items.map((i: any) => i.id?.videoId || i.id).filter(Boolean);
            videos = await hydrateVideoBatch(ids);
          }
        }
        if (videos.length === 0) {
          const directUrl = `https://www.googleapis.com/youtube/v3/videos?part=snippet,contentDetails,statistics&chart=mostPopular&regionCode=IN&videoCategoryId=${formatId}&maxResults=24&key=${YOUTUBE_API_KEY}`;
          const dRes = await fetch(directUrl);
          if (dRes.ok) {
            const dData = await dRes.json();
            if (dData && dData.items) {
              const ids = dData.items.map((i: any) => i.id).filter(Boolean);
              videos = await hydrateVideoBatch(ids);
            }
          }
        }
      }

      const filtered = filterAndRankByLanguage(videos);
      filtered.forEach((v) => seenVideoIdsRef.current.add(v.id));
      setHomeFeed(filtered);
      if (filtered.length > 0) setHeroVideo(filtered[0]);
      triggerToast(`Loaded ${filtered.length} videos for ${formatLabel}`);
    } catch (err) {
      console.warn("Format select error:", err);
    } finally {
      setIsRefreshing(false);
    }
  };

  // ---------------------------------------------------------------------------
  // VIDEO PLAYER & IFRAME CONTROLLER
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
        if (seniorHelpOpen) {
          setSeniorHelpOpen(false);
        } else if (speedMenuOpen || qualityMenuOpen) {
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
  }, [playingVideo, isMiniplayer, searchOpen, isPlaying, currentTime, ccEnabled, speedMenuOpen, qualityMenuOpen, showControls, seniorHelpOpen]);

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

  // Search Handler
  const handleSearchSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!searchQuery.trim()) return;

    setIsSearching(true);
    try {
      const generalSearchUrl = `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&maxResults=24&q=${encodeURIComponent(
        searchQuery
      )}&key=${YOUTUBE_API_KEY}`;

      const res = await fetch(generalSearchUrl);
      if (res.ok) {
        const data = await res.json();
        if (data && data.items) {
          const ids = data.items.map((i: any) => i.id?.videoId).filter(Boolean);
          const hydrated = await hydrateVideoBatch(ids);
          const filtered = filterAndRankByLanguage(hydrated);
          setSearchResults(filtered);
          setActiveNav("Search");
        }
      }
    } catch (err) {
      console.warn("Search error:", err);
    } finally {
      setIsSearching(false);
    }
  };

  // ---------------------------------------------------------------------------
  // RENDER CARD COMPONENT
  // ---------------------------------------------------------------------------
  const renderVideoCard = (video: YtVideo, key: string, playlist?: YtVideo[]) => {
    const isShortDuration =
      video.isShort ||
      (video.durationSeconds !== undefined && video.durationSeconds > 0 && video.durationSeconds < 60);

    return (
      <button
        key={key}
        type="button"
        className="yt-tv-card"
        onClick={() => playVideo(video, playlist || homeFeed)}
      >
        <div
          className="yt-tv-thumb"
          style={{ backgroundImage: `url("${video.thumbnail}")` }}
        >
          <span className="yt-tv-thumb-play">
            <Play size={16} fill="currentColor" />
          </span>

          {/* Duration Badge: RED if < 60s, LIVE badge if live */}
          {video.isLive ? (
            <span className="yt-tv-live-badge">
              <span className="yt-tv-live-dot" /> LIVE
            </span>
          ) : (
            <span className={`yt-tv-duration-badge ${isShortDuration ? "is-short-duration-red" : ""}`}>
              {isShortDuration ? (
                <>
                  <YouTubeShortsIcon size={11} /> {video.duration || "0:30"}
                </>
              ) : (
                video.duration || "12:30"
              )}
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
  };

  const renderPortraitShortCard = (short: YtVideo, idx: number) => {
    return (
      <button
        key={short.id + "-portrait-" + idx}
        type="button"
        className="yt-tv-portrait-short-card"
        onClick={() => {
          const feedIdx = shortsFeed.findIndex((s) => s.id === short.id);
          if (feedIdx >= 0) setActiveShortIndex(feedIdx);
          setActiveNav("Shorts");
        }}
      >
        <div
          className="yt-tv-portrait-thumb"
          style={{ backgroundImage: `url("${short.thumbnail}")` }}
        >
          <span className="yt-tv-short-badge" style={{ position: "absolute", top: "8px", left: "8px" }}>
            <YouTubeShortsIcon size={12} />
          </span>
          <span className="yt-tv-portrait-thumb-play">
            <Play size={16} fill="currentColor" />
          </span>
        </div>
        <div className="yt-tv-portrait-meta">
          <h4 className="yt-tv-portrait-title">{short.title}</h4>
          <div className="yt-tv-portrait-sub">
            {short.channelTitle} · {short.views || "Shorts"}
          </div>
        </div>
      </button>
    );
  };

  // Segregate Long Videos and Portrait Shorts
  const longVideos = homeFeed.filter(
    (v) => !v.isShort && (!v.durationSeconds || v.durationSeconds >= 60)
  );
  const availableShorts = shortsFeed.filter(
    (v) => v.isShort || (v.durationSeconds !== undefined && v.durationSeconds > 0 && v.durationSeconds < 60)
  );

  return (
    <main
      className={`yt-tv-page ${seniorMode ? "senior-mode" : ""}`}
      style={{ minHeight: "100vh", backgroundColor: "#090909", color: "#fff" }}
    >
      {/* Toast Alert */}
      {toastMessage && (
        <div className="yt-tv-toast-alert">
          <Sparkles size={14} color="#ff1f2d" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Top Header Navigation Bar */}
      <header className="yt-tv-topbar">
        {/* Brand */}
        <div
          className="yt-tv-brand"
          onClick={() => {
            setActiveNav("Home");
            setActiveFormat("All");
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

        {/* Navigation Tabs */}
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
          {/* Senior Accessibility Toggle */}
          <button
            type="button"
            className={`yt-tv-senior-toggle-btn ${seniorMode ? "is-active" : ""}`}
            onClick={toggleSeniorMode}
            title="Senior Citizen Mode (Comfort, Larger Fonts & High Contrast)"
          >
            👓 {seniorMode ? "Senior Mode ON" : "Senior Mode"}
          </button>

          {/* Senior Keyboard Help */}
          <button
            type="button"
            onClick={() => setSeniorHelpOpen(true)}
            title="TV Remote & Keyboard Shortcuts Help"
          >
            <HelpCircle size={18} />
          </button>

          {/* Refresh Feed */}
          <button
            type="button"
            onClick={() => fetchDynamicHomeFeed(true)}
            title="Refresh Feed (Dynamic Hindi & English Recommendations)"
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

          {/* User Account */}
          <button type="button" aria-label="Account">
            <UserCircle size={21} />
          </button>
        </div>
      </header>

      {/* Senior Help Modal */}
      {seniorHelpOpen && (
        <div className="yt-tv-senior-help-modal" onClick={() => setSeniorHelpOpen(false)}>
          <div className="yt-tv-senior-help-box" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h3>📺 TV Remote & Keyboard Guide</h3>
              <button
                type="button"
                onClick={() => setSeniorHelpOpen(false)}
                style={{ background: "transparent", border: "none", color: "#fff", cursor: "pointer" }}
              >
                <X size={20} />
              </button>
            </div>
            <div className="yt-tv-senior-help-grid">
              <div className="yt-tv-senior-help-item">
                <span className="yt-tv-senior-key">Space</span>
                <span className="yt-tv-senior-desc">Play / Pause video</span>
              </div>
              <div className="yt-tv-senior-help-item">
                <span className="yt-tv-senior-key">← / →</span>
                <span className="yt-tv-senior-desc">Rewind / Fast Forward 10s</span>
              </div>
              <div className="yt-tv-senior-help-item">
                <span className="yt-tv-senior-key">↑ / ↓</span>
                <span className="yt-tv-senior-desc">Previous / Next Short in Shorts page</span>
              </div>
              <div className="yt-tv-senior-help-item">
                <span className="yt-tv-senior-key">M</span>
                <span className="yt-tv-senior-desc">Picture-in-Picture Miniplayer</span>
              </div>
              <div className="yt-tv-senior-help-item">
                <span className="yt-tv-senior-key">C</span>
                <span className="yt-tv-senior-desc">Toggle Subtitles (CC)</span>
              </div>
              <div className="yt-tv-senior-help-item">
                <span className="yt-tv-senior-key">H</span>
                <span className="yt-tv-senior-desc">Hide / Show Top Player HUD</span>
              </div>
              <div className="yt-tv-senior-help-item">
                <span className="yt-tv-senior-key">N / P</span>
                <span className="yt-tv-senior-desc">Next / Previous Video in Playlist</span>
              </div>
              <div className="yt-tv-senior-help-item">
                <span className="yt-tv-senior-key">Esc</span>
                <span className="yt-tv-senior-desc">Close player or search</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Search Input Popover */}
      {searchOpen && (
        <form className="yt-tv-search" onSubmit={handleSearchSubmit}>
          <Search size={17} />
          <input
            autoFocus
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search YouTube (Hindi, English, Channels)..."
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

      {/* Format Category Chips Bar (HIDDEN on Shorts Page!) */}
      {activeNav !== "Shorts" && (
        <div className="yt-tv-format-row" aria-label="YouTube categories">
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

      {/* ============================================================= */}
      {/* COMPACT TOP 15 AI HERO BANNER (Active ONLY on Home + All)     */}
      {/* ============================================================= */}
      {activeNav === "Home" && activeFormat === "All" && (bannerVideos.length > 0 || heroVideo) && (() => {
        const currentBanner = bannerVideos[bannerIndex] || heroVideo;
        if (!currentBanner) return null;
        return (
          <section
            className="yt-tv-hero"
            style={{
              maxHeight: "300px",
              minHeight: "260px",
              backgroundImage: `linear-gradient(90deg, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.7) 50%, rgba(0,0,0,0.25) 100%), linear-gradient(0deg, #090909 0%, transparent 60%), url("${currentBanner.thumbnail}")`
            }}
          >
            <div className="yt-tv-hero-copy">
              <div className="yt-tv-kicker">
                <Sparkles size={13} color="#ff1f2d" />
                <span>
                  {watchtimeTopic
                    ? `AI Top Recommendation • #${watchtimeTopic}`
                    : topWatchedChannel
                    ? `AI Top Pick • ${topWatchedChannel}`
                    : "AI Curated Top 15"}
                </span>
                <span className="yt-tv-hero-counter">
                  {(bannerIndex + 1).toString().padStart(2, "0")} / {Math.max(bannerVideos.length, 1).toString().padStart(2, "0")}
                </span>
              </div>

              <h1 style={{ fontSize: "24px", lineHeight: 1.25, margin: "8px 0 6px", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
                {currentBanner.title}
              </h1>

              <p style={{ fontSize: "12.5px", color: "rgba(255,255,255,0.7)", margin: "0 0 12px", display: "-webkit-box", WebkitLineClamp: 1, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
                {currentBanner.description && currentBanner.description.trim().length > 0
                  ? currentBanner.description
                  : `${currentBanner.channelTitle} · Based on your watch habits in Hindi & English.`}
              </p>

              <div className="yt-tv-hero-actions">
                <button
                  className="yt-tv-watch"
                  type="button"
                  onClick={() => playVideo(currentBanner, bannerVideos.length > 0 ? bannerVideos : homeFeed)}
                >
                  <Play size={14} fill="currentColor" /> Watch Now
                </button>
                <button
                  className="yt-tv-add"
                  type="button"
                  onClick={() => toggleLike(currentBanner)}
                >
                  <Heart size={14} fill={likedVideos.some(v => v.id === currentBanner.id) ? "#ff3b47" : "none"} color={likedVideos.some(v => v.id === currentBanner.id) ? "#ff3b47" : "#fff"} />
                  {likedVideos.some(v => v.id === currentBanner.id) ? "Liked" : "Add to Liked"}
                </button>
              </div>
            </div>

            {/* Navigation Arrows */}
            <button
              type="button"
              className="yt-tv-hero-nav-btn yt-tv-hero-nav-left"
              onClick={handlePrevBanner}
              title="Previous banner"
            >
              <ChevronLeft size={20} />
            </button>
            <button
              type="button"
              className="yt-tv-hero-nav-btn yt-tv-hero-nav-right"
              onClick={handleNextBanner}
              title="Next banner"
            >
              <ChevronRight size={20} />
            </button>

            {/* Dots */}
            {bannerVideos.length > 1 && (
              <div className="yt-tv-hero-progress">
                {bannerVideos.slice(0, 15).map((_, i) => (
                  <button
                    key={"dot-" + i}
                    type="button"
                    className={`yt-tv-hero-dot ${i === bannerIndex ? "is-active" : ""}`}
                    onClick={() => setBannerIndex(i)}
                    title={`Slide ${i + 1}`}
                  />
                ))}
              </div>
            )}
          </section>
        );
      })()}

      {/* ============================================================= */}
      {/* PURE FULLSCREEN SHORTS PAGE (Fits screen, no scroll, right rail) */}
      {/* ============================================================= */}
      {activeNav === "Shorts" && (
        <div className="yt-tv-shorts-fullscreen-page" ref={shortsContainerRef}>
          {shortsFeed.length > 0 ? (() => {
            const currentShort = shortsFeed[activeShortIndex] || shortsFeed[0];
            const isLiked = likedVideos.some((v) => v.id === currentShort.id);
            const chAvatar = channelAvatars[currentShort.channelId || ""] || currentShort.channelAvatar;

            return (
              <div className="yt-tv-shorts-container">
                <div className="yt-tv-shorts-scroll-hint">
                  <ChevronUp size={14} /> Scroll or use Arrow keys <ChevronDown size={14} />
                </div>

                {/* 9:16 Portrait Video Viewport */}
                <div className="yt-tv-shorts-viewport">
                  <iframe
                    key={currentShort.id}
                    src={`https://www.youtube-nocookie.com/embed/${currentShort.id}?autoplay=1&enablejsapi=1&rel=0&controls=1&modestbranding=1`}
                    title={currentShort.title}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />

                  {/* Bottom Metadata Info */}
                  <div className="yt-tv-shorts-meta-overlay">
                    <div className="yt-tv-shorts-meta-channel">
                      {chAvatar ? (
                        <img
                          className="yt-tv-shorts-channel-avatar"
                          src={chAvatar}
                          alt={currentShort.channelTitle}
                          onError={(e) => {
                            (e.currentTarget as HTMLImageElement).style.display = "none";
                          }}
                        />
                      ) : (
                        <div
                          className="yt-tv-shorts-channel-avatar"
                          style={{ background: "#333", display: "grid", placeItems: "center", fontSize: "12px", color: "#fff" }}
                        >
                          {(currentShort.channelTitle || "S")[0].toUpperCase()}
                        </div>
                      )}
                      <span className="yt-tv-shorts-channel-name">
                        @{currentShort.channelTitle.replace(/\s+/g, "").toLowerCase()}
                      </span>
                    </div>
                    <h3 className="yt-tv-shorts-title-text">{currentShort.title}</h3>
                  </div>
                </div>

                {/* Right Action Rail (Up, Like, Dislike, Down, Exit) */}
                <div className="yt-tv-shorts-controls-rail">
                  {/* Prev Short */}
                  <button
                    type="button"
                    className="yt-tv-shorts-action-btn"
                    onClick={handlePrevShort}
                    title="Previous Short (Arrow Up)"
                  >
                    <ChevronUp size={24} />
                    <span className="yt-tv-shorts-action-label">Prev</span>
                  </button>

                  {/* Like */}
                  <button
                    type="button"
                    className={`yt-tv-shorts-action-btn ${isLiked ? "is-liked" : ""}`}
                    onClick={() => toggleLike(currentShort)}
                    title={isLiked ? "Unlike" : "Like"}
                  >
                    <Heart size={22} fill={isLiked ? "#ff1f2d" : "none"} color={isLiked ? "#ff1f2d" : "#fff"} />
                    <span className="yt-tv-shorts-action-label">{isLiked ? "Liked" : "Like"}</span>
                  </button>

                  {/* Dislike */}
                  <button
                    type="button"
                    className="yt-tv-shorts-action-btn"
                    onClick={() => {
                      triggerToast("Feedback recorded");
                      handleNextShort();
                    }}
                    title="Dislike"
                  >
                    <ThumbsDown size={20} />
                    <span className="yt-tv-shorts-action-label">Dislike</span>
                  </button>

                  {/* Next Short */}
                  <button
                    type="button"
                    className="yt-tv-shorts-action-btn"
                    style={{ background: "#ff1f2d", borderColor: "#ff1f2d" }}
                    onClick={handleNextShort}
                    title="Next Short (Arrow Down)"
                  >
                    <ChevronDown size={24} />
                    <span className="yt-tv-shorts-action-label">Next</span>
                  </button>

                  {/* Exit to Home */}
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
            );
          })() : (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "12px", color: "#fff" }}>
              <Loader2 className="animate-spin" size={32} />
              <span>Loading Shorts...</span>
            </div>
          )}
        </div>
      )}

      {/* Main Content Area */}
      {activeNav !== "Shorts" && (
        <div className="yt-tv-content">
          {/* Search Results */}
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
                {searchResults.map((video, idx) =>
                  renderVideoCard(video, video.id + "-search-" + idx, searchResults)
                )}
              </div>
              <div className="yt-tv-divider" />
            </section>
          )}

          {/* ============================================================= */}
          {/* DEDICATED LIVE PAGE (60:20:20 News:Comedy:Movies)             */}
          {/* ============================================================= */}
          {activeNav === "Live" && (() => {
            const displayedLiveVideos = liveCategoryFilter === "All"
              ? liveVideos
              : liveVideos.filter((v) => (v.categoryTag || v.badge) === liveCategoryFilter);
            const liveNewsCount = liveVideos.filter((v) => (v.categoryTag || v.badge) === "News").length;
            const liveComedyCount = liveVideos.filter((v) => (v.categoryTag || v.badge) === "Comedy").length;
            const liveMoviesCount = liveVideos.filter((v) => (v.categoryTag || v.badge) === "Movies").length;

            return (
              <section className="yt-tv-section">
                <div className="yt-tv-section-head">
                  <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                    <span className="yt-tv-live-badge" style={{ position: "static" }}>
                      <span className="yt-tv-live-dot" /> LIVE 60:20:20
                    </span>
                    <h2>Active Live Broadcasts ({displayedLiveVideos.length})</h2>
                    <div style={{ display: "flex", gap: "8px", marginLeft: "12px", flexWrap: "wrap" }}>
                      {["All", "News", "Comedy", "Movies"].map((cat) => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setLiveCategoryFilter(cat)}
                          style={{
                            padding: "4px 12px",
                            borderRadius: "999px",
                            fontSize: "11px",
                            fontWeight: 600,
                            border: liveCategoryFilter === cat ? "1px solid #ff3b47" : "1px solid rgba(255,255,255,0.15)",
                            background: liveCategoryFilter === cat ? "rgba(255,59,71,0.25)" : "rgba(255,255,255,0.06)",
                            color: liveCategoryFilter === cat ? "#ffffff" : "rgba(255,255,255,0.7)",
                            cursor: "pointer"
                          }}
                        >
                          {cat === "All"
                            ? `All (${liveVideos.length})`
                            : cat === "News"
                            ? `News 60% (${liveNewsCount})`
                            : cat === "Comedy"
                            ? `Comedy 20% (${liveComedyCount})`
                            : `Movies 20% (${liveMoviesCount})`}
                        </button>
                      ))}
                    </div>
                  </div>
                  <button type="button" onClick={() => fetchLiveStreams(true)}>
                    Refresh Streams <span>↻</span>
                  </button>
                </div>
                <div className="yt-tv-card-row">
                  {displayedLiveVideos.map((video, idx) =>
                    renderVideoCard(video, video.id + "-live-" + idx, liveVideos)
                  )}
                </div>
                <div className="yt-tv-divider" />
              </section>
            );
          })()}

          {/* ============================================================= */}
          {/* HOME LIVE NEWS SHELF (Render ONLY when Home + All is active)   */}
          {/* ============================================================= */}
          {activeNav === "Home" && activeFormat === "All" && newsLiveVideos.length > 0 && (
            <section className="yt-tv-section">
              <div className="yt-tv-section-head">
                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <span className="yt-tv-live-badge" style={{ position: "static" }}>
                    <span className="yt-tv-live-dot" /> LIVE NEWS
                  </span>
                  <h2>Live Streams & Broadcasts ({newsLiveVideos.length})</h2>
                </div>
                <button type="button" onClick={() => setActiveNav("Live")}>
                  View All Live <span>›</span>
                </button>
              </div>
              <div className="yt-tv-card-row">
                {newsLiveVideos.slice(0, 3).map((video, idx) =>
                  renderVideoCard(video, video.id + "-home-news-" + idx, newsLiveVideos)
                )}
              </div>
              <div className="yt-tv-divider" />
            </section>
          )}

          {/* ============================================================= */}
          {/* BECAUSE YOU WATCHED SHELF (Render ONLY when Home + All is active) */}
          {/* ============================================================= */}
          {activeNav === "Home" && activeFormat === "All" && watchtimeSuggestions.length > 0 && (
            <section className="yt-tv-section">
              <div className="yt-tv-section-head">
                <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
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
                <button type="button" onClick={() => fetchDynamicHomeFeed(true)}>
                  New Suggestions <span>↻</span>
                </button>
              </div>
              <div className="yt-tv-card-row">
                {watchtimeSuggestions.slice(0, 6).map((video, idx) =>
                  renderVideoCard(video, video.id + "-watchtime-" + idx, watchtimeSuggestions)
                )}
              </div>
              <div className="yt-tv-divider" />
            </section>
          )}

          {/* ============================================================= */}
          {/* WATCH HISTORY                                                 */}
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
                  {watchRecords.map((record, idx) =>
                    renderVideoCard(
                      {
                        id: record.id,
                        title: record.title,
                        channelTitle: record.channelTitle,
                        channelId: record.channelId,
                        channelAvatar: record.channelAvatar,
                        thumbnail: record.thumbnail,
                        duration: record.duration,
                        durationSeconds: record.durationSeconds,
                        views: `Watched ${record.watchedSeconds}s`,
                        timeAgo: formatTimeAgo(new Date(record.lastWatchedAt).toISOString()),
                        isLive: record.isLive,
                        isShort: record.isShort
                      },
                      record.id + "-history-" + idx,
                      watchRecords.map((r) => ({
                        id: r.id,
                        title: r.title,
                        channelTitle: r.channelTitle,
                        thumbnail: r.thumbnail,
                        duration: r.duration
                      }))
                    )
                  )}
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
                  {likedVideos.map((video, idx) =>
                    renderVideoCard(video, video.id + "-liked-" + idx, likedVideos)
                  )}
                </div>
              )}
              <div className="yt-tv-divider" />
            </section>
          )}

          {/* ============================================================= */}
          {/* MAIN DYNAMIC FEED (Home & Explore) - INTERSPERSED (v,v,v v,v,v s,s,s,s,s) */}
          {/* ============================================================= */}
          {(activeNav === "Home" || activeNav === "Explore") && (
            <section className="yt-tv-section">
              <div className="yt-tv-section-head">
                <h2>{activeFormat === "All" ? "Recommended For You" : `${activeFormat} Feed`}</h2>
                <button type="button" onClick={() => fetchDynamicHomeFeed(true)}>
                  Refresh Feed <span>↻</span>
                </button>
              </div>

              {/* Feed Content */}
              {homeFeed.length === 0 && (
                <div className="yt-tv-card-row">
                  {[1, 2, 3, 4, 5, 6].map((sk) => (
                    <div key={"skeleton-" + sk} className="yt-tv-skeleton-card">
                      <div className="yt-tv-skeleton-thumb" />
                      <div className="yt-tv-skeleton-line" style={{ width: "80%" }} />
                      <div className="yt-tv-skeleton-line" style={{ width: "40%" }} />
                    </div>
                  ))}
                </div>
              )}

              {/* In Category View (activeFormat !== "All"), display only the category cards directly */}
              {activeFormat !== "All" && (
                <div className="yt-tv-card-row">
                  {homeFeed.map((video, idx) =>
                    renderVideoCard(video, video.id + "-category-" + idx, homeFeed)
                  )}
                </div>
              )}

              {/* In Home View (activeFormat === "All"), render Interspersed Layout (6 long videos -> 5 portrait shorts -> 6 long videos...) */}
              {activeFormat === "All" && homeFeed.length > 0 && (
                <>
                  {chunkArray(longVideos, 6).map((chunk, chunkIdx) => {
                    const shortsForThisShelf = availableShorts.slice(chunkIdx * 5, (chunkIdx + 1) * 5);
                    return (
                      <React.Fragment key={"chunk-" + chunkIdx}>
                        {/* 6 Long Videos (3 cards per row x 2 rows) */}
                        <div className="yt-tv-card-row">
                          {chunk.map((video, idx) =>
                            renderVideoCard(video, `home-chunk-${chunkIdx}-${idx}`, homeFeed)
                          )}
                        </div>

                        {/* Interspersed 5 Portrait Shorts Shelf */}
                        {shortsForThisShelf.length > 0 && (
                          <div className="yt-tv-shorts-panel">
                            <div className="yt-tv-shorts-panel-head">
                              <h2>
                                <YouTubeShortsIcon size={22} />
                                Shorts
                              </h2>
                              <button type="button" onClick={() => setActiveNav("Shorts")}>
                                View All <span>›</span>
                              </button>
                            </div>
                            <div className="yt-tv-shorts-panel-grid">
                              {shortsForThisShelf.map((short, sIdx) =>
                                renderPortraitShortCard(short, sIdx)
                              )}
                            </div>
                          </div>
                        )}
                        <div className="yt-tv-divider" />
                      </React.Fragment>
                    );
                  })}
                </>
              )}

              {/* Load More Button + Intersection Sentinel */}
              {activeFormat === "All" && (
                <>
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
                </>
              )}
            </section>
          )}
        </div>
      )}

      {/* Footer */}
      {activeNav !== "Shorts" && (
        <footer className="yt-tv-footer">
          <span>YouTube TV · Live Streams & Durations Active · Pure Dynamic YouTube Data</span>
          <span>Space: Play/Pause · M: Miniplayer · H: Hide HUD · C: CC · ←/→: ±10s · N/P: Next/Prev</span>
        </footer>
      )}

      {/* ============================================================= */}
      {/* VIDEO PLAYER: MODAL OR FLOATING BOTTOM-RIGHT MINIPLAYER       */}
      {/* ============================================================= */}
      {playingVideo && (
        <>
          {isMiniplayer ? (
            /* Miniplayer Mode */
            <div className="yt-tv-miniplayer">
              <div className="yt-tv-miniplayer-hud">
                <div style={{ maxWidth: "200px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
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
                src={`https://www.youtube-nocookie.com/embed/${playingVideo.id}?autoplay=1&enablejsapi=1&rel=0&controls=1&modestbranding=1${ccEnabled ? "&cc_load_policy=1" : ""}`}
                title={playingVideo.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                allowFullScreen
                style={{ width: "100%", height: "100%", border: "none" }}
              />
            </div>
          ) : (
            /* Full Player Modal */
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
              {/* Invisible Top Hover Zone (Keeps HUD Responsive) */}
              <div
                style={{
                  position: "absolute",
                  top: 0,
                  left: 0,
                  right: 0,
                  height: "72px",
                  zIndex: 19
                }}
                onMouseEnter={() => {
                  setShowControls(true);
                  resetHudTimer();
                }}
              />

              {/* Floating restore button when controls are hidden */}
              {!showControls && (
                <button
                  type="button"
                  className="yt-tv-ctrl-btn"
                  onClick={() => {
                    setShowControls(true);
                    resetHudTimer();
                  }}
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

              {/* Top Player HUD (Auto-fades out after 4s of idle) */}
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
                onMouseEnter={() => {
                  setHudHovered(true);
                  setShowControls(true);
                }}
                onMouseLeave={() => {
                  setHudHovered(false);
                  resetHudTimer();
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
                    {playingVideo.channelTitle} · Track {playingIndex + 1} of {currentPlaylist.length || 1}
                  </span>
                </div>

                <div className="yt-tv-player-cluster">
                  {/* Hide Controls */}
                  <button
                    type="button"
                    className="yt-tv-ctrl-btn"
                    onClick={() => {
                      setShowControls(false);
                      triggerToast("Controls hidden (Move mouse or press H to restore)");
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

                  {/* Autoplay */}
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

                  {/* Miniplayer */}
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

                  {/* Close */}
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

              {/* YouTube Embed Player with Native Controls (controls=1) */}
              <iframe
                ref={iframeRef}
                src={`https://www.youtube-nocookie.com/embed/${playingVideo.id}?autoplay=1&enablejsapi=1&rel=0&controls=1&modestbranding=1${ccEnabled ? "&cc_load_policy=1" : ""}`}
                title={playingVideo.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                allowFullScreen
                style={{ width: "100%", height: "100%", border: "none" }}
              />
            </div>
          )}
        </>
      )}
    </main>
  );
}
