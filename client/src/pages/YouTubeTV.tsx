import {
  ArrowLeft,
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
import React, { useCallback, useEffect, useRef, useState } from "react";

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

// ISO 8601 to Clock string (MM:SS or HH:MM:SS)
function formatDuration(pt?: string): string {
  if (!pt || pt === "P0D" || pt === "PT0S") return "";
  if (pt.includes(":")) return pt;
  const match = pt.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/i);
  if (!match) return "";
  const hours = parseInt(match[1] || "0", 10);
  const minutes = parseInt(match[2] || "0", 10);
  const seconds = parseInt(match[3] || "0", 10);
  if (hours > 0) {
    return `${hours}:${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`;
  }
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

// Robust Duration Parser: Supports ISO 8601, clock format (HH:MM:SS / MM:SS), and numbers
function parseDurationSeconds(val?: string | number): number {
  if (!val) return 0;
  if (typeof val === "number") return val;
  const str = String(val).trim();
  if (!str || str === "P0D" || str === "PT0S") return 0;

  if (str.includes(":")) {
    const parts = str.split(":").map((p) => parseInt(p, 10) || 0);
    if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
    if (parts.length === 2) return parts[0] * 60 + parts[1];
  }

  const match = str.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/i);
  if (match) {
    const hours = parseInt(match[1] || "0", 10);
    const minutes = parseInt(match[2] || "0", 10);
    const seconds = parseInt(match[3] || "0", 10);
    return hours * 3600 + minutes * 60 + seconds;
  }

  const num = parseInt(str, 10);
  return isNaN(num) ? 0 : num;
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

export const DEFAULT_CATALOG_VIDEOS: YtVideo[] = [
  {
    id: "ed6E9UFv7jQ",
    title: "THE VVAAN - Official Trailer | Sidharth Malhotra | Tamannaah | In Cinemas 25th Sept 2026",
    channelTitle: "Balaji Motion Pictures",
    channelId: "UCSHLoG-bXj1aVA2T5y8t84A",
    thumbnail: "https://i.ytimg.com/vi/ed6E9UFv7jQ/hqdefault.jpg",
    duration: "2:45",
    durationSeconds: 165,
    views: "21M views",
    timeAgo: "3 days ago"
  },
  {
    id: "vRjaGgDsWSo",
    title: "Casa Tupka Anthemo | @YoYoHoneySingh feat. Priyanshi | Full Video",
    channelTitle: "Yo Yo Honey Singh",
    channelId: "UC1KonH1j8WMhc5cT6Bp7NtA",
    thumbnail: "https://i.ytimg.com/vi/vRjaGgDsWSo/hqdefault.jpg",
    duration: "3:42",
    durationSeconds: 222,
    views: "15M views",
    timeAgo: "2 days ago"
  },
  {
    id: "uUiTW5XOASc",
    title: "How Minecraft Mobs Act when you leave the game...",
    channelTitle: "Carry Depie",
    channelId: "UClqifC6Nd7v-IfTqce4k62A",
    thumbnail: "https://i.ytimg.com/vi/uUiTW5XOASc/hqdefault.jpg",
    duration: "18:58",
    durationSeconds: 1138,
    views: "1.7M views",
    timeAgo: "2 days ago"
  },
  {
    id: "0XStJayUrUY",
    title: "Top VC: One Trait That Separates Billionaire Founders From The Rest | Sasha | FO564 Raj Shamani",
    channelTitle: "Raj Shamani",
    channelId: "UCzwCEE_PchiBULMnAJqhGVg",
    thumbnail: "https://i.ytimg.com/vi/0XStJayUrUY/hqdefault.jpg",
    duration: "1:15:32",
    durationSeconds: 4532,
    views: "890K views",
    timeAgo: "1 day ago"
  },
  {
    id: "ZMg5MbaXmcw",
    title: "Rajasthan Ki Jai! 🚩| Rajveer Sir Returns On TRS | Jauhar, Art, Jains & Ancient History",
    channelTitle: "Ranveer Allahbadia",
    channelId: "UCzwCEE_PchiBULMnAJqhGVg",
    thumbnail: "https://i.ytimg.com/vi/ZMg5MbaXmcw/hqdefault.jpg",
    duration: "2:04:12",
    durationSeconds: 7452,
    views: "2.4M views",
    timeAgo: "2 days ago"
  },
  {
    id: "LXb3EKWsInQ",
    title: "COSTA RICA IN 4K 60fps HDR (ULTRA HD)",
    channelTitle: "Jacob + Katie Schwarz",
    channelId: "UCJ9x657Hw",
    thumbnail: "https://i.ytimg.com/vi/LXb3EKWsInQ/hqdefault.jpg",
    duration: "5:14",
    durationSeconds: 314,
    views: "98M views",
    timeAgo: "1 year ago"
  },
  {
    id: "BHACKCNDMW8",
    title: "3 Hours of Amazing Nature Scenery & Relaxing Music for Stress Relief",
    channelTitle: "Nature Relaxation Films",
    channelId: "UCJ9x657Hw2",
    thumbnail: "https://i.ytimg.com/vi/BHACKCNDMW8/hqdefault.jpg",
    duration: "3:00:00",
    durationSeconds: 10800,
    views: "45M views",
    timeAgo: "6 months ago"
  },
  {
    id: "SuPG2fvyKAU",
    title: "Stunning Wildlife Encounters | BBC Earth",
    channelTitle: "BBC Earth",
    channelId: "UCwmZiChSryoWQCZMIQezgTg",
    thumbnail: "https://i.ytimg.com/vi/SuPG2fvyKAU/hqdefault.jpg",
    duration: "12:15",
    durationSeconds: 735,
    views: "1.1M views",
    timeAgo: "1 day ago"
  },
  {
    id: "9j8yJLeBzDo",
    title: "Ajit Doval's Ex-Deputy On Putin, Modi, and The Next War | Dostcast w/ Pankaj Saran",
    channelTitle: "Dostcast",
    channelId: "UCzwCEE_PchiBULMnAJqhGVg",
    thumbnail: "https://i.ytimg.com/vi/9j8yJLeBzDo/hqdefault.jpg",
    duration: "1:45:20",
    durationSeconds: 6320,
    views: "720K views",
    timeAgo: "3 days ago"
  }
];

export const DEFAULT_SHORTS_VIDEOS: YtVideo[] = [
  {
    id: "hCQ1CLC6L6Y",
    title: "Things we did as kids 🥺",
    channelTitle: "YouTube India",
    thumbnail: "https://i.ytimg.com/vi/hCQ1CLC6L6Y/hqdefault.jpg",
    duration: "0:45",
    durationSeconds: 45,
    isShort: true,
    views: "2.5M views",
    badge: "Shorts"
  },
  {
    id: "6WZ-Gz6xGCQ",
    title: "When backbenchers solve the hardest math problem 😂",
    channelTitle: "YouTube India",
    thumbnail: "https://i.ytimg.com/vi/6WZ-Gz6xGCQ/hqdefault.jpg",
    duration: "0:52",
    durationSeconds: 52,
    isShort: true,
    views: "1.8M views",
    badge: "Shorts"
  },
  {
    id: "Aq1EWrrpGwI",
    title: "Unbelievable science experiment in 60 seconds 🤯",
    channelTitle: "Crazy XYZ",
    thumbnail: "https://i.ytimg.com/vi/Aq1EWrrpGwI/hqdefault.jpg",
    duration: "0:58",
    durationSeconds: 58,
    isShort: true,
    views: "4.2M views",
    badge: "Shorts"
  },
  {
    id: "fiuqNkg6rJI",
    title: "World's most powerful magnet vs phone 📱⚡",
    channelTitle: "MR. INDIAN HACKER",
    thumbnail: "https://i.ytimg.com/vi/fiuqNkg6rJI/hqdefault.jpg",
    duration: "0:49",
    durationSeconds: 49,
    isShort: true,
    views: "6.1M views",
    badge: "Shorts"
  },
  {
    id: "pzDRfya9hig",
    title: "Testing crazy viral life hacks! 😱",
    channelTitle: "Crazy XYZ",
    thumbnail: "https://i.ytimg.com/vi/pzDRfya9hig/hqdefault.jpg",
    duration: "0:41",
    durationSeconds: 41,
    isShort: true,
    views: "3.4M views",
    badge: "Shorts"
  }
];

export const DEFAULT_LIVE_VIDEOS: YtVideo[] = [
  {
    id: "BwuNTHm-BRA",
    title: "Aaj Tak Live: Non-Stop Hindi News",
    channelTitle: "Aaj Tak",
    thumbnail: "https://img.youtube.com/vi/BwuNTHm-BRA/hqdefault.jpg",
    isLive: true,
    views: "250K watching",
    categoryTag: "News"
  },
  {
    id: "nzasq87_s5Q",
    title: "ABP News Live TV: Hindi Samachar",
    channelTitle: "ABP News",
    thumbnail: "https://img.youtube.com/vi/nzasq87_s5Q/hqdefault.jpg",
    isLive: true,
    views: "180K watching",
    categoryTag: "News"
  },
  {
    id: "xtFo8sGpS-k",
    title: "NDTV India 24x7 Live Stream",
    channelTitle: "NDTV India",
    thumbnail: "https://img.youtube.com/vi/xtFo8sGpS-k/hqdefault.jpg",
    isLive: true,
    views: "140K watching",
    categoryTag: "News"
  },
  {
    id: "-Xc3l4E9AkM",
    title: "India TV Live: Latest National Hindi News",
    channelTitle: "India TV",
    thumbnail: "https://img.youtube.com/vi/-Xc3l4E9AkM/hqdefault.jpg",
    isLive: true,
    views: "120K watching",
    categoryTag: "News"
  },
  {
    id: "yMHE2K2zsKo",
    title: "News24 Live: Breaking News Coverage",
    channelTitle: "News24",
    thumbnail: "https://img.youtube.com/vi/yMHE2K2zsKo/hqdefault.jpg",
    isLive: true,
    views: "95K watching",
    categoryTag: "News"
  },
  {
    id: "lGU5Jynvgg4",
    title: "Zee News Live TV Hindi",
    channelTitle: "Zee News",
    thumbnail: "https://img.youtube.com/vi/lGU5Jynvgg4/hqdefault.jpg",
    isLive: true,
    views: "160K watching",
    categoryTag: "News"
  }
];

export function mapRawYouTubeItem(item: any, records: WatchRecord[] = []): YtVideo {
  if (!item) {
    return DEFAULT_CATALOG_VIDEOS[0];
  }

  const id = typeof item.id === "object" ? item.id?.videoId || "" : item.id || "";
  const isLive =
    item.isLive ||
    item.snippet?.liveBroadcastContent === "live" ||
    item.contentDetails?.duration === "P0D" ||
    item.contentDetails?.duration === "PT0S" ||
    Boolean(item.liveStreamingDetails && !item.liveStreamingDetails.actualEndTime);

  const durationSec = item.durationSeconds !== undefined ? item.durationSeconds : parseDurationSeconds(item.contentDetails?.duration);
  const hasShortsTag =
    Boolean(item.snippet?.title?.toLowerCase().includes("#shorts") ||
      item.snippet?.description?.toLowerCase().includes("#shorts"));
  const isUnder60s = !isLive && durationSec > 0 && durationSec < 60;
  const isShort = Boolean(item.isShort || isUnder60s || hasShortsTag || (item.contentDetails?.duration === "PT0S" && !isLive));

  let durationStr = "";
  if (isLive) {
    durationStr = "";
  } else if (durationSec > 0 && durationSec < 60) {
    durationStr = `0:${durationSec.toString().padStart(2, "0")}`;
  } else if (item.contentDetails?.duration) {
    durationStr = formatDuration(item.contentDetails?.duration) || (isShort ? "0:45" : "12:45");
  } else {
    durationStr = item.duration || (isShort ? "0:45" : "12:45");
  }

  const viewsStr = isLive
    ? `${formatViews(item.liveStreamingDetails?.concurrentViewers || item.statistics?.viewCount)} watching`
    : (item.views || formatViews(item.statistics?.viewCount));

  const watchedRec = records.find((r) => r.id === id);
  const watchPct = watchedRec
    ? Math.min(100, Math.round((watchedRec.watchedSeconds / (durationSec || 300)) * 100))
    : 0;

  const chId = item.snippet?.channelId || item.channelId || "";

  return {
    id,
    title: item.snippet?.title || item.title || "Video",
    channelTitle: item.snippet?.channelTitle || item.channelTitle || "Creator",
    channelId: chId,
    channelAvatar: item.channelAvatar || "",
    thumbnail:
      item.snippet?.thumbnails?.maxres?.url ||
      item.snippet?.thumbnails?.high?.url ||
      item.snippet?.thumbnails?.medium?.url ||
      item.thumbnail ||
      `https://img.youtube.com/vi/${id}/hqdefault.jpg`,
    duration: durationStr,
    durationSeconds: durationSec,
    isShort,
    views: viewsStr,
    timeAgo: formatTimeAgo(item.snippet?.publishedAt),
    badge: isLive ? "LIVE" : isShort ? "Shorts" : undefined,
    watchPercent: watchPct,
    isLive,
    description: item.snippet?.description || item.description || ""
  };
}

const DYNAMIC_CATEGORIES = [
  { label: "All", id: "" },
  { label: "Live Now", id: "live" },
  { label: "Podcasts", id: "podcasts" },
  { label: "Nature & 4K", id: "nature" },
  { label: "Tech & Science", id: "28" },
  { label: "Gaming", id: "20" },
  { label: "Music", id: "10" },
  { label: "Entertainment", id: "24" },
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
  const [searchNextPageToken, setSearchNextPageToken] = useState<string>("");
  const [isSearchingMore, setIsSearchingMore] = useState<boolean>(false);

  // Dynamic Infinite Feed State - Initialized with real catalog so it's NEVER blank!
  const [homeFeed, setHomeFeed] = useState<YtVideo[]>(DEFAULT_CATALOG_VIDEOS);
  const [feedPageToken, setFeedPageToken] = useState<string>("");
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [heroVideo, setHeroVideo] = useState<YtVideo | null>(DEFAULT_CATALOG_VIDEOS[0]);

  // Banner State: Initialized with catalog
  const [bannerVideos, setBannerVideos] = useState<YtVideo[]>(DEFAULT_CATALOG_VIDEOS);
  const [bannerIndex, setBannerIndex] = useState<number>(0);

  // Live Streams: Initialized with verified live streams
  const [liveVideos, setLiveVideos] = useState<YtVideo[]>(DEFAULT_LIVE_VIDEOS);
  const [liveNewsVideos, setLiveNewsVideos] = useState<YtVideo[]>(DEFAULT_LIVE_VIDEOS);
  const [liveComedyVideos, setLiveComedyVideos] = useState<YtVideo[]>([]);
  const [liveMoviesVideos, setLiveMoviesVideos] = useState<YtVideo[]>([]);

  // Shorts: Initialized with verified shorts
  const [shortsFeed, setShortsFeed] = useState<YtVideo[]>(DEFAULT_SHORTS_VIDEOS);
  const [shortsNextPageToken, setShortsNextPageToken] = useState<string>("");
  const [activeShortIndex, setActiveShortIndex] = useState(0);
  const [isLoadingMoreShorts, setIsLoadingMoreShorts] = useState(false);

  // Dedicated Full-screen Shorts Cache: Initialized with verified shorts
  const [shortsCache, setShortsCache] = useState<YtVideo[]>(DEFAULT_SHORTS_VIDEOS);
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

  // Player controls state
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

  // Controls Visibility: Auto-fading after 4s idle on video player
  const [showControls, setShowControls] = useState<boolean>(true);
  const controlsTimerRef = useRef<NodeJS.Timeout | null>(null);

  const handlePlayerActivity = useCallback(() => {
    setShowControls(true);
    if (controlsTimerRef.current) {
      clearTimeout(controlsTimerRef.current);
    }
    controlsTimerRef.current = setTimeout(() => {
      setShowControls(false);
    }, 4000);
  }, []);

  useEffect(() => {
    if (playingVideo) {
      handlePlayerActivity();
      window.addEventListener("mousemove", handlePlayerActivity);
      window.addEventListener("keydown", handlePlayerActivity);
      return () => {
        window.removeEventListener("mousemove", handlePlayerActivity);
        window.removeEventListener("keydown", handlePlayerActivity);
        if (controlsTimerRef.current) clearTimeout(controlsTimerRef.current);
      };
    } else {
      if (controlsTimerRef.current) clearTimeout(controlsTimerRef.current);
      setShowControls(true);
    }
  }, [playingVideo, handlePlayerActivity]);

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
  const loadMoreSearchTriggerRef = useRef<HTMLDivElement | null>(null);
  const seenVideoIdsRef = useRef<Set<string>>(new Set());
  const refreshCounterRef = useRef<number>(0);
  const affinityQueryIndexRef = useRef<number>(0);
  const queryPageTokensRef = useRef<Record<string, string>>({});
  const lastShortsWheelRef = useRef<number>(0);

  // Auto-scroll AI Banner every 5 seconds (respecting fallback banner length)
  useEffect(() => {
    const listLen = bannerVideos.length > 0 ? bannerVideos.length : (homeFeed.length > 0 ? Math.min(15, homeFeed.length) : 0);
    if (listLen <= 1) return;
    const interval = setInterval(() => {
      setBannerIndex((prev) => (prev + 1) % listLen);
    }, 5000);
    return () => clearInterval(interval);
  }, [bannerVideos.length, homeFeed.length]);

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
        const hasShortsTag =
          (item.snippet?.title?.toLowerCase().includes("#shorts") ||
            item.snippet?.description?.toLowerCase().includes("#shorts")) ??
          false;
        const isUnder60s = !isLive && durationSec > 0 && durationSec < 60;
        const isShort = isUnder60s || hasShortsTag || (item.contentDetails?.duration === "PT0S" && !isLive);

        let durationStr = "";
        if (isLive) {
          durationStr = "";
        } else if (durationSec > 0 && durationSec < 60) {
          durationStr = `0:${durationSec.toString().padStart(2, "0")}`;
        } else if (item.contentDetails?.duration) {
          durationStr = formatDuration(item.contentDetails?.duration) || (isShort ? "0:45" : "12:45");
        } else {
          durationStr = isShort ? "0:45" : "12:45";
        }

        const viewsStr = isLive
          ? `${formatViews(item.liveStreamingDetails?.concurrentViewers || item.statistics?.viewCount)} watching`
          : formatViews(item.statistics?.viewCount);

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
      const res = await fetch("/api/yt/home-feed");
      if (res.ok) {
        const data = await res.json();
        if (data && data.items && data.items.length > 0) {
          const mapped = data.items.map((i: any) => mapRawYouTubeItem(i, watchRecords));
          const valid = mapped
            .filter((v) => !v.isShort && (v.durationSeconds === undefined || v.durationSeconds >= 60) && isValidHindiOrEnglish(v))
            .sort((a, b) => getLanguagePriority(b) - getLanguagePriority(a));

          const bannerCandidates = valid.length > 0 ? valid : mapped.filter((v) => !v.isShort);
          const unique15 = Array.from(new Map(bannerCandidates.map((v) => [v.id, v])).values()).slice(0, 15);
          if (unique15.length > 0) {
            unique15.forEach((v) => seenVideoIdsRef.current.add(v.id));
            setBannerVideos(unique15);
            setHeroVideo(unique15[0]);
            return;
          }
        }
      }
      setBannerVideos(DEFAULT_CATALOG_VIDEOS);
      setHeroVideo(DEFAULT_CATALOG_VIDEOS[0]);
    } catch (err) {
      console.warn("Fetch banner error:", err);
      setBannerVideos(DEFAULT_CATALOG_VIDEOS);
      setHeroVideo(DEFAULT_CATALOG_VIDEOS[0]);
    }
  };

  // ---------------------------------------------------------------------------
  // FETCH LIVE STREAMS (Home = News Only; Live Tab = 60% News, 20% Comedy, 20% Movies)
  // ---------------------------------------------------------------------------
  const fetchLiveStreams = async () => {
    try {
      const res = await fetch("/api/yt/live-streams");
      if (res.ok) {
        const data = await res.json();
        if (data && data.items && data.items.length > 0) {
          const liveList = data.items.map((v: any) => ({
            ...v,
            isLive: true
          }));

          const news = liveList.filter((v: any) => v.categoryTag === "News");
          const comedy = liveList.filter((v: any) => v.categoryTag === "Comedy");
          const movies = liveList.filter((v: any) => v.categoryTag === "Movies");

          setLiveNewsVideos(news.length > 0 ? news : liveList);
          setLiveComedyVideos(comedy.length > 0 ? comedy : liveList.slice(0, 4));
          setLiveMoviesVideos(movies.length > 0 ? movies : liveList.slice(2, 6));
          setLiveVideos(news.length > 0 ? news : liveList);
          return;
        }
      }

      // Direct fallback to verified live channel catalog
      setLiveNewsVideos(DEFAULT_LIVE_VIDEOS);
      setLiveComedyVideos(DEFAULT_LIVE_VIDEOS.slice(0, 2));
      setLiveMoviesVideos(DEFAULT_LIVE_VIDEOS.slice(2, 4));
      setLiveVideos(DEFAULT_LIVE_VIDEOS);
    } catch (err) {
      console.warn("Fetch live streams error:", err);
      setLiveNewsVideos(DEFAULT_LIVE_VIDEOS);
      setLiveComedyVideos(DEFAULT_LIVE_VIDEOS.slice(0, 2));
      setLiveMoviesVideos(DEFAULT_LIVE_VIDEOS.slice(2, 4));
      setLiveVideos(DEFAULT_LIVE_VIDEOS);
    }
  };

  // ---------------------------------------------------------------------------
  // FETCH SHORTS FEED (For Interspersed Home Panels & Dedicated Shorts Reel)
  // ---------------------------------------------------------------------------
  const fetchShortsFeed = async () => {
    try {
      const shortsRes = await fetch("/api/yt/shorts");
      if (shortsRes.ok) {
        const sData = await shortsRes.json();
        if (sData && sData.items && sData.items.length > 0) {
          const mapped = sData.items.map((item: any) => ({
            ...mapRawYouTubeItem(item, watchRecords),
            isShort: true,
            badge: "Shorts"
          }));
          const valid = mapped.filter((v) => isValidHindiOrEnglish(v));
          const result = valid.length > 0 ? valid : mapped;
          setShortsFeed(result);
          setShortsCache(result.slice(0, 5));
          return;
        }
      }
      setShortsFeed(DEFAULT_SHORTS_VIDEOS);
      setShortsCache(DEFAULT_SHORTS_VIDEOS.slice(0, 5));
    } catch (err) {
      console.warn("Fetch shorts error:", err);
      setShortsFeed(DEFAULT_SHORTS_VIDEOS);
      setShortsCache(DEFAULT_SHORTS_VIDEOS.slice(0, 5));
    }
  };

  // ---------------------------------------------------------------------------
  // SHORTS CACHE ENGINE: At most 3 past + 2 upcoming = max 5 in memory
  // ---------------------------------------------------------------------------
  const fetchUpcomingShorts = async (countToFetch = 2) => {
    if (isFetchingUpcomingShorts) return;
    setIsFetchingUpcomingShorts(true);
    try {
      const res = await fetch("/api/yt/shorts");
      if (res.ok) {
        const data = await res.json();
        if (data && data.items && data.items.length > 0) {
          const mapped = data.items.map((i: any) => ({
            ...mapRawYouTubeItem(i, watchRecords),
            isShort: true,
            badge: "Shorts"
          }));
          const valid = mapped.filter((v) => isValidHindiOrEnglish(v));
          const list = valid.length > 0 ? valid : mapped;
          setShortsCache((prev) => {
            const existingIds = new Set(prev.map((s) => s.id));
            const newShorts = list.filter((s) => !existingIds.has(s.id)).slice(0, countToFetch);
            newShorts.forEach((s) => seenVideoIdsRef.current.add(s.id));
            return newShorts.length > 0 ? [...prev, ...newShorts] : prev;
          });
          return;
        }
      }
      setShortsCache((prev) => {
        const existingIds = new Set(prev.map((s) => s.id));
        const newShorts = DEFAULT_SHORTS_VIDEOS.filter((s) => !existingIds.has(s.id)).slice(0, countToFetch);
        return newShorts.length > 0 ? [...prev, ...newShorts] : prev;
      });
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

  // Ensure shortsCache is populated when entering Shorts tab (never clear to empty!)
  useEffect(() => {
    if (activeNav === "Shorts") {
      if (shortsCache.length === 0) {
        if (shortsFeed.length > 0) {
          setShortsCache(shortsFeed.slice(0, 5));
        } else {
          setShortsCache(DEFAULT_SHORTS_VIDEOS.slice(0, 5));
        }
      }
    }
  }, [activeNav, shortsFeed]);

  // ---------------------------------------------------------------------------
  // DYNAMIC HOME FEED BUILDER (Strict Language, Zero Duplicates, Hindi > English)
  // ---------------------------------------------------------------------------
  const fetchDynamicHomeFeed = async (isInitial = false) => {
    if (isInitial) setIsRefreshing(true);

    const affinities = deriveWatchAffinities(watchRecords);
    const { primaryChannel, primaryTopic } = affinities;
    setTopWatchedChannel(primaryChannel);
    setWatchtimeTopic(primaryTopic);

    // Fetch AI banner, live streams, and shorts concurrently
    fetchBannerVideos(primaryTopic, primaryChannel);
    fetchLiveStreams();
    fetchShortsFeed();

    try {
      refreshCounterRef.current += 1;
      let items: any[] = [];
      let nextToken = "";

      const res = await fetch("/api/yt/home-feed");
      if (res.ok) {
        const data = await res.json();
        if (data && data.items && data.items.length > 0) {
          items = data.items;
          nextToken = data.nextPageToken || "";
        }
      }

      if (items.length > 0) {
        setFeedPageToken(nextToken);
        const mapped = items.map((i: any) => mapRawYouTubeItem(i, watchRecords));
        const ranked = mapped
          .filter(isValidHindiOrEnglish)
          .sort((a, b) => getLanguagePriority(b) - getLanguagePriority(a));
        const finalFeed = ranked.length > 0 ? ranked : mapped;

        if (finalFeed.length > 0) {
          setHomeFeed(finalFeed);
          setWatchtimeSuggestions(finalFeed.slice(0, 8));
          finalFeed.forEach((v) => seenVideoIdsRef.current.add(v.id));
        }
      } else {
        setHomeFeed(DEFAULT_CATALOG_VIDEOS);
        setWatchtimeSuggestions(DEFAULT_CATALOG_VIDEOS.slice(0, 8));
      }

      if (isInitial) {
        triggerToast(`✨ Loaded personalized recommendations (${primaryTopic ? `#${primaryTopic}` : primaryChannel || "curated"})`);
      }
    } catch (err) {
      console.warn("Dynamic home feed fetch error:", err);
      setHomeFeed(DEFAULT_CATALOG_VIDEOS);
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
      const pageToken = feedPageToken;
      const url = pageToken
        ? `/api/yt/home-feed?pageToken=${encodeURIComponent(pageToken)}`
        : `/api/yt/home-feed`;
      const res = await fetch(url);
      let items: any[] = [];
      let nextToken = "";

      if (res.ok) {
        const data = await res.json();
        if (data && data.items && data.items.length > 0) {
          items = data.items;
          nextToken = data.nextPageToken || "";
        }
      }

      if (items.length > 0) {
        setFeedPageToken(nextToken);
        const mapped = items.map((i: any) => mapRawYouTubeItem(i, watchRecords));
        const ranked = mapped
          .filter(isValidHindiOrEnglish)
          .sort((a, b) => getLanguagePriority(b) - getLanguagePriority(a));
        const finalToAdd = ranked.length > 0 ? ranked : mapped;

        setHomeFeed((prev) => {
          const existing = new Set(prev.map((v) => v.id));
          const filtered = finalToAdd.filter((v) => !existing.has(v.id));
          return [...prev, ...filtered];
        });
        finalToAdd.forEach((v) => seenVideoIdsRef.current.add(v.id));
        triggerToast(`✨ +${finalToAdd.length} videos loaded`);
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
        if (entries[0].isIntersecting && !isLoadingMore && (activeNav === "Home" || activeNav === "Explore")) {
          loadMoreFeed();
        }
      },
      { rootMargin: "600px" }
    );

    if (loadMoreHomeTriggerRef.current) {
      observer.observe(loadMoreHomeTriggerRef.current);
    }

    const handleScroll = () => {
      if (isLoadingMore || (activeNav !== "Home" && activeNav !== "Explore")) return;
      const scrollHeight = document.documentElement.scrollHeight;
      const scrollTop = window.scrollY || document.documentElement.scrollTop;
      const clientHeight = window.innerHeight;
      if (scrollHeight - scrollTop - clientHeight < 800) {
        loadMoreFeed();
      }
    };
    window.addEventListener("scroll", handleScroll, { passive: true });

    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", handleScroll);
    };
  }, [isLoadingMore, feedPageToken, activeNav]);

  // ---------------------------------------------------------------------------
  // REFRESH FEED (Fresh Batch with Deduplication & Banner Update)
  // ---------------------------------------------------------------------------
  const handleRefreshFeed = async () => {
    setIsRefreshing(true);
    refreshCounterRef.current += 1;
    const count = refreshCounterRef.current;

    const affinities = deriveWatchAffinities(watchRecords);
    const { primaryChannel, primaryTopic } = affinities;

    setTopWatchedChannel(primaryChannel);
    setWatchtimeTopic(primaryTopic);

    // Refresh banner and live streams
    fetchBannerVideos(primaryTopic, primaryChannel);
    fetchLiveStreams();
    fetchShortsFeed();

    triggerToast(`✨ Refreshing feed...`);

    try {
      const rotateCategories = ["", "28", "20", "10", "24", "22", "23", "17"];
      const cat = rotateCategories[count % rotateCategories.length];
      const feedUrl = cat ? `/api/yt/home-feed?videoCategoryId=${cat}` : `/api/yt/home-feed`;
      const res = await fetch(feedUrl);
      if (res.ok) {
        const data = await res.json();
        if (data && data.items && data.items.length > 0) {
          setFeedPageToken(data.nextPageToken || "");
          const mapped = data.items.map((i: any) => mapRawYouTubeItem(i, watchRecords));
          const ranked = mapped
            .filter(isValidHindiOrEnglish)
            .sort((a, b) => getLanguagePriority(b) - getLanguagePriority(a));
          const finalFeed = ranked.length > 0 ? ranked : mapped;

          if (finalFeed.length > 0) {
            setWatchtimeSuggestions(finalFeed.slice(0, 8));
            setHomeFeed(finalFeed);
            triggerToast(`✨ Loaded ${finalFeed.length} fresh videos`);
          }
        }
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
    setSearchResults([]);
    setSearchOpen(false);
    if (formatLabel === "Shorts") {
      setActiveNav("Shorts");
      if (shortsCache.length === 0 && shortsFeed.length > 0) {
        setShortsCache(shortsFeed.slice(0, 5));
        setActiveShortIdx(0);
      }
      return;
    }
    if (formatLabel === "Live Now") {
      setActiveNav("Live");
      return;
    }
    setActiveNav("Home");
    if (formatLabel === "All") {
      fetchDynamicHomeFeed();
      return;
    }

    setIsRefreshing(true);
    try {
      if (formatLabel === "Podcasts" || formatId === "podcasts") {
        const pRes = await fetch("/api/yt/podcasts");
        if (pRes.ok) {
          const pData = await pRes.json();
          if (pData && pData.items && pData.items.length > 0) {
            const mapped = pData.items.map((i: any) => mapRawYouTubeItem(i, watchRecords));
            setHomeFeed(mapped);
            triggerToast(`🎙️ Loaded ${mapped.length} podcasts`);
            return;
          }
        }
        const fallbackMapped = DEFAULT_CATALOG_VIDEOS.filter((v) => !v.isShort);
        setHomeFeed(fallbackMapped);
        triggerToast(`🎙️ Loaded podcasts`);
        return;
      }

      if (formatLabel === "Nature & 4K" || formatId === "nature") {
        const nRes = await fetch("/api/yt/nature");
        if (nRes.ok) {
          const nData = await nRes.json();
          if (nData && nData.items && nData.items.length > 0) {
            const mapped = nData.items.map((i: any) => mapRawYouTubeItem(i, watchRecords));
            setHomeFeed(mapped);
            triggerToast(`🌿 Loaded ${mapped.length} Nature & 4K videos`);
            return;
          }
        }
        const fallbackMapped = DEFAULT_CATALOG_VIDEOS.filter((v) => !v.isShort);
        setHomeFeed(fallbackMapped);
        triggerToast(`🌿 Loaded Nature & 4K videos`);
        return;
      }

      // Numeric YouTube category ID (e.g. 28, 20, 10, 24)
      const catUrl = `/api/yt/home-feed?videoCategoryId=${formatId}`;
      const res = await fetch(catUrl);
      if (res.ok) {
        const data = await res.json();
        if (data && data.items && data.items.length > 0) {
          const mapped = data.items.map((i: any) => mapRawYouTubeItem(i, watchRecords));
          const ranked = mapped
            .filter(isValidHindiOrEnglish)
            .sort((a, b) => getLanguagePriority(b) - getLanguagePriority(a));
          const list = ranked.length > 0 ? ranked : mapped;
          setHomeFeed(list);
          triggerToast(`✨ Loaded ${list.length} ${formatLabel} videos`);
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
    const isVideoShort =
      video.isShort ||
      (video.durationSeconds !== undefined && video.durationSeconds > 0 && video.durationSeconds < 60);

    if (isVideoShort) {
      const pool =
        shortsFeed.length > 0
          ? shortsFeed
          : shortsCache.length > 0
          ? shortsCache
          : [];
      const otherShorts = pool.filter((s) => s.id !== video.id).slice(0, 4);
      setShortsCache([{ ...video, isShort: true }, ...otherShorts]);
      setActiveShortIdx(0);
      setActiveNav("Shorts");
      setPlayingVideo(null);
      return;
    }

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
    handlePlayerActivity();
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

      if (playingVideo) {
        handlePlayerActivity();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [playingVideo, isMiniplayer, searchOpen, isPlaying, currentTime, ccEnabled, speedMenuOpen, qualityMenuOpen, showControls, handlePlayerActivity]);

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
  // SEARCH HANDLER: Unlimited search results, live streams first, exact duration
  // ---------------------------------------------------------------------------
  const handleSearchSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!searchQuery.trim()) return;

    setIsSearching(true);
    setSearchNextPageToken("");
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
          if (genData.nextPageToken) {
            setSearchNextPageToken(genData.nextPageToken);
          } else {
            setSearchNextPageToken("");
          }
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

  // Unlimited Search Infinite Scroll loader
  const loadMoreSearchResults = async () => {
    if (isSearchingMore || !searchNextPageToken || !searchQuery.trim()) return;
    setIsSearchingMore(true);
    try {
      const url = `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&maxResults=24&q=${encodeURIComponent(
        searchQuery
      )}&pageToken=${searchNextPageToken}&relevanceLanguage=hi&regionCode=IN&key=${YOUTUBE_API_KEY}`;
      const res = await fetch(url);
      if (!res.ok) return;
      const data = await res.json();
      if (data && data.items) {
        setSearchNextPageToken(data.nextPageToken || "");
        const ids = data.items.map((i: any) => i.id?.videoId).filter(Boolean);
        const freshIds = ids.filter((id: string) => !seenVideoIdsRef.current.has(id));
        const toHydrate = freshIds.length > 0 ? freshIds : ids;
        const hydrated = await hydrateVideoBatch(toHydrate);
        const valid = hydrated.filter(isValidHindiOrEnglish);
        valid.forEach((v) => seenVideoIdsRef.current.add(v.id));

        setSearchResults((prev) => {
          const existingMap = new Map(prev.map((v) => [v.id, v]));
          valid.forEach((v) => existingMap.set(v.id, v));
          return Array.from(existingMap.values());
        });
      }
    } catch (err) {
      console.warn("Load more search error:", err);
    } finally {
      setIsSearchingMore(false);
    }
  };

  // IntersectionObserver for Unlimited Search Results
  useEffect(() => {
    if (!loadMoreSearchTriggerRef.current || !searchNextPageToken || isSearchingMore || activeNav !== "Search") return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          loadMoreSearchResults();
        }
      },
      { threshold: 0.1, rootMargin: "600px" }
    );
    observer.observe(loadMoreSearchTriggerRef.current);
    return () => observer.disconnect();
  }, [searchNextPageToken, isSearchingMore, activeNav, searchQuery]);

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
                setSearchResults([]);
                setSearchOpen(false);
                if (label === "Shorts") {
                  if (shortsCache.length === 0 && shortsFeed.length > 0) {
                    setShortsCache(shortsFeed.slice(0, 5));
                    setActiveShortIdx(0);
                  }
                }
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

      {/* Dynamic Sleek AI Hero Carousel Banner (15 Videos, 5s Auto-scroll, Nav Buttons, with instant Home Feed fallback) */}
      {activeNav === "Home" && (bannerVideos.length > 0 || homeFeed.length > 0) && (() => {
        const bannerList =
          bannerVideos.length > 0
            ? bannerVideos
            : homeFeed
                .filter((v) => !v.isShort && (v.durationSeconds === undefined || v.durationSeconds >= 60))
                .slice(0, 15);
        if (bannerList.length === 0) return null;
        const currentBannerVideo = bannerList[bannerIndex % bannerList.length] || bannerList[0];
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
              onClick={() => setBannerIndex((prev) => (prev > 0 ? prev - 1 : bannerList.length - 1))}
              aria-label="Previous slide"
            >
              <ChevronLeft size={22} />
            </button>
            <button
              type="button"
              className="yt-tv-hero-nav-btn yt-tv-hero-nav-right"
              onClick={() => setBannerIndex((prev) => (prev + 1) % bannerList.length)}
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
                  onClick={() => playVideo(currentBannerVideo, bannerList)}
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
              {bannerList.slice(0, 15).map((v, idx) => (
                <button
                  key={v.id + "-dot-" + idx}
                  type="button"
                  className={`yt-tv-hero-dot ${(bannerIndex % bannerList.length) === idx ? "is-active" : ""}`}
                  onClick={() => setBannerIndex(idx)}
                  aria-label={`Slide ${idx + 1}`}
                />
              ))}
              <span className="yt-tv-hero-counter">{(bannerIndex % bannerList.length) + 1} / {bannerList.length}</span>
            </div>
          </section>
        );
      })()}

      {/* Dynamic Content Rails */}
      <div className="yt-tv-content">
        {/* Search Results: Unlimited pagination, live streams first, bold red duration badges */}
        {activeNav === "Search" && searchResults.length > 0 && (
          <section className="yt-tv-section">
            <div className="yt-tv-section-head">
              <h2>
                Search Results for "{searchQuery}" ({searchResults.length} videos)
              </h2>
              <button
                type="button"
                onClick={() => {
                  setSearchResults([]);
                  setActiveNav("Home");
                }}
              >
                Clear <span>✕</span>
              </button>
            </div>
            <div className="yt-tv-card-row">
              {searchResults.map((video, idx) => {
                const isShortDuration = video.isShort || (video.durationSeconds !== undefined && video.durationSeconds > 0 && video.durationSeconds < 60);
                return (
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
                          className={`yt-tv-duration-badge ${isShortDuration ? "is-short-duration-red" : ""}`}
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
                );
              })}
            </div>

            {/* Unlimited Search Loading Sentinel & Button */}
            <div ref={loadMoreSearchTriggerRef} style={{ padding: "28px 0", textAlign: "center" }}>
              {isSearchingMore && (
                <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "10px", color: "rgba(255,255,255,0.7)" }}>
                  <Loader2 className="animate-spin" size={24} color="#ff1f2d" />
                  <span>Loading more search results...</span>
                </div>
              )}
              {!isSearchingMore && searchNextPageToken && (
                <button
                  type="button"
                  className="yt-tv-senior-toggle-btn is-active"
                  style={{ minHeight: "44px", padding: "0 28px", fontSize: "14px", margin: "10px auto" }}
                  onClick={loadMoreSearchResults}
                >
                  Load More Results <span>↓</span>
                </button>
              )}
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
        {activeNav === "Shorts" && (() => {
          const currentShortList =
            shortsCache.length > 0
              ? shortsCache
              : shortsFeed.length > 0
              ? shortsFeed
              : DEFAULT_SHORTS_VIDEOS;
          const currentShort = currentShortList[activeShortIdx] || currentShortList[0];

          return (
            <div className="yt-tv-shorts-fullscreen-page" onWheel={handleShortsWheel}>
              <div className="yt-tv-shorts-scroll-hint">
                <ChevronUp size={12} /> Scroll or use arrow keys for next short <ChevronDown size={12} />
              </div>

              {currentShort ? (
                <div className="yt-tv-shorts-container">
                  <div className="yt-tv-shorts-viewport">
                    <iframe
                      key={currentShort.id}
                      src={`https://www.youtube-nocookie.com/embed/${currentShort.id}?autoplay=1&enablejsapi=1&loop=1&playlist=${currentShort.id}&rel=0`}
                      title={currentShort.title}
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                    />
                    <div className="yt-tv-shorts-meta-overlay">
                      <div className="yt-tv-shorts-meta-channel">
                        {channelAvatars[currentShort.channelId || ""] ? (
                          <img
                            className="yt-tv-shorts-channel-avatar"
                            src={channelAvatars[currentShort.channelId || ""]}
                            alt=""
                          />
                        ) : null}
                        <span className="yt-tv-shorts-channel-name">
                          {currentShort.channelTitle}
                        </span>
                      </div>
                      <p className="yt-tv-shorts-title-text">
                        {currentShort.title}
                      </p>
                    </div>
                  </div>

                  {/* Vertical Right-Aligned Action Rail (Like, Up, Down, Exit) */}
                  <div className="yt-tv-shorts-controls-rail">
                    <button
                      type="button"
                      className={`yt-tv-shorts-action-btn ${likedVideos.some((v) => v.id === currentShort?.id) ? "is-liked" : ""}`}
                      onClick={() => toggleLike(currentShort)}
                      title="Like Short"
                    >
                      <Heart
                        size={22}
                        color="#ff1f2d"
                        fill={likedVideos.some((v) => v.id === currentShort?.id) ? "#ff1f2d" : "none"}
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

              {/* Browse Shorts Grid Below Reel */}
              <div style={{ width: "100%", maxWidth: "1200px", margin: "40px auto 0", padding: "0 20px" }}>
                <div className="yt-tv-section-head">
                  <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                    <YouTubeShortsIcon size={20} />
                    <h2 style={{ fontSize: "18px", fontWeight: 700 }}>More Trending Shorts ({currentShortList.length})</h2>
                  </div>
                </div>
                <div className="yt-tv-shorts-panel-grid" style={{ marginTop: "16px" }}>
                  {currentShortList.map((short, sIdx) => (
                    <button
                      key={short.id + "-shorts-browse-" + sIdx}
                      type="button"
                      className={`yt-tv-portrait-short-card ${sIdx === activeShortIdx ? "is-selected" : ""}`}
                      onClick={() => {
                        setActiveShortIdx(sIdx);
                        window.scrollTo({ top: 0, behavior: "smooth" });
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
            </div>
          );
        })()}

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
                          <span
                            className={`yt-tv-duration-badge ${(record.durationSeconds && record.durationSeconds < 60) || parseDurationSeconds(record.duration) < 60 ? "is-short-duration-red" : ""}`}
                          >
                            {record.duration || "14:20"}
                          </span>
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

            {/* Home Cards Grid with Interspersed 5-Shorts Shelf */}
            {(() => {
              const allVideos = homeFeed.length > 0 ? homeFeed : DEFAULT_CATALOG_VIDEOS;
              const longVideos = allVideos.filter((v) => !v.isShort && (v.durationSeconds === undefined || v.durationSeconds >= 60));
              const displayLongVideos = longVideos.length > 0 ? longVideos : allVideos;
              const availableShorts = shortsFeed.length > 0 ? shortsFeed : DEFAULT_SHORTS_VIDEOS;

              const first6 = displayLongVideos.slice(0, 6);
              const remaining = displayLongVideos.slice(6);

              return (
                <div style={{ display: "flex", flexDirection: "column", gap: "28px" }}>
                  {/* First 6 Long Videos Grid */}
                  <div className="yt-tv-card-row">
                    {first6.map((video, vIdx) => {
                      const isShortDuration = video.isShort || (video.durationSeconds !== undefined && video.durationSeconds < 60);
                      return (
                        <button
                          key={video.id + "-first-chunk-" + vIdx}
                          type="button"
                          className="yt-tv-card"
                          onClick={() => playVideo(video, displayLongVideos)}
                        >
                          <div
                            className="yt-tv-thumb"
                            style={{ backgroundImage: `url("${video.thumbnail}")` }}
                          >
                            <span className="yt-tv-thumb-play">
                              <Play size={16} fill="currentColor" />
                            </span>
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

                  {/* Interspersed 5-Shorts Portrait Shelf (Shown in All / Explore formats) */}
                  {(activeFormat === "All" || activeNav === "Explore") && availableShorts.length > 0 && (
                    <div className="yt-tv-shorts-panel">
                      <div className="yt-tv-shorts-panel-head">
                        <h2>
                          <YouTubeShortsIcon size={22} />
                          <span>Shorts</span>
                        </h2>
                        <button
                          type="button"
                          onClick={() => {
                            if (availableShorts.length > 0) {
                              setShortsCache(availableShorts.slice(0, 5));
                              setActiveShortIdx(0);
                            }
                            setActiveNav("Shorts");
                          }}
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
                        {availableShorts.slice(0, 5).map((short, sIdx) => (
                          <button
                            key={short.id + "-portrait-shelf-" + sIdx}
                            type="button"
                            className="yt-tv-portrait-short-card"
                            onClick={() => {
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

                  {/* Remaining Videos Grid */}
                  {remaining.length > 0 && (
                    <div className="yt-tv-card-row">
                      {remaining.map((video, vIdx) => {
                        const isShortDuration = video.isShort || (video.durationSeconds !== undefined && video.durationSeconds < 60);
                        return (
                          <button
                            key={video.id + "-rem-chunk-" + vIdx}
                            type="button"
                            className="yt-tv-card"
                            onClick={() => playVideo(video, displayLongVideos)}
                          >
                            <div
                              className="yt-tv-thumb"
                              style={{ backgroundImage: `url("${video.thumbnail}")` }}
                            >
                              <span className="yt-tv-thumb-play">
                                <Play size={16} fill="currentColor" />
                              </span>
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
                  )}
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
        <span>Space: Play/Pause · M: Miniplayer · Esc: Back/Close · ←/→: ±10s · N/P: Next/Prev</span>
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
            /* Full-Bleed In-App TV Video Player Modal: Native YouTube Player Controls Only */
            <div
              onMouseMove={handlePlayerActivity}
              onMouseEnter={handlePlayerActivity}
              style={{
                position: "fixed",
                inset: 0,
                zIndex: 9999,
                backgroundColor: "#000",
                display: "flex",
                flexDirection: "column",
                cursor: showControls ? "default" : "none"
              }}
            >
              {/* Invisible Top Hover Zone: reveals HUD even if mouse is near top edge over iframe */}
              <div
                style={{
                  position: "absolute",
                  top: 0,
                  left: 0,
                  right: 0,
                  height: "72px",
                  zIndex: 19,
                  pointerEvents: "auto"
                }}
                onMouseEnter={handlePlayerActivity}
                onMouseMove={handlePlayerActivity}
              />

              {/* Top Player HUD: Automatically reveals on hover/move and auto-fades out after 4 seconds */}
              <div
                onMouseEnter={() => {
                  setShowControls(true);
                  if (controlsTimerRef.current) clearTimeout(controlsTimerRef.current);
                }}
                onMouseLeave={handlePlayerActivity}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  padding: seniorMode ? "22px 32px" : "16px 28px",
                  background: "linear-gradient(180deg, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0.45) 75%, transparent 100%)",
                  position: "absolute",
                  top: 0,
                  left: 0,
                  right: 0,
                  zIndex: 20,
                  opacity: showControls ? 1 : 0,
                  pointerEvents: showControls ? "auto" : "none",
                  transition: "opacity 320ms cubic-bezier(0.16, 1, 0.3, 1)"
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
                  <button
                    type="button"
                    className="yt-tv-ctrl-btn"
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "8px",
                      background: "rgba(255,255,255,0.15)",
                      padding: seniorMode ? "10px 18px" : "8px 14px",
                      fontSize: seniorMode ? "15px" : "13px"
                    }}
                    onClick={() => {
                      if (currentSessionWatchSec > 0) syncWatchRecord(playingVideo, currentSessionWatchSec);
                      setPlayingVideo(null);
                    }}
                    title="Back to TV Feed (Esc)"
                  >
                    <ArrowLeft size={seniorMode ? 18 : 15} />
                    <span>Back</span>
                  </button>

                  <div>
                    <h2 style={{ fontSize: seniorMode ? "20px" : "17px", fontWeight: 700, color: "#fff", margin: 0, maxWidth: "55vw", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {playingVideo.isLive && (
                        <span className="yt-tv-live-badge" style={{ position: "static", marginRight: 8, verticalAlign: "middle" }}>
                          <span className="yt-tv-live-dot" /> LIVE
                        </span>
                      )}
                      {playingVideo.title}
                    </h2>
                    <span style={{ fontSize: seniorMode ? "13px" : "11px", color: "rgba(255,255,255,0.7)" }}>
                      {playingVideo.channelTitle} · Video {playingIndex + 1} of {currentPlaylist.length || 1}
                    </span>
                  </div>
                </div>

                <div className="yt-tv-player-cluster" style={{ gap: "10px" }}>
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
                      color: likedVideos.some((v) => v.id === playingVideo.id) ? "#ff3b47" : "#fff",
                      padding: seniorMode ? "10px 18px" : "8px 14px",
                      fontSize: seniorMode ? "15px" : "13px"
                    }}
                  >
                    <Heart
                      size={seniorMode ? 17 : 14}
                      color="#ff3b47"
                      fill={likedVideos.some((v) => v.id === playingVideo.id) ? "#ff3b47" : "none"}
                    />
                    <span>{likedVideos.some((v) => v.id === playingVideo.id) ? "Liked" : "Like"}</span>
                  </button>

                  {/* Autoplay Toggle */}
                  <button
                    type="button"
                    className="yt-tv-ctrl-btn"
                    onClick={() => setAutoplay((a) => !a)}
                    style={{
                      background: autoplay ? "rgba(30, 200, 80, 0.2)" : "rgba(255,255,255,0.15)",
                      borderColor: autoplay ? "rgba(30, 200, 80, 0.4)" : "rgba(255,255,255,0.2)",
                      color: autoplay ? "#8affaa" : "#fff",
                      padding: seniorMode ? "10px 18px" : "8px 14px",
                      fontSize: seniorMode ? "15px" : "13px"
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
                    style={{
                      padding: seniorMode ? "10px 18px" : "8px 14px",
                      fontSize: seniorMode ? "15px" : "13px"
                    }}
                  >
                    <Minimize2 size={seniorMode ? 17 : 15} /> <span>Miniplayer</span>
                  </button>

                  {/* Close Button */}
                  <button
                    type="button"
                    className="yt-tv-ctrl-btn"
                    onClick={() => {
                      if (currentSessionWatchSec > 0) syncWatchRecord(playingVideo, currentSessionWatchSec);
                      setPlayingVideo(null);
                    }}
                    title="Close (Esc)"
                    style={{
                      padding: seniorMode ? "10px 18px" : "8px 14px",
                      fontSize: seniorMode ? "15px" : "13px"
                    }}
                  >
                    <X size={seniorMode ? 18 : 15} /> <span>Close</span>
                  </button>
                </div>
              </div>

              {/* YouTube Native Player Embed: Original YT Controls enabled (scrubber, play/pause, volume, speed, quality, fullscreen) */}
              <iframe
                ref={iframeRef}
                src={`https://www.youtube-nocookie.com/embed/${playingVideo.id}?autoplay=1&controls=1&enablejsapi=1&rel=0&fs=1`}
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
