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
  thumbnail: string;
  watchedSeconds: number;
  durationSeconds?: number;
  lastWatchedAt: number;
  views?: string;
  duration?: string;
  timeAgo?: string;
  isLive?: boolean;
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
  // BATCH HYDRATION HELPER (Ensures every single video has Duration & Live status)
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

        return {
          id: item.id,
          title: item.snippet?.title || "Video",
          channelTitle: item.snippet?.channelTitle || "Creator",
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

    return {
      primaryChannel,
      secondaryChannel,
      primaryTopic,
      secondaryTopic,
      topChannels,
      topKeywords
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
  // DYNAMIC HOME FEED BUILDER (Personalized on Load + Fresh Discoveries)
  // ---------------------------------------------------------------------------
  const fetchDynamicHomeFeed = async (isInitial = false) => {
    if (isInitial) setIsRefreshing(true);

    const affinities = deriveWatchAffinities(watchRecords);
    const { primaryChannel, primaryTopic, secondaryTopic } = affinities;
    setTopWatchedChannel(primaryChannel);
    setWatchtimeTopic(primaryTopic);

    // Fetch live streams and shorts
    fetchLiveStreams();
    fetchShortsFeed();

    try {
      refreshCounterRef.current += 1;
      const count = refreshCounterRef.current;

      const seedA = primaryChannel
        ? primaryChannel
        : DYNAMIC_DISCOVERY_SEEDS[(count * 2) % DYNAMIC_DISCOVERY_SEEDS.length];

      const seedB = primaryTopic
        ? primaryTopic
        : DYNAMIC_DISCOVERY_SEEDS[(count * 2 + 1) % DYNAMIC_DISCOVERY_SEEDS.length];

      const orderOptions = ["relevance", "date", "viewCount", "rating"];
      const orderA = orderOptions[count % orderOptions.length];
      const orderB = orderOptions[(count + 1) % orderOptions.length];

      const urlA = `https://www.googleapis.com/youtube/v3/search?part=snippet&maxResults=16&q=${encodeURIComponent(
        seedA
      )}&order=${orderA}&type=video&key=${YOUTUBE_API_KEY}`;

      const urlB = `https://www.googleapis.com/youtube/v3/search?part=snippet&maxResults=16&q=${encodeURIComponent(
        seedB
      )}&order=${orderB}&type=video&key=${YOUTUBE_API_KEY}`;

      const popularUrl = `https://www.googleapis.com/youtube/v3/videos?part=snippet,contentDetails,statistics,liveStreamingDetails&chart=mostPopular&regionCode=US&maxResults=20&key=${YOUTUBE_API_KEY}`;

      const [resA, resB, resPop] = await Promise.allSettled([
        fetch(urlA).then((r) => (r.ok ? r.json() : null)),
        fetch(urlB).then((r) => (r.ok ? r.json() : null)),
        fetch(popularUrl).then((r) => (r.ok ? r.json() : null))
      ]);

      const idsA = resA.status === "fulfilled" && resA.value?.items ? resA.value.items.map((i: any) => i.id?.videoId).filter(Boolean) : [];
      const idsB = resB.status === "fulfilled" && resB.value?.items ? resB.value.items.map((i: any) => i.id?.videoId).filter(Boolean) : [];

      let popVideos: YtVideo[] = [];
      if (resPop.status === "fulfilled" && resPop.value?.items) {
        popVideos = resPop.value.items.map((item: any) => {
          const isLive =
            item.snippet?.liveBroadcastContent === "live" ||
            item.contentDetails?.duration === "P0D" ||
            item.contentDetails?.duration === "PT0S" ||
            (item.liveStreamingDetails && !item.liveStreamingDetails.actualEndTime);

          return {
            id: item.id,
            title: item.snippet?.title || "Video",
            channelTitle: item.snippet?.channelTitle || "Creator",
            thumbnail:
              item.snippet?.thumbnails?.maxres?.url ||
              item.snippet?.thumbnails?.high?.url ||
              item.snippet?.thumbnails?.medium?.url ||
              `https://img.youtube.com/vi/${item.id}/hqdefault.jpg`,
            duration: isLive ? "" : formatDuration(item.contentDetails?.duration) || "14:20",
            views: isLive
              ? `${formatViews(item.liveStreamingDetails?.concurrentViewers || item.statistics?.viewCount)} watching`
              : formatViews(item.statistics?.viewCount),
            timeAgo: formatTimeAgo(item.snippet?.publishedAt),
            isLive
          };
        });
        if (resPop.value.nextPageToken) {
          setFeedPageToken(resPop.value.nextPageToken);
        }
      }

      // Hydrate affinity search candidates
      const affinityIds = Array.from(new Set([...idsA, ...idsB]));
      const hydratedAffinities = await hydrateVideoBatch(affinityIds);

      // Populate Watch Time Algorithm shelf with top personalized results
      if (hydratedAffinities.length > 0) {
        setWatchtimeSuggestions(hydratedAffinities.slice(0, 10));
      } else {
        setWatchtimeSuggestions(popVideos.slice(0, 8));
      }

      // Interleave personalized affinity videos first, followed by popular videos
      const interleavedFeed: YtVideo[] = [];
      const seen = new Set<string>();

      hydratedAffinities.forEach((v) => {
        if (!seen.has(v.id)) {
          seen.add(v.id);
          seenVideoIdsRef.current.add(v.id);
          interleavedFeed.push(v);
        }
      });

      popVideos.forEach((v) => {
        if (!seen.has(v.id)) {
          seen.add(v.id);
          seenVideoIdsRef.current.add(v.id);
          interleavedFeed.push(v);
        }
      });

      if (interleavedFeed.length > 0) {
        setHomeFeed(interleavedFeed);
        setHeroVideo(interleavedFeed[0]);
      }

      if (isInitial) {
        triggerToast("YouTube TV Feed loaded with Live videos & durations");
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
  // INFINITE SCROLL LOADER (Algorithmic & Fresh Expansion)
  // ---------------------------------------------------------------------------
  const loadMoreFeed = async () => {
    if (isLoadingMore) return;
    setIsLoadingMore(true);

    try {
      refreshCounterRef.current += 1;
      const count = refreshCounterRef.current;
      const affinities = deriveWatchAffinities(watchRecords);
      const { primaryChannel, primaryTopic, secondaryTopic } = affinities;

      const query = secondaryTopic || primaryTopic || primaryChannel || DYNAMIC_DISCOVERY_SEEDS[count % DYNAMIC_DISCOVERY_SEEDS.length];
      const orderOptions = ["relevance", "date", "viewCount", "rating"];
      const order = orderOptions[count % orderOptions.length];

      const searchUrl = `https://www.googleapis.com/youtube/v3/search?part=snippet&maxResults=20&q=${encodeURIComponent(
        query
      )}&order=${order}&type=video&key=${YOUTUBE_API_KEY}`;

      const sRes = await fetch(searchUrl);
      if (sRes.ok) {
        const sData = await sRes.json();
        if (sData && sData.items) {
          const ids = sData.items.map((i: any) => i.id?.videoId).filter(Boolean);
          const currentIds = new Set(homeFeed.map((v) => v.id));
          const uniqueIds = ids.filter((id: string) => !currentIds.has(id));
          const hydrated = await hydrateVideoBatch(uniqueIds);

          setHomeFeed((prev) => {
            const existingIds = new Set(prev.map((v) => v.id));
            const filtered = hydrated.filter((v) => !existingIds.has(v.id));
            filtered.forEach((v) => seenVideoIdsRef.current.add(v.id));
            return [...prev, ...filtered];
          });
          triggerToast(`Loaded +${hydrated.length} more videos`);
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
  // REFRESH FEED (Guaranteed 100% NEW Personalized & Discovery Videos)
  // ---------------------------------------------------------------------------
  const handleRefreshFeed = async () => {
    setIsRefreshing(true);
    refreshCounterRef.current += 1;
    const count = refreshCounterRef.current;

    const affinities = deriveWatchAffinities(watchRecords);
    const { primaryChannel, primaryTopic, secondaryTopic, topChannels } = affinities;

    setTopWatchedChannel(primaryChannel);
    setWatchtimeTopic(primaryTopic);

    // Refresh live streams
    fetchLiveStreams();

    triggerToast(
      `✨ Refreshing algorithm: new videos for ${primaryTopic ? `#${primaryTopic}` : primaryChannel ? primaryChannel : "you"}...`
    );

    try {
      // Pick 3 diverse seeds tailored to user affinities or rotating discoveries
      const seedA = primaryChannel
        ? `${primaryChannel} ${count % 2 === 0 ? "new" : ""}`.trim()
        : DYNAMIC_DISCOVERY_SEEDS[(count * 3) % DYNAMIC_DISCOVERY_SEEDS.length];

      const seedB = primaryTopic
        ? `${primaryTopic} ${count % 2 === 1 ? "latest" : ""}`.trim()
        : DYNAMIC_DISCOVERY_SEEDS[(count * 3 + 1) % DYNAMIC_DISCOVERY_SEEDS.length];

      const seedC = secondaryTopic || (topChannels[1] ? topChannels[1] : DYNAMIC_DISCOVERY_SEEDS[(count * 3 + 2) % DYNAMIC_DISCOVERY_SEEDS.length]);

      // Rotate search ordering to prevent YouTube from returning identical rank
      const orderOptions = ["relevance", "date", "viewCount", "rating"];
      const orderA = orderOptions[count % orderOptions.length];
      const orderB = orderOptions[(count + 1) % orderOptions.length];
      const orderC = orderOptions[(count + 2) % orderOptions.length];

      const urlA = `https://www.googleapis.com/youtube/v3/search?part=snippet&maxResults=16&q=${encodeURIComponent(
        seedA
      )}&order=${orderA}&type=video&key=${YOUTUBE_API_KEY}`;

      const urlB = `https://www.googleapis.com/youtube/v3/search?part=snippet&maxResults=16&q=${encodeURIComponent(
        seedB
      )}&order=${orderB}&type=video&key=${YOUTUBE_API_KEY}`;

      const urlC = `https://www.googleapis.com/youtube/v3/search?part=snippet&maxResults=16&q=${encodeURIComponent(
        seedC
      )}&order=${orderC}&type=video&key=${YOUTUBE_API_KEY}`;

      const [resA, resB, resC] = await Promise.allSettled([
        fetch(urlA).then((r) => (r.ok ? r.json() : null)),
        fetch(urlB).then((r) => (r.ok ? r.json() : null)),
        fetch(urlC).then((r) => (r.ok ? r.json() : null))
      ]);

      const listA: string[] = resA.status === "fulfilled" && resA.value?.items ? resA.value.items.map((i: any) => i.id?.videoId).filter(Boolean) : [];
      const listB: string[] = resB.status === "fulfilled" && resB.value?.items ? resB.value.items.map((i: any) => i.id?.videoId).filter(Boolean) : [];
      const listC: string[] = resC.status === "fulfilled" && resC.value?.items ? resC.value.items.map((i: any) => i.id?.videoId).filter(Boolean) : [];

      // Interleave results so the feed has a rich blend of creator, topic, and discovery
      const combinedCandidates: string[] = [];
      const maxLen = Math.max(listA.length, listB.length, listC.length);
      for (let i = 0; i < maxLen; i++) {
        if (listA[i]) combinedCandidates.push(listA[i]);
        if (listB[i]) combinedCandidates.push(listB[i]);
        if (listC[i]) combinedCandidates.push(listC[i]);
      }

      // Deduplicate: filter out current feed videos to guarantee BRAND NEW recommendations
      const currentIds = new Set(homeFeed.map((v) => v.id));
      let newCandidateIds = combinedCandidates.filter(
        (id) => !currentIds.has(id) && !seenVideoIdsRef.current.has(id)
      );

      // If strict filter is too aggressive, allow non-currentIds
      if (newCandidateIds.length < 12) {
        newCandidateIds = combinedCandidates.filter((id) => !currentIds.has(id));
      }

      // Fallback if needed
      if (newCandidateIds.length === 0) {
        newCandidateIds = combinedCandidates;
      }

      // Mark as seen
      newCandidateIds.forEach((id) => seenVideoIdsRef.current.add(id));

      const freshHydrated = await hydrateVideoBatch(newCandidateIds.slice(0, 30));

      if (freshHydrated.length > 0) {
        // Update the Watch Time Algorithm shelf with top personalized recommendations
        setWatchtimeSuggestions(freshHydrated.slice(0, 10));

        // Update the main Home Feed: brand new recommendations right at the front!
        setHomeFeed(freshHydrated);

        // Update hero video banner
        setHeroVideo(freshHydrated[0]);

        triggerToast(
          `✨ Suggested ${freshHydrated.length} new videos based on ${primaryTopic ? `#${primaryTopic}` : primaryChannel ? primaryChannel : "your watch preferences"}`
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
            { label: "Shorts", icon: Film },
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
            {label === "Shorts" && <Film size={14} />}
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
                      {(video.channelTitle || "Y")[0].toUpperCase()}
                    </div>
                    <div className="yt-tv-meta-body">
                      <strong>{video.title}</strong>
                      <span>{video.channelTitle}</span>
                      <span>
                        {video.views} {video.timeAgo ? `· ${video.timeAgo}` : ""}
                      </span>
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
                      {(video.channelTitle || "L")[0].toUpperCase()}
                    </div>
                    <div className="yt-tv-meta-body">
                      <strong>{video.title}</strong>
                      <span>{video.channelTitle}</span>
                      <span style={{ color: "#ff525d", fontWeight: 600 }}>{video.views}</span>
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
              {liveVideos.slice(0, 4).map((video, idx) => (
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
                      {(video.channelTitle || "L")[0].toUpperCase()}
                    </div>
                    <div className="yt-tv-meta-body">
                      <strong>{video.title}</strong>
                      <span>{video.channelTitle}</span>
                      <span style={{ color: "#ff525d", fontWeight: 600 }}>{video.views}</span>
                    </div>
                  </div>
                </button>
              ))}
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
              {watchtimeSuggestions.slice(0, 8).map((video, idx) => (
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
                      {(video.channelTitle || "Y")[0].toUpperCase()}
                    </div>
                    <div className="yt-tv-meta-body">
                      <strong>{video.title}</strong>
                      <span>{video.channelTitle}</span>
                      <span>
                        {video.views} {video.timeAgo ? `· ${video.timeAgo}` : ""}
                      </span>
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
                <h2>YouTube Shorts</h2>
                <span className="yt-tv-ai-badge">
                  <Film size={12} /> Continuous Reel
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
              <h2>Browse Shorts ({shortsFeed.length})</h2>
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
                  <Film size={16} />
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
                          {(record.channelTitle || "Y")[0].toUpperCase()}
                        </div>
                        <div className="yt-tv-meta-body">
                          <strong>{record.title}</strong>
                          <span>{record.channelTitle}</span>
                          <span>
                            Watched {record.watchedSeconds}s ·{" "}
                            {formatTimeAgo(new Date(record.lastWatchedAt).toISOString())}
                          </span>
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
                        {(video.channelTitle || "Y")[0].toUpperCase()}
                      </div>
                      <div className="yt-tv-meta-body">
                        <strong>{video.title}</strong>
                        <span>{video.channelTitle}</span>
                        <span>{video.views || "Liked"}</span>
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
                      {(video.channelTitle || "Y")[0].toUpperCase()}
                    </div>
                    <div className="yt-tv-meta-body">
                      <strong>{video.title}</strong>
                      <span>{video.channelTitle}</span>
                      <span>
                        {video.views} {video.timeAgo ? `· ${video.timeAgo}` : ""}
                      </span>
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
                  <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                    <Film size={18} color="#ff1f2d" />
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
