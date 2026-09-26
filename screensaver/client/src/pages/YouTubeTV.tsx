import {
  AlertTriangle,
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
import { navigate } from "../lib/navigate";
import { YOUTUBE_API_KEY, isYtApiPaused, ytApiFetch } from "../lib/ytApi";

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

// YouTube IFrame API error codes → actionable copy. Unknown codes still get a
// message so the player never sits on a silent, unexplained failure.
function describeEmbedError(raw?: unknown): string {
  const code =
    typeof raw === "number"
      ? raw
      : typeof raw === "string" && /^\d+$/.test(raw)
      ? Number(raw)
      : typeof raw === "object" && raw !== null && typeof (raw as { code?: unknown }).code === "number"
      ? (raw as { code: number }).code
      : -1;
  const reason = typeof raw === "string" ? raw.toLowerCase() : "";

  if (code === 101 || code === 150 || reason.includes("embedding")) {
    return "The creator has blocked playback outside YouTube for this video. Retry, pick another video, or open it in the YouTube app.";
  }
  if (code === 100) {
    return "This video is unavailable — it was removed, made private, or has ended. Pick another video or open it in the YouTube app.";
  }
  if (code === 2) {
    return "This video has an invalid or unsupported playback request. Retry, pick another video, or open it in the YouTube app.";
  }
  if (code === 5) {
    return "The YouTube player hit a playback error. Retry, or open this video in the YouTube app.";
  }
  return `This video could not be played here (error ${code >= 0 ? code : "unknown"}). Retry, pick another video, or open it in the YouTube app.`;
}

// Grace period before a silent embed (blocked / private / removed) is treated
// as failed. Long enough for slow networks, short enough to feel responsive.
const PLAYER_WATCHDOG_MS = 12000;
// A Back step is verified this long after history.back(): TV shells and deep
// links can swallow it, and a swallowed Back must not look like a dead button.
const BACK_VERIFY_MS = 1500;
// A Short that has not produced an iframe load in this long is reported as a
// failed embed instead of leaving a black frame with no way out.
const SHORTS_LOAD_TIMEOUT_MS = 15000;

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

// ---------------------------------------------------------------------------
// BACK STACK (which app page the user really came from)
//
// App.tsx imports this page, so the mirror below lives for the whole session
// and records every route the router pushes. History entries themselves carry
// no path (navigate() pushes a null state), so history.length cannot tell a
// same-document app step from a foreign document that would walk the user out
// of the app on a deep link.
// ---------------------------------------------------------------------------
const YOUTUBE_ROUTE = "/youtube";
const TV_HOME_ROUTE = "/next";
// Splashes are never a Back target: leaving YouTube for an intro screen
// re-enters the splash flow instead of the page the user was on.
const NON_BACKABLE_ROUTES = new Set(["/", "/index.html", "/youtube-splash"]);
const BACKABLE_ROUTES = new Set([
  "/next",
  "/tv-signin",
  "/livetv",
  "/cinema",
  "/storage",
  "/screensaver"
]);

const visitedAppRoutes: string[] = [];
// The router canonicalizes routes (trailing slashes, /index.html, /screensaver/*)
// with replaceState and fires no second popstate, so the mirror normalizes the
// same way. Without this "/next/" misses BACKABLE_ROUTES and a perfectly good
// Back degrades into a jump to the fallback.
const normalizeAppPath = (rawPath: string): string => {
  const path = (rawPath || "/").trim();
  if (path === "" || path === "/index.html") return "/";
  const normalized = path.replace(/\/+$/, "") || "/";
  if (normalized === "/screensaver" || normalized.startsWith("/screensaver/")) return "/screensaver";
  return normalized;
};
// Long sessions walk long stacks; only the nearest entries can ever be a Back
// target, so the tail is enough.
const BACK_STACK_LIMIT = 60;
const rememberAppRoute = (rawPath: string) => {
  const path = normalizeAppPath(rawPath);
  if (visitedAppRoutes[visitedAppRoutes.length - 1] !== path) {
    visitedAppRoutes.push(path);
    if (visitedAppRoutes.length > BACK_STACK_LIMIT) visitedAppRoutes.shift();
  }
};
if (typeof window !== "undefined") {
  rememberAppRoute(window.location.pathname);
  // navigate() announces every in-app move with a popstate; a real history
  // step (browser/shell Back) arrives the same way.
  window.addEventListener("popstate", () => rememberAppRoute(window.location.pathname));
}

// The nearest real page behind this one, or "" when there is nothing usable to
// return to: YouTube was deep-linked into, or a splash sits right behind us.
function findPreviousAppRoute(): string {
  for (let i = visitedAppRoutes.length - 1; i >= 0; i -= 1) {
    const route = normalizeAppPath(visitedAppRoutes[i]);
    if (route === YOUTUBE_ROUTE) continue; // this page is not a destination
    if (NON_BACKABLE_ROUTES.has(route)) return "";
    return BACKABLE_ROUTES.has(route) ? route : "";
  }
  return "";
}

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
  const [feedError, setFeedError] = useState<string>("");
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
  // Per-category pagination: null = no more pages (truly exhausted, not a loop)
  const livePageTokensRef = useRef<{ news: string | null; comedy: string | null; movies: string | null }>({
    news: "",
    comedy: "",
    movies: ""
  });
  const [isLoadingMoreLive, setIsLoadingMoreLive] = useState(false);
  const [liveExhausted, setLiveExhausted] = useState(false);
  const loadMoreLiveTriggerRef = useRef<HTMLDivElement | null>(null);

  // Shorts
  const [shortsFeed, setShortsFeed] = useState<YtVideo[]>([]);
  const [shortsNextPageToken, setShortsNextPageToken] = useState<string>("");
  const [activeShortIndex, setActiveShortIndex] = useState(0);
  const [isLoadingMoreShorts, setIsLoadingMoreShorts] = useState(false);

  // Dedicated Full-screen Shorts Cache (3 past + 2 upcoming = max 5 in memory)
  const [shortsCache, setShortsCache] = useState<YtVideo[]>([]);
  const [activeShortIdx, setActiveShortIdx] = useState<number>(0);
  // Live mirror so keyboard/wheel handlers never act on a stale index
  const activeShortIdxRef = useRef<number>(0);
  useEffect(() => {
    activeShortIdxRef.current = activeShortIdx;
  }, [activeShortIdx]);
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

  // Favourites / watchlist. Same localStorage key Live TV uses; ids are
  // namespaced "fav:yt:<videoId>" so TV channel ids never collide.
  const [favourites, setFavourites] = useState<string[]>(() => {
    try {
      const parsed = JSON.parse(localStorage.getItem("auracast_favourites") || "[]");
      return Array.isArray(parsed) ? parsed.filter((v: unknown): v is string => typeof v === "string") : [];
    } catch {
      return [];
    }
  });
  const [watchlistOnly, setWatchlistOnly] = useState<boolean>(false);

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
  // Autoplay frozen at the moment a video is opened. The embed src is built
  // from it, so tracking the live toggle would rewrite the iframe src on every
  // toggle and reload (re-seek) the video the user is watching.
  const [autoplayOnLoad, setAutoplayOnLoad] = useState<boolean>(true);
  // The embed is always created muted (browsers only allow muted autoplay);
  // these are the user's real audio choices, applied to the live player.
  const [playerMuted, setPlayerMuted] = useState<boolean>(true);
  const [playerVolume, setPlayerVolume] = useState<number>(1);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Player controls state (CC, Speed, Quality)
  const [ccEnabled, setCcEnabled] = useState<boolean>(false);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1);
  const [speedMenuOpen, setSpeedMenuOpen] = useState<boolean>(false);
  const [playbackQuality, setPlaybackQuality] = useState<string>("auto");
  const [qualityMenuOpen, setQualityMenuOpen] = useState<boolean>(false);

  // Controls Visibility: Visible by default! (No auto-disappearing bug)
  const [showControls, setShowControls] = useState<boolean>(true);

  // Embed resilience: an embed-blocked / removed video still fires onLoad and
  // reports nothing, so playback is verified by a bounded watchdog plus the
  // player's own error messages. playerAttempt remounts the iframe on Retry.
  const [playerError, setPlayerError] = useState<string>("");
  const [playerErrorKind, setPlayerErrorKind] = useState<"load" | "player" | "watchdog" | "">("");
  const [playerAttempt, setPlayerAttempt] = useState<number>(0);
  // True once the player has reported real progress: a later PAUSED state is
  // then the user's choice, not a dead embed, so the watchdog stays disarmed.
  const playerProgressRef = useRef<boolean>(false);

  // Shorts embed resilience: a Short that never loads must not leave a black
  // frame, so the load itself is bounded and the failure is recoverable.
  const [shortsError, setShortsError] = useState<string>("");
  const [shortsAttempt, setShortsAttempt] = useState<number>(0);
  const shortsIframeLoadedRef = useRef<boolean>(false);
  const shortsLoadTimerRef = useRef<number | null>(null);
  const clearShortsLoadTimer = () => {
    if (shortsLoadTimerRef.current !== null) {
      window.clearTimeout(shortsLoadTimerRef.current);
      shortsLoadTimerRef.current = null;
    }
  };
  const handleShortsLoaded = () => {
    shortsIframeLoadedRef.current = true;
    clearShortsLoadTimer();
    if (shortsError) setShortsError("");
  };
  const handleShortsRetry = () => {
    setShortsError("");
    shortsIframeLoadedRef.current = false;
    setShortsAttempt((n) => n + 1);
  };

  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const autoplayRef = useRef(autoplay);
  autoplayRef.current = autoplay;

  const playerWatchdogRef = useRef<number | null>(null);
  const retryButtonRef = useRef<HTMLButtonElement | null>(null);
  const clearPlayerWatchdog = () => {
    if (playerWatchdogRef.current !== null) {
      window.clearTimeout(playerWatchdogRef.current);
      playerWatchdogRef.current = null;
    }
  };
  // A real playback signal (progress tick, play/pause change) proves the embed
  // is alive, so the watchdog is disarmed and any error overlay is dismissed.
  const markPlayerAlive = () => {
    clearPlayerWatchdog();
    playerProgressRef.current = true;
    setPlayerError("");
    setPlayerErrorKind("");
  };
  const failPlayer = (kind: "load" | "player" | "watchdog", message: string) => {
    clearPlayerWatchdog();
    // A failed embed is never worth showing in the 20%-wide miniplayer: the
    // recovery actions only exist in the full modal.
    setIsMiniplayer(false);
    setPlayerErrorKind(kind);
    setPlayerError(message);
  };
  const handleIframeLoaded = () => {
    // The document loading is not proof of playback — blocked embeds load
    // fine — so only a load-path failure is cleared here.
    if (playerErrorKind === "load") markPlayerAlive();
    // Every load restarts muted (required for autoplay to be allowed at all);
    // the user's audio choice is re-applied on top so a video switch never
    // silently loses the unmute or drops the volume.
    applyAudioState(playerMuted, playerVolume);
    // Autoplay can still be refused (browser policy, low-power mode). Re-assert
    // play so a healthy video starts instead of sitting on a still frame — but
    // only when autoplay is on, otherwise the toggle would be a lie.
    if (isPlaying && autoplayOnLoad) sendPlayerCommand("playVideo");
  };
  // Every video switch starts from a clean slate: no stale error copy, no
  // leftover failure kind that would let the next load prove playback.
  const resetPlayerError = () => {
    clearPlayerWatchdog();
    playerProgressRef.current = false;
    setPlayerError("");
    setPlayerErrorKind("");
  };
  const handleRetryPlayer = () => {
    resetPlayerError();
    setPlayerAttempt((n) => n + 1);
  };

  // ---------------------------------------------------------------------------
  // BACK HANDSHAKE
  // ""      no Back step in flight
  // "step"  history.back() issued, waiting for the popstate it should produce
  // "fix"   the step missed and TV home is being substituted for it
  // ---------------------------------------------------------------------------
  const backIntentRef = useRef<"" | "step" | "fix">("");
  const backVerifyTimerRef = useRef<number | null>(null);
  const clearBackVerify = () => {
    if (backVerifyTimerRef.current !== null) {
      window.clearTimeout(backVerifyTimerRef.current);
      backVerifyTimerRef.current = null;
    }
  };

  // ---------------------------------------------------------------------------
  // NEXT-TRACK WARMING
  // The next video in the playlist is warmed once per selection: the embed
  // origin is preconnected and its thumbnail is fetched so the switch is
  // instant, and a thin entry (one restored from localStorage) is hydrated
  // ahead of time. Every step is keyed by id/url, so re-renders, re-selection
  // and re-entrant calls can never duplicate a request.
  // ---------------------------------------------------------------------------
  const embedOriginWarmedRef = useRef<boolean>(false);
  const warmedNextIdRef = useRef<string>("");
  const warmingIdsRef = useRef<Set<string>>(new Set());
  const warmedHydrationIdsRef = useRef<Set<string>>(new Set());
  const warmedThumbnailsRef = useRef<Set<string>>(new Set());

  const currentPlaylistRef = useRef(currentPlaylist);
  currentPlaylistRef.current = currentPlaylist;

  const playingIndexRef = useRef(playingIndex);
  playingIndexRef.current = playingIndex;
  // Live mirror of the open player for the message handler: the Shorts embed
  // speaks the same postMessage protocol and must not drive the full player.
  const playingVideoIdRef = useRef<string>("");
  useEffect(() => {
    playingVideoIdRef.current = playingVideo?.id || "";
  }, [playingVideo]);

  const toastTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const pageScrollRef = useRef<HTMLDivElement | null>(null);
  const loadMoreHomeTriggerRef = useRef<HTMLDivElement | null>(null);
  const isLoadingMoreRef = useRef(false);
  const homeFeedRef = useRef<YtVideo[]>([]);
  homeFeedRef.current = homeFeed;
  const loadMoreShortsTriggerRef = useRef<HTMLDivElement | null>(null);
  const seenVideoIdsRef = useRef<Set<string>>(new Set());
  // Resume snapshot: seconds to start playback at, captured at play time.
  // Deliberately NOT derived live from watchRecords — that would change the
  // iframe src on every 5s history sync and reload the player mid-watch.
  const resumeStartRef = useRef<number>(0);
  const resolveResume = (video: YtVideo): number => {
    const rec = watchRecords.find((r) => r.id === video.id);
    if (!rec || rec.isLive || rec.watchedSeconds <= 10) return 0;
    const dur = rec.durationSeconds || 0;
    if (dur > 0 && rec.watchedSeconds >= dur * 0.95) return 0; // finished → restart
    return Math.floor(rec.watchedSeconds);
  };
  const formatClock = (totalSec: number): string => {
    const s = Math.max(0, Math.floor(totalSec));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  };
  const refreshCounterRef = useRef<number>(0);
  const affinityQueryIndexRef = useRef<number>(0);
  const queryPageTokensRef = useRef<Record<string, string>>({});
  const lastShortsWheelRef = useRef<number>(0);
  const shortTouchStartYRef = useRef<number | null>(null);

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
    if (isYtApiPaused()) return;
    if (!channelIds || channelIds.length === 0) return;
    const missing = Array.from(new Set(channelIds)).filter(
      (id) => id && !channelAvatarCacheRef.current[id] && !channelAvatars[id]
    );
    if (missing.length === 0) return;

    try {
      const chunk = missing.slice(0, 50);
      const url = `https://www.googleapis.com/youtube/v3/channels?part=snippet&id=${chunk.join(",")}&key=${YOUTUBE_API_KEY}`;
      const res = await ytApiFetch(url);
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
    if (isYtApiPaused()) return [];
    if (!videoIds || videoIds.length === 0) return [];
    try {
      const idsParam = Array.from(new Set(videoIds)).slice(0, 50).join(",");
      const url = `https://www.googleapis.com/youtube/v3/videos?part=snippet,contentDetails,statistics,liveStreamingDetails&id=${idsParam}&key=${YOUTUBE_API_KEY}`;
      const res = await ytApiFetch(url);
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
  // QUOTA-SAFE FALLBACK: videos.list mostPopular costs 1 unit vs 100 for
  // search.list. Used whenever search is quota-exhausted so feeds never blank.
  // ---------------------------------------------------------------------------
  const homeMpPageTokenRef = useRef<string>("");
  const fetchMostPopularIds = async (maxResults = 25): Promise<string[]> => {
    if (isYtApiPaused()) return [];
    try {
      const tokenParam = homeMpPageTokenRef.current
        ? `&pageToken=${homeMpPageTokenRef.current}`
        : "";
      const url = `https://www.googleapis.com/youtube/v3/videos?part=id&chart=mostPopular&regionCode=IN&maxResults=${maxResults}${tokenParam}&key=${YOUTUBE_API_KEY}`;
      const res = await ytApiFetch(url);
      if (!res.ok) return [];
      const data = await res.json();
      if (data?.nextPageToken) homeMpPageTokenRef.current = data.nextPageToken;
      return (data?.items || [])
        .map((i: any) => (typeof i.id === "string" ? i.id : ""))
        .filter(Boolean);
    } catch (err) {
      console.warn("mostPopular fallback error:", err);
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
    if (isYtApiPaused()) return;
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

      const res = await ytApiFetch(url);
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
  // Single-category live page fetch with pagination support.
  // Returns the API's nextPageToken (null = genuinely no more pages).
  const fetchLiveCategory = async (
    kind: "news" | "comedy" | "movies",
    maxResults: number,
    pageToken: string
  ): Promise<{ videos: YtVideo[]; nextPageToken: string | null }> => {
    if (isYtApiPaused()) return { videos: [], nextPageToken: null };
    const keepToken: { videos: YtVideo[]; nextPageToken: string | null } = {
      videos: [],
      nextPageToken: pageToken || null
    };
    try {
      const query =
        kind === "news"
          ? "hindi news live aajtak abp news ndtv news24 india today live"
          : kind === "comedy"
          ? "hindi standup comedy live streaming comic live"
          : "hindi cinema movies live broadcast streaming";
      const tagLabel = kind === "news" ? "News" : kind === "comedy" ? "Comedy" : "Movies";
      const tokenParam = pageToken ? `&pageToken=${pageToken}` : "";
      const url = `https://www.googleapis.com/youtube/v3/search?part=snippet&eventType=live&type=video&maxResults=${maxResults}&q=${encodeURIComponent(
        query
      )}${tokenParam}&relevanceLanguage=hi&regionCode=IN&key=${YOUTUBE_API_KEY}`;

      const res = await ytApiFetch(url);
      if (!res.ok) return keepToken;
      const data = await res.json();
      const ids = (data?.items || []).map((i: any) => i.id?.videoId).filter(Boolean);
      const hydrated = await hydrateVideoBatch(ids);
      return {
        videos: hydrated
          .filter(isValidHindiOrEnglish)
          .map((v) => ({ ...v, isLive: true, categoryTag: tagLabel })),
        nextPageToken: data?.nextPageToken || null
      };
    } catch (err) {
      console.warn("Fetch live category error:", err);
      return keepToken;
    }
  };

  const fetchLiveStreams = async () => {
    livePageTokensRef.current = { news: "", comedy: "", movies: "" };
    setLiveExhausted(false);
    const [n, c, m] = await Promise.all([
      fetchLiveCategory("news", 15, ""),
      fetchLiveCategory("comedy", 8, ""),
      fetchLiveCategory("movies", 8, "")
    ]);

    livePageTokensRef.current = { news: n.nextPageToken, comedy: c.nextPageToken, movies: m.nextPageToken };

    setLiveNewsVideos(n.videos);
    setLiveComedyVideos(c.videos);
    setLiveMoviesVideos(m.videos);

    // Home live shelf strictly receives news!
    setLiveVideos(n.videos);

    if (!n.nextPageToken && !c.nextPageToken && !m.nextPageToken) {
      setLiveExhausted(true);
    }
  };

  // Infinite live: +20 per scroll (10 news + 5 comedy + 5 movies), stops at real end
  const loadMoreLiveStreams = async () => {
    if (isLoadingMoreLive || liveExhausted || isYtApiPaused()) return;
    setIsLoadingMoreLive(true);
    try {
      const t = livePageTokensRef.current;
      const jobs: Promise<{
        kind: "news" | "comedy" | "movies";
        videos: YtVideo[];
        nextPageToken: string | null;
      }>[] = [];
      if (t.news) {
        jobs.push(fetchLiveCategory("news", 10, t.news).then((r) => ({ kind: "news" as const, ...r })));
      }
      if (t.comedy) {
        jobs.push(fetchLiveCategory("comedy", 5, t.comedy).then((r) => ({ kind: "comedy" as const, ...r })));
      }
      if (t.movies) {
        jobs.push(fetchLiveCategory("movies", 5, t.movies).then((r) => ({ kind: "movies" as const, ...r })));
      }
      if (jobs.length === 0) {
        setLiveExhausted(true);
        return;
      }

      const results = await Promise.all(jobs);
      const existing = new Set([
        ...liveNewsVideos.map((v) => v.id),
        ...liveComedyVideos.map((v) => v.id),
        ...liveMoviesVideos.map((v) => v.id)
      ]);

      let added = 0;
      for (const r of results) {
        const fresh = r.videos.filter((v) => !existing.has(v.id));
        fresh.forEach((v) => {
          existing.add(v.id);
          seenVideoIdsRef.current.add(v.id);
        });
        added += fresh.length;
        livePageTokensRef.current[r.kind] = r.nextPageToken;
        if (r.kind === "news") setLiveNewsVideos((prev) => [...prev, ...fresh]);
        else if (r.kind === "comedy") setLiveComedyVideos((prev) => [...prev, ...fresh]);
        else setLiveMoviesVideos((prev) => [...prev, ...fresh]);
      }

      const done =
        !livePageTokensRef.current.news &&
        !livePageTokensRef.current.comedy &&
        !livePageTokensRef.current.movies;
      if (done) {
        setLiveExhausted(true);
      } else if (added > 0) {
        triggerToast(`🔴 +${added} more live`);
      }
      // added === 0 with tokens remaining (e.g. transient quota blip):
      // sentinel stays armed, a small scroll retriggers the fetch.
    } catch (err) {
      console.warn("Load more live error:", err);
    } finally {
      setIsLoadingMoreLive(false);
    }
  };

  // ---------------------------------------------------------------------------
  // FETCH SHORTS FEED (For Interspersed Home Panels)
  // ---------------------------------------------------------------------------
  const fetchShortsFeed = async () => {
    if (isYtApiPaused()) return;
    try {
      const affinities = deriveWatchAffinities(watchRecords);
      const query = affinities.primaryTopic || affinities.primaryChannel || "trending";
      const shortsUrl = `https://www.googleapis.com/youtube/v3/search?part=snippet&maxResults=20&q=${encodeURIComponent(
        query + " shorts"
      )}&type=video&videoDuration=short&relevanceLanguage=hi&regionCode=IN&key=${YOUTUBE_API_KEY}`;

      const shortsRes = await ytApiFetch(shortsUrl);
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
  const shortsPageTokenRef = useRef<string>("");
  const shortsPageQueryRef = useRef<string>("");
  const fetchUpcomingShorts = async (countToFetch = 2) => {
    if (isFetchingUpcomingShorts || isYtApiPaused()) return;
    setIsFetchingUpcomingShorts(true);
    try {
      const affinities = deriveWatchAffinities(watchRecords);
      const query = affinities.primaryTopic || affinities.primaryChannel || "shorts comedy news facts";
      // Page tokens are per-query: a new interest restarts pagination from page 1
      if (shortsPageQueryRef.current !== query) {
        shortsPageQueryRef.current = query;
        shortsPageTokenRef.current = "";
      }
      const tokenParam = shortsPageTokenRef.current ? `&pageToken=${shortsPageTokenRef.current}` : "";
      const url = `https://www.googleapis.com/youtube/v3/search?part=snippet&maxResults=15&q=${encodeURIComponent(
        query + " shorts"
      )}&type=video&videoDuration=short&relevanceLanguage=hi&regionCode=IN${tokenParam}&key=${YOUTUBE_API_KEY}`;

      const res = await ytApiFetch(url);
      if (!res.ok) return;
      const data = await res.json();
      if (data?.nextPageToken) shortsPageTokenRef.current = data.nextPageToken;
      if (data && data.items) {
        const ids = data.items.map((i: any) => i.id?.videoId).filter(Boolean);
        const freshIds = ids.filter((id: string) => !seenVideoIdsRef.current.has(id));
        if (freshIds.length === 0) {
          // Whole page already seen → do NOT re-hydrate old IDs (no loop).
          // Page token already advanced above; the next call fetches newer results.
          return;
        }
        const toHydrate = freshIds.slice(0, 8);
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
    const curIdx = activeShortIdxRef.current;
    const nextIdx = curIdx + 1;
    setShortsCache((prev) => {
      const upcomingCount = prev.length - (nextIdx + 1);
      if (upcomingCount < 2) {
        fetchUpcomingShorts(2);
      }

      // If more than 3 past shorts, prune the oldest past short to keep cache at max 3 past + 2 upcoming
      if (nextIdx > 2) {
        const pruned = prev.slice(1);
        activeShortIdxRef.current = 2;
        setActiveShortIdx(2);
        return pruned;
      } else if (nextIdx < prev.length) {
        activeShortIdxRef.current = nextIdx;
        setActiveShortIdx(nextIdx);
        return prev;
      }
      return prev;
    });
  };

  const handlePrevShort = () => {
    setActiveShortIdx((prev) => {
      const next = prev > 0 ? prev - 1 : 0;
      activeShortIdxRef.current = next;
      return next;
    });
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

  // Touch swipe scroll for Shorts (phones, trackpads without wheel, TV touch)
  const handleShortsTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    shortTouchStartYRef.current = t ? t.clientY : null;
  };

  const handleShortsTouchEnd = (e: React.TouchEvent) => {
    const startY = shortTouchStartYRef.current;
    shortTouchStartYRef.current = null;
    if (startY === null) return;
    const t = e.changedTouches[0];
    if (!t) return;
    const dy = startY - t.clientY;
    if (dy > 40) handleNextShort();
    else if (dy < -40) handlePrevShort();
  };

  // Shorts watch history: bank real elapsed seconds for the outgoing short
  // (cleanup runs on short change, tab leave, or unmount). Minimum 2s —
  // swipe-pasts don't pollute history.
  useEffect(() => {
    if (activeNav !== "Shorts") return;
    const current = shortsCache[activeShortIdx];
    if (!current?.id) return;
    const startedAt = Date.now();
    return () => {
      const elapsed = Math.floor((Date.now() - startedAt) / 1000);
      if (elapsed >= 2) {
        syncWatchRecord({ ...current, isShort: true }, elapsed);
      }
    };
  }, [activeNav, activeShortIdx, shortsCache]);

  // A Short failure belongs to the Short it happened on: moving on (or out)
  // clears it so the next Short starts clean.
  useEffect(() => {
    setShortsError("");
  }, [activeNav, activeShortIdx, shortsAttempt]);

  // Bounded Short load. A Short that never delivers an iframe load is reported
  // as a failed embed with recovery actions instead of a silent black frame.
  // Deps are the surface, not the cache: appending upcoming Shorts must not
  // re-arm the timer against an iframe that has already loaded.
  useEffect(() => {
    if (activeNav !== "Shorts" || !shortsCache[activeShortIdx]) return;
    shortsIframeLoadedRef.current = false;
    clearShortsLoadTimer();
    shortsLoadTimerRef.current = window.setTimeout(() => {
      shortsLoadTimerRef.current = null;
      if (shortsIframeLoadedRef.current) return;
      setShortsError(
        "This Short could not be loaded. It may be private, removed, or refuse playback outside YouTube. Retry, try the next Short, or open it in the YouTube app."
      );
    }, SHORTS_LOAD_TIMEOUT_MS);
    return clearShortsLoadTimer;
  }, [activeNav, activeShortIdx, shortsAttempt]);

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
    if (isYtApiPaused()) {
      setFeedError("YouTube API is paused for testing — no quota is being used.");
      setIsRefreshing(false);
      return;
    }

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
        ytApiFetch(urlA).then((r) => (r.ok ? r.json() : null)),
        ytApiFetch(urlB).then((r) => (r.ok ? r.json() : null))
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

      let hydrated = await hydrateVideoBatch(chosenIds);
      let usedTrendingFallback = false;

      // Search quota exhausted → fall back to mostPopular (1 unit) so feed never blanks
      if (hydrated.length === 0) {
        homeMpPageTokenRef.current = "";
        const mpIds = await fetchMostPopularIds(25);
        const freshMpIds = mpIds.filter((id) => !seenVideoIdsRef.current.has(id));
        freshMpIds.forEach((id) => seenVideoIdsRef.current.add(id));
        hydrated = await hydrateVideoBatch(freshMpIds.length > 0 ? freshMpIds : mpIds);
        usedTrendingFallback = hydrated.length > 0;
      }

      // Sort so Hindi is prioritized over English (Hindi > English)
      const ranked = hydrated
        .filter(isValidHindiOrEnglish)
        .sort((a, b) => getLanguagePriority(b) - getLanguagePriority(a));

      if (ranked.length > 0) {
        setFeedError("");
        setHomeFeed(ranked);
        setWatchtimeSuggestions(ranked.slice(0, 8));
      } else {
        setFeedError("YouTube search quota is exhausted and trending is unreachable. Check the API key / quota, then hit Refresh Feed.");
      }

      if (isInitial) {
        triggerToast(
          usedTrendingFallback
            ? `🔥 Showing trending in India (search quota exhausted)`
            : `✨ Loaded personalized recommendations (${primaryTopic ? `#${primaryTopic}` : primaryChannel || "curated"})`
        );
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

  // Banner safety net: when the search-driven banner is empty (quota),
  // build the hero carousel from the home feed instead of rendering blank.
  useEffect(() => {
    if (bannerVideos.length === 0 && homeFeed.length > 0) {
      const picks = homeFeed.filter((v) => !v.isShort).slice(0, 15);
      const final = picks.length > 0 ? picks : homeFeed.slice(0, 15);
      setBannerVideos(final);
      setHeroVideo((prev) => prev || final[0] || null);
    }
  }, [homeFeed, bannerVideos.length]);

  // Cross-page handoffs from /next (consumed once on mount):
  //  1. aura_yt_play_request {id}  -> hydrate + play that video
  //  2. aura_yt_search_request {q} -> run that trailer search
  //  3. aura_yt_resume_request {id} -> resume from real history
  const resumeConsumedRef = useRef(false);
  useEffect(() => {
    if (resumeConsumedRef.current) return;
    resumeConsumedRef.current = true;

    let playId = "";
    let searchQ = "";
    try {
      const playRaw = localStorage.getItem("aura_yt_play_request");
      if (playRaw) playId = (JSON.parse(playRaw) as { id?: string }).id || "";
      localStorage.removeItem("aura_yt_play_request");
      const searchRaw = localStorage.getItem("aura_yt_search_request");
      if (searchRaw) searchQ = (JSON.parse(searchRaw) as { q?: string }).q || "";
      localStorage.removeItem("aura_yt_search_request");
    } catch {}

    if (playId) {
      hydrateVideoBatch([playId]).then((vids) => {
        if (vids[0]) playVideo(vids[0]);
        else triggerToast("Video unavailable right now");
      });
      return;
    }
    if (searchQ) {
      setSearchQuery(searchQ);
      handleSearchSubmit(undefined, searchQ);
      return;
    }
    let reqId = "";
    try {
      const raw = localStorage.getItem("aura_yt_resume_request");
      if (raw) reqId = (JSON.parse(raw) as { id?: string }).id || "";
      localStorage.removeItem("aura_yt_resume_request");
    } catch {}
    if (!reqId) return;
    const rec = watchRecords.find((r) => r.id === reqId);
    if (!rec) {
      triggerToast("Saved video is no longer in history");
      return;
    }
    playVideo({
      id: rec.id,
      title: rec.title,
      channelTitle: rec.channelTitle,
      channelId: rec.channelId,
      channelAvatar: rec.channelAvatar,
      thumbnail: rec.thumbnail,
      duration: rec.duration,
      durationSeconds: rec.durationSeconds,
      views: rec.views,
      timeAgo: rec.timeAgo,
      isLive: rec.isLive
    });
  }, []);

  // ---------------------------------------------------------------------------
  // INFINITE SCROLL LOADER (Strict Deduplication & Language Filter)
  // ---------------------------------------------------------------------------
  const loadMoreFeed = async (): Promise<number> => {
    if (isLoadingMoreRef.current || isYtApiPaused()) return 0;
    isLoadingMoreRef.current = true;
    setIsLoadingMore(true);

    let loadedCount = 0;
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

      const sRes = await ytApiFetch(searchUrl);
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
            const next = [...prev, ...filtered];
            loadedCount = filtered.length;
            homeFeedRef.current = next;
            return next;
          });
          triggerToast(`✨ +${ranked.length} videos loaded`);
        }
      } else {
        // Search dead → append next mostPopular page instead of silently stalling
        const mpIds = (await fetchMostPopularIds(20)).filter(
          (id: string) => !seenVideoIdsRef.current.has(id)
        );
        mpIds.forEach((id: string) => seenVideoIdsRef.current.add(id));
        const hydrated = await hydrateVideoBatch(mpIds);
        const ranked = hydrated
          .filter(isValidHindiOrEnglish)
          .sort((a, b) => getLanguagePriority(b) - getLanguagePriority(a));

        setHomeFeed((prev) => {
          const existing = new Set(prev.map((v) => v.id));
          const filtered = ranked.filter((v) => !existing.has(v.id));
          const next = [...prev, ...filtered];
          loadedCount = filtered.length;
          homeFeedRef.current = next;
          return next;
        });
        if (ranked.length > 0) {
          triggerToast(`🔥 +${ranked.length} trending videos`);
        }
      }
    } catch (err) {
      console.warn("Infinite scroll load error:", err);
    } finally {
      isLoadingMoreRef.current = false;
      setIsLoadingMore(false);
    }
    return loadedCount;
  };

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && !isLoadingMoreRef.current && (activeNav === "Home" || activeNav === "Explore")) {
          loadMoreFeed();
        }
      },
      { root: pageScrollRef.current, rootMargin: "350px" }
    );

    if (loadMoreHomeTriggerRef.current) {
      observer.observe(loadMoreHomeTriggerRef.current);
    }
    return () => observer.disconnect();
  }, [isLoadingMore, feedPageToken, activeNav]);

  // Live infinite scroll: sentinel at the end of the Live page auto-loads +20
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (
          entries[0].isIntersecting &&
          !isLoadingMoreLive &&
          !liveExhausted &&
          activeNav === "Live"
        ) {
          loadMoreLiveStreams();
        }
      },
      { rootMargin: "350px" }
    );

    if (loadMoreLiveTriggerRef.current) {
      observer.observe(loadMoreLiveTriggerRef.current);
    }
    return () => observer.disconnect();
  }, [
    isLoadingMoreLive,
    liveExhausted,
    activeNav,
    liveNewsVideos.length,
    liveComedyVideos.length,
    liveMoviesVideos.length
  ]);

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
        ytApiFetch(urlA).then((r) => (r.ok ? r.json() : null)),
        ytApiFetch(urlB).then((r) => (r.ok ? r.json() : null))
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
    if (isYtApiPaused()) {
      setFeedError("YouTube API is paused for testing — no quota is being used.");
      setIsRefreshing(false);
      return;
    }
    try {
      let url = "";
      if (!formatId.includes(" ")) {
        url = `https://www.googleapis.com/youtube/v3/videos?part=snippet,contentDetails,statistics,liveStreamingDetails&chart=mostPopular&videoCategoryId=${formatId}&regionCode=IN&relevanceLanguage=hi&maxResults=24&key=${YOUTUBE_API_KEY}`;
        const res = await ytApiFetch(url);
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
        const sRes = await ytApiFetch(searchUrl);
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
      // Pausing is a deliberate choice, never a playback failure: a paused
      // video must not trip the watchdog while the user thinks.
      clearPlayerWatchdog();
      setIsPlaying(false);
    } else {
      sendPlayerCommand("playVideo");
      setIsPlaying(true);
    }
  };

  // Push an audio state to the live embed. Volume 0 is expressed as mute,
  // because the iframe API reports a silent player as unmuted-at-0 and the
  // volume icon would otherwise contradict the mute state.
  const applyAudioState = (muted: boolean, volume: number) => {
    const vol = Math.min(1, Math.max(0, volume));
    sendPlayerCommand("setVolume", [vol]);
    if (muted || vol === 0) sendPlayerCommand("muteVideo");
    else sendPlayerCommand("unMute");
  };

  const setAudio = (muted: boolean, volume: number) => {
    const vol = Math.min(1, Math.max(0, volume));
    setPlayerVolume(vol);
    setPlayerMuted(muted || vol === 0);
    applyAudioState(muted, vol);
  };

  const toggleMute = () => {
    const nextMuted = !playerMuted;
    setAudio(nextMuted, nextMuted ? playerVolume : playerVolume || 1);
    triggerToast(nextMuted ? "Muted" : `Volume ${Math.round(playerVolume * 100)}%`);
  };

  // Volume stepper. From a muted player, any step starts at 0 so Up always
  // raises it to an audible level instead of jumping straight to the old
  // remembered volume.
  const nudgeVolume = (delta: number) => {
    const base = playerMuted ? 0 : playerVolume;
    const next = Math.min(1, Math.max(0, base + delta));
    setAudio(next === 0, next);
    triggerToast(next === 0 ? "Muted" : `Volume ${Math.round(next * 100)}%`);
  };

  // Autoplay toggle. Turning it on while paused starts playback through the
  // live player (no reload); turning it off leaves the current video running
  // and only governs whether the next video starts by itself.
  const handleToggleAutoplay = () => {
    const next = !autoplay;
    setAutoplay(next);
    if (!playingVideo) {
      triggerToast(`Autoplay ${next ? "ON" : "OFF"}`);
      return;
    }
    if (next) {
      if (!isPlaying) {
        sendPlayerCommand("playVideo");
        setIsPlaying(true);
      }
      triggerToast("Autoplay ON — next video will start automatically");
    } else {
      triggerToast("Autoplay OFF — next video will not start automatically");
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

    // Real continue-watching: resume where the history says we left off
    resumeStartRef.current = resolveResume(video);
    if (resumeStartRef.current > 0) {
      triggerToast(`▶ Resuming from ${formatClock(resumeStartRef.current)}`);
    }

    const list = playlist && playlist.length > 0 ? playlist : homeFeed;
    const idx = list.findIndex((v) => v.id === video.id);

    resetPlayerError();
    setPlayingVideo(video);
    setCurrentPlaylist(list);
    setPlayingIndex(idx >= 0 ? idx : 0);
    setCurrentTime(0);
    setCurrentSessionWatchSec(0);
    // The embed is opened muted and only starts by itself when Autoplay is ON.
    setAutoplayOnLoad(autoplayRef.current);
    setIsPlaying(autoplayRef.current);
    setShowControls(true);
  };

  // External handoff: open the playing video in the native YouTube app
  // (Android TV intent first, web fallback if no app handles it).
  const openInYouTubeApp = (videoId: string) => {
    if (!videoId) return;
    const webUrl = `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`;
    const intentUrl = `intent://www.youtube.com/watch?v=${encodeURIComponent(videoId)}#Intent;scheme=https;package=com.google.android.youtube.tv;end`;
    window.location.href = intentUrl;
    window.setTimeout(() => {
      if (document.visibilityState === "visible") window.location.href = webUrl;
    }, 900);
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
      resumeStartRef.current = resolveResume(nextVid);
      resetPlayerError();
      setPlayingIndex(nextIdx);
      setPlayingVideo(nextVid);
      setCurrentTime(0);
      setCurrentSessionWatchSec(0);
      setAutoplayOnLoad(autoplayRef.current);
      setIsPlaying(autoplayRef.current);
      setShowControls(true);
    } else {
      loadMoreFeed().then((loadedCount) => {
        const latestFeed = homeFeedRef.current;
        if (loadedCount > 0 && latestFeed.length > nextIdx) {
          const nextVid = latestFeed[nextIdx];
          syncWatchRecord(nextVid, 2);
          resumeStartRef.current = resolveResume(nextVid);
          resetPlayerError();
          setPlayingIndex(nextIdx);
          setPlayingVideo(nextVid);
          setCurrentTime(0);
          setCurrentSessionWatchSec(0);
          setAutoplayOnLoad(autoplayRef.current);
          setIsPlaying(autoplayRef.current);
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
    resumeStartRef.current = resolveResume(prevVid);
    resetPlayerError();
    setPlayingIndex(prevIdx);
    setPlayingVideo(prevVid);
    setCurrentTime(0);
    setCurrentSessionWatchSec(0);
    setAutoplayOnLoad(autoplayRef.current);
    setIsPlaying(autoplayRef.current);
    setShowControls(true);
  };

  // Bounded playback watchdog. An embed-blocked, private or removed video
  // loads the iframe fine and then reports nothing at all, so without this
  // the modal would sit blank forever. Any progress tick disarms it.
  useEffect(() => {
    clearPlayerWatchdog();
    if (!playingVideo) return;
    playerWatchdogRef.current = window.setTimeout(() => {
      playerWatchdogRef.current = null;
      failPlayer(
        "watchdog",
        "This video is not playing. It may block embedding, be private, or have been removed by the creator."
      );
    }, PLAYER_WATCHDOG_MS);
    return clearPlayerWatchdog;
  }, [playingVideo, playerAttempt]);

  // Remote/keyboard users need focus on the recovery action, not on a dead frame.
  useEffect(() => {
    if (playerError) retryButtonRef.current?.focus();
  }, [playerError]);

  // ---------------------------------------------------------------------------
  // WARM THE NEXT SELECTED VIDEO (once per selection, never twice)
  // ---------------------------------------------------------------------------
  const warmNextVideo = (next: YtVideo) => {
    if (!embedOriginWarmedRef.current) {
      embedOriginWarmedRef.current = true;
      try {
        const link = document.createElement("link");
        link.rel = "preconnect";
        link.href = "https://www.youtube-nocookie.com";
        document.head.appendChild(link);
      } catch {}
    }

    if (next.thumbnail && !warmedThumbnailsRef.current.has(next.thumbnail)) {
      warmedThumbnailsRef.current.add(next.thumbnail);
      try {
        const img = new Image();
        img.decoding = "async";
        img.src = next.thumbnail;
      } catch {}
    }

    // A track restored from localStorage can lack real metadata. Hydrating it
    // now means Next never waits on a request — and the id guards below make
    // sure a repeated or overlapping warm cannot ask twice.
    const needsHydration = !next.duration || (!next.durationSeconds && !next.isLive);
    if (!needsHydration) return;
    if (warmedHydrationIdsRef.current.has(next.id) || warmingIdsRef.current.has(next.id)) return;
    warmedHydrationIdsRef.current.add(next.id);
    warmingIdsRef.current.add(next.id);
    hydrateVideoBatch([next.id]).then((vids) => {
      warmingIdsRef.current.delete(next.id);
      const fresh = vids[0];
      if (!fresh) return;
      setCurrentPlaylist((prev) => prev.map((v) => (v.id === fresh.id ? { ...v, ...fresh } : v)));
    });
  };

  // Warm the track that follows the current one. The id guard lives in a ref,
  // so re-renders, a re-selection and playlist swaps cannot re-fire it.
  useEffect(() => {
    if (!playingVideo) return;
    const next = currentPlaylistRef.current[playingIndexRef.current + 1];
    if (!next || next.id === playingVideo.id) return;
    if (next.id === warmedNextIdRef.current) return;
    warmedNextIdRef.current = next.id;
    warmNextVideo(next);
  }, [playingVideo, currentPlaylist, playingIndex]);

  // Back returns to the page the user actually came from (TV home, Cinema,
  // Live TV...). /next is only the fallback for a deep link — or a splash
  // behind us — where no real app page exists to go back to.
  const goBackToPreviousPage = () => {
    if (playingVideo && currentSessionWatchSec > 0) {
      syncWatchRecord(playingVideo, currentSessionWatchSec);
    }
    resetPlayerError();
    setPlayingVideo(null);
    setIsMiniplayer(false);

    if (!findPreviousAppRoute()) {
      navigate(TV_HOME_ROUTE);
      return;
    }

    // A real history entry: no duplicate entry is pushed, so the browser's own
    // Back (and the TV shell's) still steps through pages in order.
    clearBackVerify();
    backIntentRef.current = "step";
    window.history.back();
    // Back is verified, not trusted. A shell can swallow the step and a deep
    // link can hide a same-URL entry, so the fallback is re-applied shortly
    // after in case the popstate below never lands.
    backVerifyTimerRef.current = window.setTimeout(() => {
      backVerifyTimerRef.current = null;
      if (backIntentRef.current !== "step") return;
      if (normalizeAppPath(window.location.pathname) !== YOUTUBE_ROUTE) {
        // The step landed late, but correctly.
        backIntentRef.current = "";
        return;
      }
      backIntentRef.current = "fix";
      navigate(TV_HOME_ROUTE);
    }, BACK_VERIFY_MS);
  };

  // Back handshake. Whatever the history step produced, it is repaired to a
  // real app page: TV home when the step did not move us, and TV home in place
  // when it exposed a splash that the mirror could not see.
  useEffect(() => {
    const handleBackLanding = () => {
      const intent = backIntentRef.current;
      if (intent === "") return;
      const landed = normalizeAppPath(window.location.pathname);
      if (landed === YOUTUBE_ROUTE) {
        // The step did not take us anywhere.
        clearBackVerify();
        backIntentRef.current = "fix";
        navigate(TV_HOME_ROUTE);
        return;
      }
      clearBackVerify();
      backIntentRef.current = "";
      if (!NON_BACKABLE_ROUTES.has(landed)) return;
      window.history.replaceState(null, "", TV_HOME_ROUTE);
      window.dispatchEvent(new PopStateEvent("popstate"));
    };

    window.addEventListener("popstate", handleBackLanding);
    return () => {
      window.removeEventListener("popstate", handleBackLanding);
      clearBackVerify();
    };
  }, []);

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      try {
        // Nothing to steer: the only other embed on the page is Shorts, whose
        // ENDED/PROGRESS messages would otherwise hijack this player.
        if (!playingVideoIdRef.current) return;
        const data = typeof event.data === "string" ? JSON.parse(event.data) : event.data;
        if (data && (data.event === "onError" || data.event === "error")) {
          failPlayer("player", describeEmbedError(data.info ?? data.reason ?? data.code));
          return;
        }
        if (data && data.event === "onStateChange") {
          if (data.info === 1) {
            markPlayerAlive();
            setIsPlaying(true);
          }
          if (data.info === 2) {
            // A pause after real progress is the user's choice, not a failure.
            if (playerProgressRef.current) clearPlayerWatchdog();
            setIsPlaying(false);
          }
          if (data.info === 0) {
            if (autoplayRef.current) {
              triggerToast("Autoplaying next video...");
              playNextVideo();
            }
          }
        }
        if (data && data.info && typeof data.info === "object" && typeof data.info.currentTime === "number") {
          setCurrentTime(Math.floor(data.info.currentTime));
          // A 0-second tick only proves the frame is up, not that playback
          // works — only real progress (or a PLAYING state) clears a failure.
          if (data.info.currentTime > 0 || data.info.playerState === 1) markPlayerAlive();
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

      if (e.key === "Escape" || e.key === "BrowserBack" || e.key === "GoBack") {
        if (speedMenuOpen || qualityMenuOpen) {
          setSpeedMenuOpen(false);
          setQualityMenuOpen(false);
        } else if (isMiniplayer) {
          setIsMiniplayer(false);
        } else if (playingVideo) {
          resetPlayerError();
          setPlayingVideo(null);
        } else if (searchOpen) {
          setSearchOpen(false);
        } else {
          // Nothing left to dismiss: Back leaves YouTube for the page behind it.
          goBackToPreviousPage();
        }
      } else if ((e.key === "b" || e.key === "B") && !playingVideo) {
        goBackToPreviousPage();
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
      } else if (e.key === "ArrowUp" && playingVideo) {
        e.preventDefault();
        nudgeVolume(0.1);
      } else if (e.key === "ArrowDown" && playingVideo) {
        e.preventDefault();
        nudgeVolume(-0.1);
      } else if ((e.key === "v" || e.key === "V") && playingVideo) {
        toggleMute();
      } else if (e.key === "ArrowDown" && !playingVideo && activeNav === "Shorts") {
        e.preventDefault();
        handleNextShort();
      } else if (e.key === "ArrowUp" && !playingVideo && activeNav === "Shorts") {
        e.preventDefault();
        handlePrevShort();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [playingVideo, isMiniplayer, searchOpen, isPlaying, currentTime, ccEnabled, speedMenuOpen, qualityMenuOpen, showControls, activeNav, playerMuted, playerVolume]);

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

  // Toggle watchlist (persistent favourites, shared "auracast_favourites" key)
  const favId = (videoId: string) => `fav:yt:${videoId}`;
  const isFav = (videoId: string) => favourites.includes(favId(videoId));
  const toggleFav = (video: YtVideo) => {
    const id = favId(video.id);
    const exists = favourites.includes(id);
    setFavourites((prev) => {
      const next = exists ? prev.filter((v) => v !== id) : [id, ...prev];
      try {
        localStorage.setItem("auracast_favourites", JSON.stringify(next));
      } catch {}
      return next;
    });
    triggerToast(exists ? "Removed from Watchlist" : "Added to Watchlist ★");
  };

  // ---------------------------------------------------------------------------
  // SEARCH HANDLER (Searches both LIVE streams & regular videos, ensures duration)
  // ---------------------------------------------------------------------------
  const handleSearchSubmit = async (e?: React.FormEvent, overrideQuery?: string) => {
    if (e) e.preventDefault();
    const activeQuery = (overrideQuery ?? searchQuery).trim();
    if (!activeQuery) return;

    setIsSearching(true);
    if (isYtApiPaused()) {
      triggerToast("YouTube API is paused for testing");
      setIsSearching(false);
      return;
    }
    try {
      // 1. Search for live events matching query
      const liveSearchUrl = `https://www.googleapis.com/youtube/v3/search?part=snippet&eventType=live&type=video&maxResults=8&q=${encodeURIComponent(
        activeQuery
      )}&key=${YOUTUBE_API_KEY}`;

      // 2. Search for regular video results
      const generalSearchUrl = `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&maxResults=24&q=${encodeURIComponent(
        activeQuery
      )}&key=${YOUTUBE_API_KEY}`;

      const [liveRes, genRes] = await Promise.all([
        ytApiFetch(liveSearchUrl).catch(() => null),
        ytApiFetch(generalSearchUrl).catch(() => null)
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
      ref={pageScrollRef}
      className="yt-tv-page"
      aria-label="YouTube TV"
      style={{ backgroundColor: "#090909", color: "#fff" }}
    >
      {/* Toast Alert */}
      {toastMessage && (
        <div className="yt-tv-toast-alert">
          <Sparkles size={14} color="#ff1f2d" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Full-Width Upper Navigation Bar */}
      <header className="yt-tv-topbar" style={{ width: "100%" }}>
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
        <nav className="yt-tv-nav" aria-label="YouTube TV main navigation">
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
              aria-label={`Go to ${label}`}
              aria-current={activeNav === label ? "page" : undefined}
              onClick={() => {
                if (label === "Living Room") {
                  navigate("/next");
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
          {/* Back: returns to the page behind YouTube, /next only as fallback */}
          <button
            type="button"
            onClick={goBackToPreviousPage}
            aria-label="Back to previous page"
            title="Back to previous page (B or Esc)"
            style={{
              width: "auto",
              padding: "0 14px",
              gap: "6px",
              fontSize: "12px",
              fontWeight: 600,
              color: "rgba(255,255,255,0.85)"
            }}
          >
            <ChevronLeft size={19} aria-hidden="true" />
            Back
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
                `YouTube Data API v3 Active.\nLive Broadcasts: CONNECTED\nWatch Time Engine: ACTIVE (${watchRecords.length} videos tracked).\nKey: ${YOUTUBE_API_KEY.slice(0, 6)}••••••••${YOUTUBE_API_KEY.slice(-4)}`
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
        <div className="yt-tv-format-row" role="group" aria-label="Video format filters">
          {DYNAMIC_CATEGORIES.map(({ label, id }) => (
            <button
              key={label}
              className={activeFormat === label ? "is-active" : ""}
              type="button"
              aria-label={`Show ${label} videos`}
              aria-pressed={activeFormat === label}
              onClick={() => handleFormatSelect(label, id)}
            >
              {label === "Live Now" && <Radio size={14} color="#ff3b47" />}
              {label === "Shorts" && <YouTubeShortsIcon size={16} />}
              {label === "Gaming" && <ListVideo size={14} />}
              {label === "Music" && <Music2 size={14} />}
              {label}
            </button>
          ))}
          <button
            className={watchlistOnly ? "is-active" : ""}
            type="button"
            aria-label="Show watchlist videos"
            aria-pressed={watchlistOnly}
            onClick={() => setWatchlistOnly((prev) => !prev)}
          >
            ★ Watchlist{favourites.length > 0 ? ` (${favourites.length})` : ""}
          </button>
        </div>
      )}

      {/* Watchlist (compact favourites view — resolved from videos already loaded) */}
      {activeNav !== "Shorts" && watchlistOnly && (() => {
        const pool: YtVideo[] = [];
        const seen = new Set<string>();
        for (const v of [...bannerVideos, ...searchResults, ...liveNewsVideos, ...homeFeed, ...shortsFeed]) {
          if (!isFav(v.id) || seen.has(v.id)) continue;
          seen.add(v.id);
          pool.push(v);
        }
        return (
          <section className="yt-tv-section">
            <div className="yt-tv-section-head">
              <h2>★ My Watchlist ({pool.length})</h2>
            </div>
            {pool.length === 0 ? (
              <p className="yt-tv-empty-note" style={{ color: "#aaa", padding: "4px 8px" }}>
                No watchlisted videos in this feed yet. Tap the ★ in the player to keep one here.
              </p>
            ) : (
              <div className="yt-tv-card-row">
                {pool.slice(0, 24).map((video) => (
                  <button
                    key={`fav-${video.id}`}
                    className="yt-tv-card"
                    type="button"
                    aria-label={`Watch watchlisted video ${video.title} by ${video.channelTitle}`}
                    onClick={() => playVideo(video, pool)}
                  >
                    <div className="yt-tv-thumb" style={{ backgroundImage: `url("${video.thumbnail}")` }}>
                      <span className="yt-tv-thumb-play">
                        <Play size={16} fill="currentColor" />
                      </span>
                      {video.isLive ? (
                        <span className="yt-tv-live-badge">
                          <span className="yt-tv-live-dot" /> LIVE
                        </span>
                      ) : (
                        <span className="yt-tv-duration-badge">{video.duration || ""}</span>
                      )}
                    </div>
                    <div className="yt-tv-card-meta">
                      <div className="yt-tv-avatar-circle">
                        {video.channelAvatar ? (
                          <img
                            className="yt-tv-avatar-img"
                            src={video.channelAvatar}
                            alt={video.channelTitle}
                            onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }}
                          />
                        ) : (
                          (video.channelTitle || "Y")[0].toUpperCase()
                        )}
                      </div>
                      <div className="yt-tv-meta-body">
                        <h3 className="yt-tv-video-title">{video.title}</h3>
                        <div className="yt-tv-channel-name">{video.channelTitle}</div>
                        <div className="yt-tv-meta-details">
                          <span className="yt-tv-views">{video.views || "Watchlist"}</span>
                        </div>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
            <div className="yt-tv-divider" />
          </section>
        );
      })()}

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
        {/* ============================================================= */}
        {/* CONTINUE WATCHING (Home Only, real watch history)             */}
        {/* ============================================================= */}
        {activeNav === "Home" && watchRecords.length > 0 && (() => {
          const inProgress = watchRecords
            .filter((r) => {
              if ((r.watchedSeconds || 0) < 2) return false;
              if (r.isLive) return true; // live has no duration — always continuable
              const dur = r.durationSeconds || 0;
              return dur <= 0 || r.watchedSeconds < dur * 0.95;
            })
            .slice(0, 12);
          if (inProgress.length === 0) return null;
          return (
            <section className="yt-tv-section">
              <div className="yt-tv-section-head">
                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <History size={18} />
                  <h2>Continue Watching</h2>
                </div>
              </div>
              <div className="yt-tv-card-row">
                {inProgress.map((record) => {
                  const durSec = record.durationSeconds || 0;
                  const watchPct = durSec > 0
                    ? Math.min(100, Math.round((record.watchedSeconds / durSec) * 100))
                    : 0;
                  const remaining = durSec > 0 ? Math.max(0, durSec - record.watchedSeconds) : 0;
                  return (
                    <button
                      key={record.id + "-continue"}
                      type="button"
                      className="yt-tv-card"
                      aria-label={`Continue watching ${record.title} by ${record.channelTitle}. ${record.isLive ? "Live now" : `${remaining > 0 ? `${formatClock(remaining)} remaining` : record.duration || ""}`}`}
                      onClick={() =>
                        playVideo({
                          id: record.id,
                          title: record.title,
                          channelTitle: record.channelTitle,
                          channelId: record.channelId,
                          channelAvatar: record.channelAvatar,
                          thumbnail: record.thumbnail,
                          duration: record.duration,
                          durationSeconds: record.durationSeconds,
                          views: record.views,
                          timeAgo: record.timeAgo,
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
                        {record.isLive ? (
                          <span className="yt-tv-live-badge">
                            <span className="yt-tv-live-dot" /> LIVE
                          </span>
                        ) : (
                          <span className="yt-tv-duration-badge">
                            {remaining > 0 ? `${formatClock(remaining)} left` : record.duration || ""}
                          </span>
                        )}
                        {record.isLive ? null : (
                          <div
                            className="yt-tv-watch-line"
                            style={{ "--watch-pct": `${Math.max(4, watchPct)}%` } as React.CSSProperties}
                          />
                        )}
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
                            <span className="yt-tv-views">
                              Watched {formatClock(record.watchedSeconds)}
                              {record.isLive ? " · Live" : watchPct > 0 ? ` (${watchPct}%)` : ""}
                            </span>
                          </div>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
              <div className="yt-tv-divider" />
            </section>
          );
        })()}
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
                  aria-label={`Watch ${video.title} by ${video.channelTitle}${video.isLive ? ", live now" : video.duration ? `, ${video.duration}` : ""}`}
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
          // 60:20:20 ratio across the full loaded pool: news keeps growing +10,
          // comedy/movies +5 each per scroll until the API reports no more pages
          const curatedLive: YtVideo[] = [
            ...liveNewsVideos,
            ...liveComedyVideos,
            ...liveMoviesVideos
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
                    aria-label={`Watch live ${video.title} by ${video.channelTitle}. ${video.categoryTag || "Live broadcast"}`}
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
              <div
                ref={loadMoreLiveTriggerRef}
                role="status"
                aria-live="polite"
                aria-label={isLoadingMoreLive ? "Loading 20 more live broadcasts" : liveExhausted ? "All caught up on live broadcasts" : "20 more live broadcasts available by scrolling"}
                style={{ padding: "24px", textAlign: "center", color: "#9aa0a6", fontSize: "14px" }}
              >
                {isLoadingMoreLive
                  ? "Loading +20 more live broadcasts…"
                  : liveExhausted
                  ? "You're all caught up on live 🔴"
                  : "Scroll for +20 more live"}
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
                  aria-label={`Watch live news ${video.title} by ${video.channelTitle}`}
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
          <div
            className="yt-tv-shorts-fullscreen-page"
            role="region"
            aria-label="YouTube Shorts full-screen viewer"
            style={{
              top: "10%",
              right: "auto",
              bottom: "auto",
              width: "100%",
              height: "90%"
            }}
            onWheel={handleShortsWheel}
            onTouchStart={handleShortsTouchStart}
            onTouchEnd={handleShortsTouchEnd}
          >
            <div className="yt-tv-shorts-scroll-hint">
              <ChevronUp size={12} /> Scroll or use arrow keys for next short <ChevronDown size={12} />
            </div>

            {shortsCache.length > 0 && shortsCache[activeShortIdx] ? (
              <div className="yt-tv-shorts-container" style={{ height: "calc(100% - 28px)", maxHeight: "4300px" }}>
                <div className="yt-tv-shorts-viewport">
                  <iframe
                    key={`${shortsCache[activeShortIdx].id}-${shortsAttempt}`}
                    src={`https://www.youtube-nocookie.com/embed/${shortsCache[activeShortIdx].id}?autoplay=1&mute=1&playsinline=1&enablejsapi=1&loop=1&playlist=${shortsCache[activeShortIdx].id}&rel=0`}
                    title={shortsCache[activeShortIdx].title}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    onLoad={handleShortsLoaded}
                    onError={() =>
                      setShortsError(
                        "This Short could not be loaded. Check the connection, then retry or skip to the next Short."
                      )
                    }
                  />
                  {shortsError && (
                    <div
                      role="alert"
                      style={{
                        position: "absolute",
                        inset: 0,
                        zIndex: 4,
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: "14px",
                        padding: "0 10%",
                        textAlign: "center",
                        background: "rgba(0,0,0,0.92)",
                        color: "#fff"
                      }}
                    >
                      <AlertTriangle size={34} color="#ff1f2d" aria-hidden="true" />
                      <div>
                        <h3 style={{ margin: "0 0 8px", fontSize: "16px", fontWeight: 700 }}>
                          Short unavailable
                        </h3>
                        <p
                          aria-live="polite"
                          style={{
                            margin: 0,
                            maxWidth: "560px",
                            fontSize: "13px",
                            lineHeight: 1.5,
                            color: "rgba(255,255,255,0.78)"
                          }}
                        >
                          {shortsError}
                        </p>
                      </div>
                      <div
                        className="yt-tv-player-cluster"
                        style={{ flexWrap: "wrap", justifyContent: "center" }}
                      >
                        <button
                          type="button"
                          className="yt-tv-ctrl-btn primary"
                          onClick={handleShortsRetry}
                          title="Reload this Short"
                        >
                          <RefreshCw size={14} /> Retry
                        </button>
                        <button
                          type="button"
                          className="yt-tv-ctrl-btn"
                          onClick={handleNextShort}
                          title="Skip to the next Short"
                        >
                          <SkipForward size={14} /> Next Short
                        </button>
                        <button
                          type="button"
                          className="yt-tv-ctrl-btn"
                          onClick={() => openInYouTubeApp(shortsCache[activeShortIdx].id)}
                          title="Open in the YouTube TV app"
                        >
                          <Play size={14} fill="currentColor" /> Open in YouTube
                        </button>
                        <button
                          type="button"
                          className="yt-tv-ctrl-btn"
                          onClick={() => setActiveNav("Home")}
                          title="Leave the Shorts reel"
                        >
                          <X size={14} /> Exit Shorts
                        </button>
                      </div>
                    </div>
                  )}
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
                <div className="yt-tv-shorts-controls-rail" role="toolbar" aria-label="Short playback controls">
                  <button
                    type="button"
                    className={`yt-tv-shorts-action-btn ${likedVideos.some((v) => v.id === shortsCache[activeShortIdx]?.id) ? "is-liked" : ""}`}
                    onClick={() => toggleLike(shortsCache[activeShortIdx])}
                    title="Like Short"
                    aria-label={`${likedVideos.some((v) => v.id === shortsCache[activeShortIdx]?.id) ? "Unlike" : "Like"} this Short`}
                    aria-pressed={likedVideos.some((v) => v.id === shortsCache[activeShortIdx]?.id)}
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
                    aria-label="Go to previous Short"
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
                    aria-label="Go to next Short"
                  >
                    <ChevronDown size={24} />
                    <span className="yt-tv-shorts-action-label">Down</span>
                  </button>

                  <button
                    type="button"
                    className="yt-tv-shorts-action-btn"
                    onClick={() => setActiveNav("Home")}
                    title="Exit Shorts"
                    aria-label="Exit Shorts and return Home"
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
                      aria-label={`Watch again ${record.title} by ${record.channelTitle}. Watched for ${record.watchedSeconds} seconds`}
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
                    aria-label={`Watch liked video ${video.title} by ${video.channelTitle}`}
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

              // Split long videos into four-card rows
              const chunks: YtVideo[][] = [];
              for (let i = 0; i < longVideos.length; i += 4) {
                chunks.push(longVideos.slice(i, i + 4));
              }

              if (chunks.length === 0 && longVideos.length === 0 && homeFeed.length > 0) {
                chunks.push(homeFeed.slice(0, 4));
              }

              // Honest empty state: never render a silently blank section again
              if (chunks.length === 0 && homeFeed.length === 0) {
                return (
                  <div style={{ padding: "48px 24px", textAlign: "center", color: "#9aa0a6" }}>
                    <h3>{isRefreshing ? "Loading live videos…" : "No videos right now"}</h3>
                    <p style={{ marginTop: "8px", fontSize: "14px", lineHeight: 1.6 }}>
                      {feedError ||
                        "Fetching the latest from YouTube. If this persists, the search quota is exhausted — trending loads automatically."}
                    </p>
                  </div>
                );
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
                        <div className="yt-tv-card-row">
                          {chunk.map((video, vIdx) => {
                            const isShortDuration = video.isShort || (video.durationSeconds !== undefined && video.durationSeconds < 60);
                            return (
                              <button
                                key={video.id + "-chunk-" + chunkIdx + "-" + vIdx}
                                type="button"
                                className="yt-tv-card"
                                aria-label={`Watch ${video.title} by ${video.channelTitle}${video.isLive ? ", live now" : video.duration ? `, ${video.duration}` : ""}`}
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
                                  aria-label={`Play Short: ${short.title} by ${short.channelTitle}`}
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
              aria-label={isLoadingMore ? "Loading 20 more videos" : "Load 20 more videos"}
              aria-busy={isLoadingMore}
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
        <span>Space: Play/Pause · M: Miniplayer · H: Hide/Show Controls · C: CC · ←/→: ±10s · N/P: Next/Prev · B/Esc: Back</span>
      </footer>

      {/* ============================================================= */}
      {/* VIDEO PLAYER: FULL MODAL OR FLOATING BOTTOM-RIGHT MINIPLAYER  */}
      {/* ============================================================= */}
      {playingVideo && (
        <>
          {isMiniplayer ? (
            /* Floating Picture-in-Picture Miniplayer (Bottom-Right) */
            <div
              className="yt-tv-miniplayer"
              style={{
                bottom: "2.4%",
                right: "2.8%",
                width: "18%",
                height: "20%"
              }}
            >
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
                key={`yt-player-${playingVideo.id}-${playerAttempt}`}
                ref={iframeRef}
                src={`https://www.youtube-nocookie.com/embed/${playingVideo.id}?autoplay=${autoplayOnLoad ? 1 : 0}&mute=1&playsinline=1&enablejsapi=1&rel=0&modestbranding=1${ccEnabled ? "&cc_load_policy=1" : ""}${resumeStartRef.current > 0 ? `&start=${resumeStartRef.current}` : ""}`}
                title={playingVideo.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                allowFullScreen
                onLoad={handleIframeLoaded}
                onError={() => failPlayer("load", "The YouTube player could not load. Check the connection, then retry.")}
                style={{ width: "100%", height: "100%", border: "none" }}
              />
            </div>
          ) : (
            /* Full-Bleed In-App TV Video Player Modal */
            <div
              role="dialog"
              aria-modal="true"
              aria-label={`Video player: ${playingVideo.title}`}
              style={{
                position: "fixed",
                top: 0,
                left: 0,
                 width: "100%",
                 height: "100%",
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
                    position: "absolute",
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

                  {/* Watchlist Button (persistent favourites) */}
                  <button
                    type="button"
                    className="yt-tv-ctrl-btn"
                    aria-pressed={isFav(playingVideo.id)}
                    onClick={() => toggleFav(playingVideo)}
                    style={{
                      background: isFav(playingVideo.id) ? "rgba(255, 211, 77, 0.22)" : "rgba(255,255,255,0.15)",
                      borderColor: isFav(playingVideo.id) ? "#ffd34d" : "rgba(255,255,255,0.2)",
                      color: isFav(playingVideo.id) ? "#ffd34d" : "#fff"
                    }}
                  >
                    {isFav(playingVideo.id) ? "★" : "☆"} {isFav(playingVideo.id) ? "In Watchlist" : "Watchlist"}
                  </button>

                  {/* Autoplay Toggle */}
                  <button
                    type="button"
                    className="yt-tv-ctrl-btn"
                    aria-pressed={autoplay}
                    onClick={handleToggleAutoplay}
                    title="Autoplay: start the next video automatically"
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

                  {/* External handoff: open the same video in the native YouTube app */}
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
                key={`yt-player-${playingVideo.id}-${playerAttempt}`}
                ref={iframeRef}
                src={`https://www.youtube-nocookie.com/embed/${playingVideo.id}?autoplay=${autoplayOnLoad ? 1 : 0}&mute=1&playsinline=1&enablejsapi=1&rel=0&modestbranding=1${ccEnabled ? "&cc_load_policy=1" : ""}${resumeStartRef.current > 0 ? `&start=${resumeStartRef.current}` : ""}`}
                title={playingVideo.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                allowFullScreen
                onLoad={handleIframeLoaded}
                onError={() => failPlayer("load", "The YouTube player could not load. Check the connection, then retry.")}
                style={{ width: "100%", height: "100%", border: "none" }}
              />

              {/* Playback failure panel: the modal never stays blank on an
                  unavailable, private or embed-blocked video. */}
              {playerError && (
                <div
                  role="alert"
                  style={{
                    position: "absolute",
                    inset: 0,
                    zIndex: 30,
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "18px",
                    padding: "0 8%",
                    textAlign: "center",
                    background: "rgba(0,0,0,0.9)",
                    color: "#fff"
                  }}
                >
                  <AlertTriangle size={38} color="#ff1f2d" aria-hidden="true" />
                  <div>
                    <h3 style={{ margin: "0 0 8px", fontSize: "17px", fontWeight: 700 }}>
                      Video unavailable
                    </h3>
                    <p
                      aria-live="polite"
                      style={{
                        margin: 0,
                        maxWidth: "620px",
                        fontSize: "13px",
                        lineHeight: 1.5,
                        color: "rgba(255,255,255,0.78)"
                      }}
                    >
                      {playerError}
                    </p>
                    <p
                      style={{
                        margin: "10px 0 0",
                        fontSize: "12px",
                        color: "rgba(255,255,255,0.55)"
                      }}
                    >
                      {playingVideo.channelTitle}
                    </p>
                  </div>
                  <div
                    className="yt-tv-player-cluster"
                    style={{ flexWrap: "wrap", justifyContent: "center" }}
                  >
                    <button
                      ref={retryButtonRef}
                      type="button"
                      className="yt-tv-ctrl-btn primary"
                      onClick={handleRetryPlayer}
                      title="Reload this video"
                    >
                      <RefreshCw size={14} /> Retry
                    </button>
                    <button
                      type="button"
                      className="yt-tv-ctrl-btn"
                      onClick={playNextVideo}
                      title="Skip to the next video (N)"
                    >
                      <SkipForward size={14} /> Next video
                    </button>
                    <button
                      type="button"
                      className="yt-tv-ctrl-btn"
                      onClick={() => openInYouTubeApp(playingVideo.id)}
                      title="Open in the YouTube TV app"
                    >
                      <Play size={14} fill="currentColor" /> Open in YouTube
                    </button>
                    <button
                      type="button"
                      className="yt-tv-ctrl-btn"
                      onClick={() => {
                        if (currentSessionWatchSec > 0) syncWatchRecord(playingVideo, currentSessionWatchSec);
                        resetPlayerError();
                        setPlayingVideo(null);
                      }}
                      title="Close the player (Esc)"
                    >
                      <X size={14} /> Close
                    </button>
                  </div>
                </div>
              )}

              {/* Elevated TV Playback Controls Bar (Always clearly elevated at bottom: 88px, completely clear of native 0-48px bar) */}
              <div
                className="yt-tv-player-bar-elevated"
                role="toolbar"
                aria-label="Video playback controls"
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

                {/* Mute toggle: the embed always loads muted (autoplay policy),
                    so this is how a TV viewer turns sound on at all. */}
                <button
                  type="button"
                  className="yt-tv-ctrl-btn"
                  aria-pressed={playerMuted}
                  onClick={toggleMute}
                  title={playerMuted ? "Unmute (Up/Down arrows adjust volume)" : "Mute (Up/Down arrows adjust volume)"}
                >
                  {playerMuted ? <VolumeX size={14} /> : <Volume2 size={14} />}
                </button>

                {/* Volume down */}
                <button
                  type="button"
                  className="yt-tv-ctrl-btn"
                  onClick={() => nudgeVolume(-0.1)}
                  title="Volume down"
                >
                  −
                </button>

                {/* Volume slider */}
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={Math.round((playerMuted ? 0 : playerVolume) * 100)}
                  onChange={(e) => {
                    const next = Number(e.target.value) / 100;
                    setAudio(next === 0, next);
                  }}
                  aria-label="Volume"
                  title={`Volume ${Math.round((playerMuted ? 0 : playerVolume) * 100)}%`}
                  style={{
                    width: "86px",
                    accentColor: "#ff1f2d",
                    background: "transparent",
                    cursor: "pointer"
                  }}
                />

                {/* Volume up */}
                <button
                  type="button"
                  className="yt-tv-ctrl-btn"
                  onClick={() => nudgeVolume(0.1)}
                  title="Volume up"
                >
                  +
                </button>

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

                {/* Watchlist Button in Main Cluster (persistent favourites) */}
                <button
                  type="button"
                  className="yt-tv-ctrl-btn"
                  aria-pressed={isFav(playingVideo.id)}
                  onClick={() => toggleFav(playingVideo)}
                  title="Add to or remove from your Watchlist"
                  style={{
                    background: isFav(playingVideo.id) ? "rgba(255, 211, 77, 0.22)" : "rgba(255,255,255,0.15)",
                    borderColor: isFav(playingVideo.id) ? "#ffd34d" : "rgba(255,255,255,0.2)",
                    color: isFav(playingVideo.id) ? "#ffd34d" : "#fff"
                  }}
                >
                  <span>{isFav(playingVideo.id) ? "★ In Watchlist" : "☆ Watchlist"}</span>
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </main>
  );
}
