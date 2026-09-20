import {
  Check,
  ChevronDown,
  ChevronUp,
  Clock3,
  Compass,
  Film,
  Gauge,
  Heart,
  History,
  Home,
  Library,
  ListVideo,
  Loader2,
  Maximize2,
  Minimize2,
  Music2,
  Pause,
  Play,
  PlaySquare,
  Radio,
  RotateCcw,
  RotateCw,
  Search,
  Settings,
  SkipBack,
  SkipForward,
  Sliders,
  Sparkles,
  Subtitles,
  ThumbsUp,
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
  badge?: string;
}

const fallbackImages = [
  "/downloads/wlpr/pexels-donaldtong94-55787.jpg",
  "/downloads/wlpr/pexels-danieljschwarz-34335198.jpg",
  "/downloads/wlpr/pexels-friededia-30649280.jpg",
  "/downloads/wlpr/pexels-eclipse-chasers-716719984-36620445.jpg"
];

export default function YouTubeTV() {
  const [selected, setSelected] = useState(0);
  const [activeNav, setActiveNav] = useState("Home");
  const [activeFormat, setActiveFormat] = useState("All");

  // Search
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<YtVideo[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  // Long Videos & Infinite Pagination
  const [recommendedVideos, setRecommendedVideos] = useState<YtVideo[]>([]);
  const [recommendedNextPageToken, setRecommendedNextPageToken] = useState<string>("");
  const [isLoadingMoreVideos, setIsLoadingMoreVideos] = useState(false);

  // Music & Shorts
  const [musicVideos, setMusicVideos] = useState<YtVideo[]>([]);
  const [shortsVideos, setShortsVideos] = useState<YtVideo[]>([]);
  const [shortsNextPageToken, setShortsNextPageToken] = useState<string>("");
  const [isLoadingMoreShorts, setIsLoadingMoreShorts] = useState(false);
  const [activeShortIndex, setActiveShortIndex] = useState(0);

  // Saved State: Liked & Watch History
  const [likedVideos, setLikedVideos] = useState<YtVideo[]>(() => {
    try {
      return JSON.parse(localStorage.getItem("aura_yt_liked") || "[]");
    } catch {
      return [];
    }
  });
  const [historyVideos, setHistoryVideos] = useState<YtVideo[]>(() => {
    try {
      return JSON.parse(localStorage.getItem("aura_yt_history") || "[]");
    } catch {
      return [];
    }
  });

  // AI Recommendation Engine State
  const [aiRecommendations, setAiRecommendations] = useState<YtVideo[]>([]);
  const [aiTopTopics, setAiTopTopics] = useState<string[]>([]);
  const [isAiLoading, setIsAiLoading] = useState(false);

  // Player State
  const [playingVideo, setPlayingVideo] = useState<YtVideo | null>(null);
  const [currentPlaylist, setCurrentPlaylist] = useState<YtVideo[]>([]);
  const [playingIndex, setPlayingIndex] = useState<number>(0);
  const [isMiniplayer, setIsMiniplayer] = useState<boolean>(false);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [autoplay, setAutoplay] = useState<boolean>(true);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // CC, Speed, Quality State
  const [ccEnabled, setCcEnabled] = useState<boolean>(false);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1);
  const [speedMenuOpen, setSpeedMenuOpen] = useState<boolean>(false);
  const [playbackQuality, setPlaybackQuality] = useState<string>("auto");
  const [qualityMenuOpen, setQualityMenuOpen] = useState<boolean>(false);

  // Auto-hide controls overlay
  const [showControls, setShowControls] = useState<boolean>(true);
  const hideControlsTimerRef = useRef<NodeJS.Timeout | null>(null);

  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const autoplayRef = useRef(autoplay);
  autoplayRef.current = autoplay;

  const currentPlaylistRef = useRef(currentPlaylist);
  currentPlaylistRef.current = currentPlaylist;

  const playingIndexRef = useRef(playingIndex);
  playingIndexRef.current = playingIndex;

  const toastTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const loadMoreVideosTriggerRef = useRef<HTMLDivElement | null>(null);
  const loadMoreShortsTriggerRef = useRef<HTMLDivElement | null>(null);

  // Helper: Trigger Toast Alert
  const triggerToast = (msg: string) => {
    setToastMessage(msg);
    if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    toastTimeoutRef.current = setTimeout(() => setToastMessage(null), 3000);
  };

  // Helper: Format view counts
  const formatViews = (cnt?: string | number) => {
    const num = Number(cnt) || 0;
    if (num >= 1_000_000_000) return (num / 1_000_000_000).toFixed(1) + "B views";
    if (num >= 1_000_000) return (num / 1_000_000).toFixed(1) + "M views";
    if (num >= 1_000) return (num / 1_000).toFixed(1) + "K views";
    return num ? num + " views" : "Popular";
  };

  // Auto-hide controls timer handler
  const resetControlsTimer = () => {
    setShowControls(true);
    if (hideControlsTimerRef.current) clearTimeout(hideControlsTimerRef.current);
    hideControlsTimerRef.current = setTimeout(() => {
      // Keep controls visible if a submenu is open
      if (!speedMenuOpen && !qualityMenuOpen) {
        setShowControls(false);
      }
    }, 4000);
  };

  useEffect(() => {
    if (playingVideo && !isMiniplayer) {
      resetControlsTimer();
    }
  }, [playingVideo, isMiniplayer, speedMenuOpen, qualityMenuOpen]);

  // Click outside listener for menus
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
  // YouTube AI Recommendation Engine
  // ---------------------------------------------------------------------------
  const runAiRecommendationEngine = async (history: YtVideo[], liked: YtVideo[]) => {
    setIsAiLoading(true);
    try {
      const stopWords = new Set([
        "the", "and", "a", "to", "of", "in", "for", "with", "on", "at", "from",
        "by", "an", "this", "that", "it", "is", "was", "how", "what", "why",
        "official", "video", "music", "hd", "4k", "full", "trailer", "episode",
        "remix", "audio", "season", "part", "live", "vs", "best", "new", "2024", "2025", "2026"
      ]);

      const termScores: Record<string, number> = {};

      const processItem = (video: YtVideo, weight: number) => {
        if (video.channelTitle) {
          const ch = video.channelTitle.trim().toLowerCase();
          termScores[ch] = (termScores[ch] || 0) + weight * 2.8;
        }
        const tokens = (video.title || "")
          .toLowerCase()
          .replace(/[^a-z0-9 ]/g, " ")
          .split(/\s+/);
        tokens.forEach((tok) => {
          if (tok.length > 3 && !stopWords.has(tok)) {
            termScores[tok] = (termScores[tok] || 0) + weight;
          }
        });
      };

      // Liked videos carry 2.5x importance
      liked.slice(0, 15).forEach((v) => processItem(v, 2.5));
      // History videos carry recency weighting
      history.slice(0, 20).forEach((v, idx) => {
        const recencyWeight = Math.max(0.6, 2.0 - idx * 0.08);
        processItem(v, recencyWeight);
      });

      const sortedTerms = Object.entries(termScores)
        .sort((a, b) => b[1] - a[1])
        .map((entry) => entry[0]);

      let topics: string[] = [];
      if (sortedTerms.length >= 2) {
        topics = sortedTerms.slice(0, 3);
      } else {
        topics = ["Deep Space Science", "Lo-Fi Beats Coding", "4K Ambient Nature"];
      }
      setAiTopTopics(topics);

      const query = topics.slice(0, 2).join(" ");
      const url = `https://www.googleapis.com/youtube/v3/search?part=snippet&maxResults=16&q=${encodeURIComponent(
        query
      )}&type=video&key=${YOUTUBE_API_KEY}`;
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        if (data && data.items) {
          const aiList: YtVideo[] = data.items.map((item: any) => ({
            id: item.id?.videoId || item.id,
            title: item.snippet?.title || "AI Recommended",
            channelTitle: item.snippet?.channelTitle || "Curated",
            thumbnail:
              item.snippet?.thumbnails?.high?.url ||
              item.snippet?.thumbnails?.medium?.url ||
              `https://img.youtube.com/vi/${item.id?.videoId}/hqdefault.jpg`,
            views: "98% AI Match",
            duration: "Curated for You",
            badge: "AI Pick"
          }));
          setAiRecommendations(aiList);
        }
      }
    } catch (err) {
      console.warn("AI recommendation engine error:", err);
    } finally {
      setIsAiLoading(false);
    }
  };

  // ---------------------------------------------------------------------------
  // YouTube Data API Fetching (Popular, Music, Shorts)
  // ---------------------------------------------------------------------------
  useEffect(() => {
    let isMounted = true;

    async function fetchPopular() {
      try {
        const url = `https://www.googleapis.com/youtube/v3/videos?part=snippet,contentDetails,statistics&chart=mostPopular&regionCode=US&maxResults=20&key=${YOUTUBE_API_KEY}`;
        const res = await fetch(url);
        if (!res.ok) return;
        const data = await res.json();
        if (data && data.items && isMounted) {
          const list: YtVideo[] = data.items.map((item: any) => ({
            id: item.id,
            title: item.snippet?.title || "Video",
            channelTitle: item.snippet?.channelTitle || "Creator",
            thumbnail:
              item.snippet?.thumbnails?.high?.url ||
              item.snippet?.thumbnails?.medium?.url ||
              `https://img.youtube.com/vi/${item.id}/hqdefault.jpg`,
            views: formatViews(item.statistics?.viewCount),
            duration: "4K · 14 min"
          }));
          setRecommendedVideos(list);
          if (data.nextPageToken) setRecommendedNextPageToken(data.nextPageToken);
        }
      } catch (err) {
        console.warn("YouTube API Popular fetch:", err);
      }
    }

    async function fetchMusic() {
      try {
        const url = `https://www.googleapis.com/youtube/v3/videos?part=snippet,statistics&chart=mostPopular&videoCategoryId=10&regionCode=US&maxResults=12&key=${YOUTUBE_API_KEY}`;
        const res = await fetch(url);
        if (!res.ok) return;
        const data = await res.json();
        if (data && data.items && isMounted) {
          const list: YtVideo[] = data.items.map((item: any) => ({
            id: item.id,
            title: item.snippet?.title || "Music Video",
            channelTitle: item.snippet?.channelTitle || "Artist",
            thumbnail:
              item.snippet?.thumbnails?.high?.url ||
              item.snippet?.thumbnails?.medium?.url ||
              `https://img.youtube.com/vi/${item.id}/hqdefault.jpg`,
            views: formatViews(item.statistics?.viewCount),
            duration: "Official Audio"
          }));
          setMusicVideos(list);
        }
      } catch (err) {
        console.warn("YouTube API Music fetch:", err);
      }
    }

    async function fetchShorts() {
      try {
        const url = `https://www.googleapis.com/youtube/v3/search?part=snippet&maxResults=20&q=shorts&type=video&videoDuration=short&key=${YOUTUBE_API_KEY}`;
        const res = await fetch(url);
        if (!res.ok) return;
        const data = await res.json();
        if (data && data.items && isMounted) {
          const list: YtVideo[] = data.items.map((item: any) => ({
            id: item.id?.videoId || item.id,
            title: item.snippet?.title || "Short",
            channelTitle: item.snippet?.channelTitle || "Creator",
            thumbnail:
              item.snippet?.thumbnails?.high?.url ||
              item.snippet?.thumbnails?.medium?.url ||
              `https://img.youtube.com/vi/${item.id?.videoId}/hqdefault.jpg`,
            views: "1.4M views",
            badge: "Shorts"
          }));
          setShortsVideos(list);
          if (data.nextPageToken) setShortsNextPageToken(data.nextPageToken);
        }
      } catch (err) {
        console.warn("YouTube API Shorts fetch:", err);
      }
    }

    fetchPopular();
    fetchMusic();
    fetchShorts();
    runAiRecommendationEngine(historyVideos, likedVideos);

    return () => {
      isMounted = false;
    };
  }, []);

  // ---------------------------------------------------------------------------
  // Infinite Load: Fetch More 20 Long Videos
  // ---------------------------------------------------------------------------
  const fetchMoreVideos = async (): Promise<YtVideo[]> => {
    if (!recommendedNextPageToken || isLoadingMoreVideos) return [];
    setIsLoadingMoreVideos(true);
    try {
      const url = `https://www.googleapis.com/youtube/v3/videos?part=snippet,contentDetails,statistics&chart=mostPopular&regionCode=US&maxResults=20&pageToken=${recommendedNextPageToken}&key=${YOUTUBE_API_KEY}`;
      const res = await fetch(url);
      if (!res.ok) return [];
      const data = await res.json();
      if (data && data.items) {
        const nextList: YtVideo[] = data.items.map((item: any) => ({
          id: item.id,
          title: item.snippet?.title || "Video",
          channelTitle: item.snippet?.channelTitle || "Creator",
          thumbnail:
            item.snippet?.thumbnails?.high?.url ||
            item.snippet?.thumbnails?.medium?.url ||
            `https://img.youtube.com/vi/${item.id}/hqdefault.jpg`,
          views: formatViews(item.statistics?.viewCount),
          duration: "4K · 18 min"
        }));
        setRecommendedVideos((prev) => [...prev, ...nextList]);
        setRecommendedNextPageToken(data.nextPageToken || "");
        triggerToast(`Loaded +${nextList.length} more videos`);
        return nextList;
      }
    } catch (err) {
      console.warn("Fetch more videos error:", err);
    } finally {
      setIsLoadingMoreVideos(false);
    }
    return [];
  };

  // ---------------------------------------------------------------------------
  // Infinite Load: Fetch More 20 Shorts
  // ---------------------------------------------------------------------------
  const fetchMoreShorts = async (): Promise<YtVideo[]> => {
    if (!shortsNextPageToken || isLoadingMoreShorts) return [];
    setIsLoadingMoreShorts(true);
    try {
      const url = `https://www.googleapis.com/youtube/v3/search?part=snippet&maxResults=20&q=shorts&type=video&videoDuration=short&pageToken=${shortsNextPageToken}&key=${YOUTUBE_API_KEY}`;
      const res = await fetch(url);
      if (!res.ok) return [];
      const data = await res.json();
      if (data && data.items) {
        const nextList: YtVideo[] = data.items.map((item: any) => ({
          id: item.id?.videoId || item.id,
          title: item.snippet?.title || "Short",
          channelTitle: item.snippet?.channelTitle || "Creator",
          thumbnail:
            item.snippet?.thumbnails?.high?.url ||
            item.snippet?.thumbnails?.medium?.url ||
            `https://img.youtube.com/vi/${item.id?.videoId}/hqdefault.jpg`,
          views: "2.1M views",
          badge: "Shorts"
        }));
        setShortsVideos((prev) => [...prev, ...nextList]);
        setShortsNextPageToken(data.nextPageToken || "");
        triggerToast(`Loaded +${nextList.length} more Shorts`);
        return nextList;
      }
    } catch (err) {
      console.warn("Fetch more shorts error:", err);
    } finally {
      setIsLoadingMoreShorts(false);
    }
    return [];
  };

  // Intersection Observers for automatic infinite scroll
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && recommendedNextPageToken && !isLoadingMoreVideos) {
          fetchMoreVideos();
        }
      },
      { rootMargin: "300px" }
    );

    if (loadMoreVideosTriggerRef.current) {
      observer.observe(loadMoreVideosTriggerRef.current);
    }
    return () => observer.disconnect();
  }, [recommendedNextPageToken, isLoadingMoreVideos]);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && shortsNextPageToken && !isLoadingMoreShorts) {
          fetchMoreShorts();
        }
      },
      { rootMargin: "300px" }
    );

    if (loadMoreShortsTriggerRef.current) {
      observer.observe(loadMoreShortsTriggerRef.current);
    }
    return () => observer.disconnect();
  }, [shortsNextPageToken, isLoadingMoreShorts]);

  // ---------------------------------------------------------------------------
  // Player Commands & IFrame Messaging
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
    resetControlsTimer();
  };

  const handleSeek = (deltaSeconds: number) => {
    const nextTime = Math.max(0, currentTime + deltaSeconds);
    setCurrentTime(nextTime);
    sendPlayerCommand("seekTo", [nextTime, true]);
    triggerToast(deltaSeconds > 0 ? `+${deltaSeconds}s` : `${deltaSeconds}s`);
    resetControlsTimer();
  };

  // Toggle CC (Closed Captions)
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
    resetControlsTimer();
  };

  // Playback Speed Handler
  const handleSpeedSelect = (speed: number) => {
    setPlaybackSpeed(speed);
    setSpeedMenuOpen(false);
    sendPlayerCommand("setPlaybackRate", [speed]);
    triggerToast(`Playback Speed: ${speed}x`);
    resetControlsTimer();
  };

  // Playback Quality Handler
  const handleQualitySelect = (quality: string, label: string) => {
    setPlaybackQuality(quality);
    setQualityMenuOpen(false);
    sendPlayerCommand("setPlaybackQuality", [quality]);
    sendPlayerCommand("setPlaybackQualityRange", [quality, quality]);
    triggerToast(`Quality: ${label}`);
    resetControlsTimer();
  };

  const playVideo = (video: YtVideo, playlist?: YtVideo[]) => {
    const list = playlist && playlist.length > 0 ? playlist : recommendedVideos;
    const idx = list.findIndex((v) => v.id === video.id);

    setPlayingVideo(video);
    setCurrentPlaylist(list);
    setPlayingIndex(idx >= 0 ? idx : 0);
    setCurrentTime(0);
    setIsPlaying(true);
    resetControlsTimer();

    // Add to Watch History & update AI profile
    const nextHistory = [video, ...historyVideos.filter((v) => v.id !== video.id)].slice(0, 40);
    setHistoryVideos(nextHistory);
    try {
      localStorage.setItem("aura_yt_history", JSON.stringify(nextHistory));
    } catch {}

    // Refresh AI recommendation affinities
    runAiRecommendationEngine(nextHistory, likedVideos);
  };

  const playNextVideo = () => {
    const list = currentPlaylistRef.current;
    const idx = playingIndexRef.current;
    if (!list || list.length === 0) return;

    const nextIdx = idx + 1;
    if (nextIdx < list.length) {
      setPlayingIndex(nextIdx);
      setPlayingVideo(list[nextIdx]);
      setCurrentTime(0);
      setIsPlaying(true);
      resetControlsTimer();

      // If near end of playlist, fetch next 20 videos
      if (nextIdx >= list.length - 3 && recommendedNextPageToken) {
        fetchMoreVideos();
      }
    } else if (recommendedNextPageToken) {
      fetchMoreVideos().then((newItems) => {
        if (newItems && newItems.length > 0) {
          setPlayingIndex(nextIdx);
          setPlayingVideo(newItems[0]);
          setCurrentTime(0);
          setIsPlaying(true);
          resetControlsTimer();
        }
      });
    } else {
      // Loop back to start
      setPlayingIndex(0);
      setPlayingVideo(list[0]);
      setCurrentTime(0);
      setIsPlaying(true);
      resetControlsTimer();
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
    setPlayingIndex(prevIdx);
    setPlayingVideo(list[prevIdx]);
    setCurrentTime(0);
    setIsPlaying(true);
    resetControlsTimer();
  };

  // Autoplay and message listener from YouTube Embed
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      try {
        const data = typeof event.data === "string" ? JSON.parse(event.data) : event.data;
        if (data && data.event === "onStateChange") {
          // YT.PlayerState: 1 = PLAYING, 2 = PAUSED, 0 = ENDED
          if (data.info === 1) setIsPlaying(true);
          if (data.info === 2) setIsPlaying(false);
          if (data.info === 0) {
            // Autoplay next video when current video completes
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

  // Timer increment while playing for accurate -10s / +10s
  useEffect(() => {
    if (!isPlaying || !playingVideo) return;
    const timer = setInterval(() => {
      setCurrentTime((t) => t + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [isPlaying, playingVideo]);

  // Keyboard / TV Remote Navigation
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
  }, [playingVideo, isMiniplayer, searchOpen, isPlaying, currentTime, ccEnabled, speedMenuOpen, qualityMenuOpen]);

  // Toggle Like / Bookmark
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
    runAiRecommendationEngine(historyVideos, nextLiked);
    resetControlsTimer();
  };

  // Search Handler
  const handleSearchSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!searchQuery.trim()) return;

    setIsSearching(true);
    try {
      const url = `https://www.googleapis.com/youtube/v3/search?part=snippet&maxResults=24&q=${encodeURIComponent(
        searchQuery
      )}&type=video&key=${YOUTUBE_API_KEY}`;
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        if (data && data.items) {
          const list: YtVideo[] = data.items.map((item: any) => ({
            id: item.id?.videoId || item.id,
            title: item.snippet?.title || "Search Result",
            channelTitle: item.snippet?.channelTitle || "Channel",
            thumbnail:
              item.snippet?.thumbnails?.high?.url ||
              item.snippet?.thumbnails?.medium?.url ||
              `https://img.youtube.com/vi/${item.id?.videoId}/hqdefault.jpg`,
            views: "YouTube Result",
            duration: "HD"
          }));
          setSearchResults(list);
          setActiveNav("Search");
        }
      }
    } catch (err) {
      console.warn("Search error:", err);
    } finally {
      setIsSearching(false);
    }
  };

  // Hero Video Selection
  const heroVideo: YtVideo =
    recommendedVideos[selected % Math.max(1, recommendedVideos.length)] || {
      id: "aqz-KE-bpKQ",
      title: "Stories worth staying for.",
      channelTitle: "YouTube Originals · Featured",
      thumbnail: fallbackImages[0]
    };

  const heroImage = heroVideo.thumbnail || fallbackImages[selected % fallbackImages.length];

  return (
    <main
      className="yt-tv-page"
      style={{ minHeight: "100vh", backgroundColor: "#090909", color: "#fff" }}
    >
      {/* Toast Notification Alert */}
      {toastMessage && (
        <div className="yt-tv-toast-alert">
          <Sparkles size={14} color="#ff1f2d" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Top Bar */}
      <header className="yt-tv-topbar">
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

        <nav className="yt-tv-nav">
          {[
            { label: "Home", icon: Home },
            { label: "Shorts", icon: Film },
            { label: "Explore", icon: Compass },
            { label: "Subscriptions", icon: PlaySquare },
            { label: "Library", icon: Library }
          ].map(({ label, icon: Icon }) => (
            <button
              key={label}
              className={activeNav === label ? "is-active" : ""}
              type="button"
              onClick={() => {
                setActiveNav(label);
                if (label === "Home") setSearchResults([]);
              }}
            >
              <Icon size={17} />
              {label}
            </button>
          ))}
        </nav>

        <div className="yt-tv-actions">
          <button
            type="button"
            onClick={() => setSearchOpen((open) => !open)}
            aria-label="Search"
          >
            <Search size={20} />
          </button>
          <button
            type="button"
            aria-label="Settings"
            onClick={() =>
              alert("YouTube Data API v3 Active. Key: AIzaSyAzYaKi9EuCEilolzQfWwr9hu5JRfAcJfQ")
            }
          >
            <Settings size={19} />
          </button>
          <button type="button" aria-label="Account">
            <UserCircle size={22} />
          </button>
        </div>
      </header>

      {/* Instant Search Bar */}
      {searchOpen && (
        <form className="yt-tv-search" onSubmit={handleSearchSubmit}>
          <Search size={17} />
          <input
            autoFocus
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search YouTube (Press Enter)..."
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

      {/* Left Dock Rail */}
      <aside className="yt-tv-rail">
        <button
          className={activeNav === "Home" ? "is-active" : ""}
          type="button"
          onClick={() => {
            setActiveNav("Home");
            setSearchResults([]);
          }}
        >
          <Home size={18} />
          <span>Home</span>
        </button>
        <button
          className={activeNav === "Shorts" ? "is-active" : ""}
          type="button"
          onClick={() => setActiveNav("Shorts")}
        >
          <Film size={18} />
          <span>Shorts</span>
        </button>
        <button
          className={activeNav === "History" ? "is-active" : ""}
          type="button"
          onClick={() => setActiveNav("History")}
        >
          <History size={18} />
          <span>History</span>
        </button>
        <button
          className={activeNav === "Liked" ? "is-active" : ""}
          type="button"
          onClick={() => setActiveNav("Liked")}
        >
          <ThumbsUp size={18} />
          <span>Liked</span>
        </button>
        <button
          className={activeNav === "Library" ? "is-active" : ""}
          type="button"
          onClick={() => setActiveNav("Library")}
        >
          <Library size={18} />
          <span>Library</span>
        </button>
        <div className="yt-tv-rail-rule" />
        <span className="yt-tv-rail-label">You</span>
        <button type="button" onClick={() => (window.location.href = "/tv")}>
          <Wifi size={18} />
          <span>Living Room</span>
        </button>
      </aside>

      {/* Hero Billboard (Home tab only) */}
      {activeNav === "Home" && (
        <section
          className="yt-tv-hero"
          style={{
            backgroundImage: `linear-gradient(90deg, rgba(0,0,0,.92), rgba(0,0,0,.55) 42%, rgba(0,0,0,.1)), linear-gradient(0deg, #090909 0%, transparent 45%), url("${heroImage}")`
          }}
        >
          <div className="yt-tv-hero-copy">
            <span className="yt-tv-kicker">
              {heroVideo.channelTitle || "YouTube Originals · Featured"}
            </span>
            <h1>{heroVideo.title || "Stories worth staying for."}</h1>
            <p>
              Smart recommendation engine, compact Shorts, infinite load, and full PiP miniplayer.
            </p>
            <div className="yt-tv-hero-actions">
              <button
                className="yt-tv-watch"
                type="button"
                onClick={() => playVideo(heroVideo, recommendedVideos)}
              >
                <Play size={16} fill="currentColor" /> Watch now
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

      {/* Format Filter Bar */}
      <div className="yt-tv-format-row" aria-label="YouTube formats">
        {[
          { label: "All", icon: ListVideo },
          { label: "AI Picks", icon: Sparkles },
          { label: "Shorts", icon: Film },
          { label: "Long videos", icon: Clock3 },
          { label: "Live", icon: Radio },
          { label: "Music", icon: Music2 }
        ].map(({ label, icon: Icon }) => (
          <button
            key={label}
            className={activeFormat === label ? "is-active" : ""}
            type="button"
            onClick={() => {
              setActiveFormat(label);
              if (label === "Shorts") setActiveNav("Shorts");
            }}
          >
            <Icon size={15} />
            {label}
          </button>
        ))}
      </div>

      {/* Dynamic Content Rails */}
      <div className="yt-tv-content">
        {/* Search Results */}
        {searchResults.length > 0 && (
          <section className="yt-tv-section">
            <div className="yt-tv-section-head">
              <h2>
                Search Results for "{searchQuery}" ({searchResults.length} videos)
              </h2>
              <button
                type="button"
                onClick={() => setSearchResults([])}
              >
                Clear <span>✕</span>
              </button>
            </div>
            <div className="yt-tv-card-row">
              {searchResults.map((video) => (
                <button
                  key={video.id}
                  type="button"
                  className="yt-tv-card"
                  onClick={() => playVideo(video, searchResults)}
                >
                  <div
                    className="yt-tv-thumb"
                    style={{ backgroundImage: `url("${video.thumbnail}")` }}
                  >
                    <span className="yt-tv-thumb-play">
                      <Play size={15} fill="currentColor" />
                    </span>
                  </div>
                  <strong>{video.title}</strong>
                  <span>
                    {video.channelTitle} · {video.duration || "HD"}
                  </span>
                </button>
              ))}
            </div>
            <div className="yt-tv-divider" />
          </section>
        )}

        {/* ============================================================= */}
        {/* DEDICATED SHORTS PAGE                                         */}
        {/* ============================================================= */}
        {activeNav === "Shorts" && (
          <section className="yt-tv-section">
            <div className="yt-tv-section-head">
              <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                <h2>YouTube Shorts Feed</h2>
                <span className="yt-tv-ai-badge">
                  <Film size={12} /> Infinite Reel
                </span>
              </div>
              <div style={{ display: "flex", gap: "10px" }}>
                <button
                  type="button"
                  className="yt-tv-ctrl-btn"
                  onClick={() =>
                    setActiveShortIndex((prev) => (prev > 0 ? prev - 1 : shortsVideos.length - 1))
                  }
                >
                  <ChevronUp size={16} /> Previous
                </button>
                <button
                  type="button"
                  className="yt-tv-ctrl-btn primary"
                  onClick={() => {
                    const next = activeShortIndex + 1;
                    if (next >= shortsVideos.length - 2 && shortsNextPageToken) {
                      fetchMoreShorts();
                    }
                    setActiveShortIndex(next < shortsVideos.length ? next : 0);
                  }}
                >
                  <ChevronDown size={16} /> Next Short
                </button>
              </div>
            </div>

            {/* Immersive Dedicated Shorts Reel Player */}
            {shortsVideos.length > 0 && (
              <div className="yt-tv-shorts-reel-container">
                <div className="yt-tv-shorts-reel-card">
                  <iframe
                    key={shortsVideos[activeShortIndex]?.id}
                    src={`https://www.youtube-nocookie.com/embed/${shortsVideos[activeShortIndex]?.id}?autoplay=1&enablejsapi=1&loop=1&playlist=${shortsVideos[activeShortIndex]?.id}&rel=0`}
                    title={shortsVideos[activeShortIndex]?.title}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    style={{ width: "100%", height: "100%", border: "none" }}
                  />
                  {/* Short Reel Overlay Info */}
                  <div
                    style={{
                      position: "absolute",
                      bottom: 0,
                      left: 0,
                      right: 0,
                      padding: "16px 20px",
                      background: "linear-gradient(0deg, rgba(0,0,0,0.9) 0%, transparent 100%)",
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
                      {shortsVideos[activeShortIndex]?.title}
                    </h3>
                    <p style={{ margin: 0, fontSize: "12px", color: "rgba(255,255,255,0.7)" }}>
                      {shortsVideos[activeShortIndex]?.channelTitle} ·{" "}
                      {shortsVideos[activeShortIndex]?.views}
                    </p>
                  </div>
                </div>

                {/* Reel Controls Cluster */}
                <div style={{ display: "flex", gap: "12px", alignItems: "center" }}>
                  <button
                    type="button"
                    className="yt-tv-ctrl-btn"
                    onClick={() => toggleLike(shortsVideos[activeShortIndex])}
                  >
                    <Heart size={15} color="#ff3b47" fill={likedVideos.some(v => v.id === shortsVideos[activeShortIndex]?.id) ? "#ff3b47" : "none"} /> Like
                  </button>
                  <button
                    type="button"
                    className="yt-tv-ctrl-btn"
                    onClick={() => {
                      playVideo(shortsVideos[activeShortIndex], shortsVideos);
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
                      if (next >= shortsVideos.length - 2 && shortsNextPageToken) {
                        fetchMoreShorts();
                      }
                      setActiveShortIndex(next < shortsVideos.length ? next : 0);
                    }}
                  >
                    Next Short <ChevronDown size={15} />
                  </button>
                </div>
              </div>
            )}

            <div className="yt-tv-divider" />

            {/* Grid of All Shorts with Infinite Scroll */}
            <div className="yt-tv-section-head">
              <h2>More Shorts ({shortsVideos.length})</h2>
              <span>Click any to watch in reel</span>
            </div>
            <div className="yt-tv-short-row" style={{ flexWrap: "wrap", overflow: "visible" }}>
              {shortsVideos.map((short, idx) => (
                <button
                  key={short.id + idx}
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
                    {short.channelTitle} · {short.views || "1.4M views"}
                  </small>
                </button>
              ))}
            </div>

            {/* Load More 20 Shorts Button */}
            {shortsNextPageToken && (
              <button
                type="button"
                className="yt-tv-load-more"
                onClick={fetchMoreShorts}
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
        {/* AI ALGORITHM FOR HOME RECOMMENDATIONS                         */}
        {/* ============================================================= */}
        {activeNav === "Home" && (activeFormat === "All" || activeFormat === "AI Picks") && (
          <section className="yt-tv-section">
            <div className="yt-tv-section-head">
              <div style={{ display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
                <span className="yt-tv-ai-badge">
                  <Sparkles size={13} /> AI Algorithm For You
                </span>
                <h2>Curated Recommendations</h2>
                {aiTopTopics.map((topic) => (
                  <span key={topic} className="yt-tv-ai-tag">
                    #{topic}
                  </span>
                ))}
              </div>
              <button
                type="button"
                onClick={() => runAiRecommendationEngine(historyVideos, likedVideos)}
              >
                Refresh AI <span>↻</span>
              </button>
            </div>
            <div className="yt-tv-card-row">
              {(aiRecommendations.length > 0 ? aiRecommendations.slice(0, 8) : recommendedVideos.slice(0, 8)).map(
                (video, idx) => (
                  <button
                    key={video.id + idx}
                    type="button"
                    className="yt-tv-card"
                    onClick={() => playVideo(video, aiRecommendations.length ? aiRecommendations : recommendedVideos)}
                  >
                    <div
                      className="yt-tv-thumb"
                      style={{ backgroundImage: `url("${video.thumbnail}")` }}
                    >
                      <span className="yt-tv-thumb-play">
                        <Play size={15} fill="currentColor" />
                      </span>
                    </div>
                    <strong>{video.title}</strong>
                    <span>
                      {video.channelTitle} · {video.views || "98% Match"}
                    </span>
                  </button>
                )
              )}
            </div>
            <div className="yt-tv-divider" />
          </section>
        )}

        {/* History Rail */}
        {activeNav === "History" && (
          <section className="yt-tv-section">
            <div className="yt-tv-section-head">
              <h2>Watch History</h2>
              <button
                type="button"
                onClick={() => {
                  setHistoryVideos([]);
                  localStorage.removeItem("aura_yt_history");
                }}
              >
                Clear All
              </button>
            </div>
            {historyVideos.length === 0 ? (
              <p style={{ color: "rgba(255,255,255,0.4)", padding: "20px 0" }}>
                No watch history yet. Start watching videos!
              </p>
            ) : (
              <div className="yt-tv-card-row">
                {historyVideos.map((video) => (
                  <button
                    key={video.id}
                    type="button"
                    className="yt-tv-card"
                    onClick={() => playVideo(video, historyVideos)}
                  >
                    <div
                      className="yt-tv-thumb"
                      style={{ backgroundImage: `url("${video.thumbnail}")` }}
                    >
                      <span className="yt-tv-thumb-play">
                        <Play size={15} fill="currentColor" />
                      </span>
                      <span className="yt-tv-watch-line" />
                    </div>
                    <strong>{video.title}</strong>
                    <span>{video.channelTitle} · Watched</span>
                  </button>
                ))}
              </div>
            )}
            <div className="yt-tv-divider" />
          </section>
        )}

        {/* Liked Videos Rail */}
        {activeNav === "Liked" && (
          <section className="yt-tv-section">
            <div className="yt-tv-section-head">
              <h2>Liked Videos ({likedVideos.length})</h2>
            </div>
            {likedVideos.length === 0 ? (
              <p style={{ color: "rgba(255,255,255,0.4)", padding: "20px 0" }}>
                No liked videos yet. Click + Save or Like while watching!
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
                        <Play size={15} fill="currentColor" />
                      </span>
                    </div>
                    <strong>{video.title}</strong>
                    <span>{video.channelTitle} · Liked</span>
                  </button>
                ))}
              </div>
            )}
            <div className="yt-tv-divider" />
          </section>
        )}

        {/* Recommended Row (Long Videos with Infinite Load) */}
        {(activeNav === "Home" || activeNav === "Explore") &&
          (activeFormat === "All" || activeFormat === "Long videos") && (
            <section className="yt-tv-section">
              <div className="yt-tv-section-head">
                <h2>Recommended Videos</h2>
                <button type="button" onClick={() => setSelected((s) => s + 1)}>
                  Next <span>›</span>
                </button>
              </div>
              <div className="yt-tv-card-row">
                {recommendedVideos.map((video, idx) => (
                  <button
                    key={video.id + idx}
                    type="button"
                    className={`yt-tv-card ${selected === idx ? "is-selected" : ""}`}
                    onClick={() => {
                      setSelected(idx);
                      playVideo(video, recommendedVideos);
                    }}
                  >
                    <div
                      className="yt-tv-thumb"
                      style={{ backgroundImage: `url("${video.thumbnail}")` }}
                    >
                      <span className="yt-tv-thumb-play">
                        <Play size={15} fill="currentColor" />
                      </span>
                      {idx === 1 && <span className="yt-tv-watch-line" />}
                    </div>
                    <strong>{video.title}</strong>
                    <span>
                      {video.channelTitle} · {video.views || "14 min"}
                    </span>
                  </button>
                ))}
              </div>

              {/* Load More 20 Long Videos Button */}
              {recommendedNextPageToken && (
                <button
                  type="button"
                  className="yt-tv-load-more"
                  onClick={fetchMoreVideos}
                  disabled={isLoadingMoreVideos}
                >
                  {isLoadingMoreVideos ? (
                    <Loader2 className="animate-spin" size={16} />
                  ) : (
                    <Play size={15} />
                  )}
                  <span>{isLoadingMoreVideos ? "Loading..." : "Load 20 More Videos"}</span>
                </button>
              )}
              <div ref={loadMoreVideosTriggerRef} style={{ height: "1px" }} />
              <div className="yt-tv-divider" />
            </section>
          )}

        {/* Compact Proportional Shorts Section on Home */}
        {activeNav === "Home" && (activeFormat === "All" || activeFormat === "Shorts") && (
          <section className="yt-tv-section yt-tv-shorts-section">
            <div className="yt-tv-section-head">
              <h2>Shorts</h2>
              <button type="button" onClick={() => setActiveNav("Shorts")}>
                See all <span>›</span>
              </button>
            </div>
            <div className="yt-tv-short-row">
              {shortsVideos.map((short, idx) => (
                <button
                  key={short.id + idx}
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
                  <small>{short.views || "1.2M views"}</small>
                </button>
              ))}
            </div>
            <div className="yt-tv-divider" />
          </section>
        )}

        {/* Music for your evening */}
        {(activeFormat === "All" || activeFormat === "Music") && (
          <section className="yt-tv-section">
            <div className="yt-tv-section-head">
              <h2>Music for your evening</h2>
              <button type="button">
                See all <span>›</span>
              </button>
            </div>
            <div className="yt-tv-card-row">
              {(musicVideos.length > 0
                ? musicVideos
                : [
                    {
                      id: "m1",
                      title: "Ambient India",
                      channelTitle: "Acoustic",
                      thumbnail: fallbackImages[2]
                    },
                    {
                      id: "m2",
                      title: "Acoustic mornings",
                      channelTitle: "Radio",
                      thumbnail: fallbackImages[3]
                    },
                    {
                      id: "m3",
                      title: "Late night radio",
                      channelTitle: "Live",
                      thumbnail: fallbackImages[0]
                    },
                    {
                      id: "m4",
                      title: "Golden hour mix",
                      channelTitle: "Beats",
                      thumbnail: fallbackImages[1]
                    }
                  ]
              ).map((video) => (
                <button
                  key={video.id}
                  type="button"
                  className="yt-tv-card"
                  onClick={() => playVideo(video, musicVideos)}
                >
                  <div
                    className="yt-tv-thumb"
                    style={{ backgroundImage: `url("${video.thumbnail}")` }}
                  >
                    <span className="yt-tv-thumb-play">
                      <Play size={15} fill="currentColor" />
                    </span>
                  </div>
                  <strong>{video.title}</strong>
                  <span>{video.channelTitle} · 4K Music</span>
                </button>
              ))}
            </div>
            <div className="yt-tv-divider" />
          </section>
        )}
      </div>

      {/* Footer */}
      <footer className="yt-tv-footer">
        <span>Signed in as pranav · YouTube Data API v3 Active</span>
        <span>Shortcuts: Space (Play/Pause) · M (Miniplayer) · C (CC) · ←/→ (±10s) · N/P (Next/Prev)</span>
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
              onMouseMove={resetControlsTimer}
              onClick={resetControlsTimer}
              style={{
                position: "fixed",
                inset: 0,
                zIndex: 9999,
                backgroundColor: "#000",
                display: "flex",
                flexDirection: "column"
              }}
            >
              {/* Top Player HUD (Auto-Hides smoothly) */}
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  padding: "18px 32px",
                  background: "linear-gradient(180deg, rgba(0,0,0,0.9) 0%, transparent 100%)",
                  position: "absolute",
                  top: 0,
                  left: 0,
                  right: 0,
                  zIndex: 20,
                  opacity: showControls ? 1 : 0,
                  pointerEvents: showControls ? "auto" : "none",
                  transition: "opacity 300ms ease"
                }}
              >
                <div>
                  <h2 style={{ fontSize: "18px", fontWeight: 600, color: "#fff", margin: 0 }}>
                    {playingVideo.title}
                  </h2>
                  <span style={{ fontSize: "12px", color: "rgba(255,255,255,0.6)" }}>
                    {playingVideo.channelTitle} · Track {playingIndex + 1} of{" "}
                    {currentPlaylist.length || 1}
                  </span>
                </div>

                <div className="yt-tv-player-cluster">
                  {/* Like Button in Top HUD */}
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
                    onClick={() => setPlayingVideo(null)}
                  >
                    <X size={15} /> Close (Esc)
                  </button>
                </div>
              </div>

              {/* YouTube Embed (Native controls at bottom 0-48px are completely unobstructed!) */}
              <iframe
                ref={iframeRef}
                src={`https://www.youtube-nocookie.com/embed/${playingVideo.id}?autoplay=1&enablejsapi=1&rel=0&modestbranding=1${ccEnabled ? "&cc_load_policy=1" : ""}`}
                title={playingVideo.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                allowFullScreen
                style={{ width: "100%", height: "100%", border: "none" }}
              />

              {/* Elevated TV Playback Controls Bar (bottom: 88px, completely clear of native 0-48px bar) */}
              <div
                className="yt-tv-player-bar-elevated"
                style={{
                  opacity: showControls ? 1 : 0,
                  pointerEvents: showControls ? "auto" : "none",
                  transform: showControls
                    ? "translateX(-50%) translateY(0)"
                    : "translateX(-50%) translateY(16px)"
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
                      resetControlsTimer();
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
                      resetControlsTimer();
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
