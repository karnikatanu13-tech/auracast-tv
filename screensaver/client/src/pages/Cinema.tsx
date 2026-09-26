import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import PlayerControls, { type QualityOption } from "../components/PlayerControls";
import { castMedia, castSupported } from "../lib/cast";
import { csInstallRepo, csSearch, isAndroid } from "../lib/cloudstream";
import { ottOpen } from "../lib/ott";
import { catalog, getCineMeta, type CineMeta } from "../lib/cinemeta";
import {
  loadSearchHistory,
  loadWatched,
  removeWatched,
  saveSearchHistory,
  saveWatched,
  subFileToTrack,
  subUrlToTrack,
  type SubTrack,
  type WatchedEntry,
} from "../lib/subtitles";
import { ytApiFetch } from "../lib/ytApi";
import {
  downloadToOffline,
  estimateOfflineUsage,
  idbDelete,
  idbGetUrl,
  loadOffline,
  type OfflineEntry,
} from "../lib/downloads";
import {
  findFreeCopy,
  getIaDetails,
  getIaFiles,
  listPopularIa,
  listPopularSeries,
  listRecentIa,
  loadContinueWatching,
  removeContinueEntry,
  saveContinueEntry,
  searchIa,
  searchSeries,
  type ContinueEntry,
  type IaItem,
} from "../lib/internetArchive";
import { navigate } from "../lib/navigate";
import {
  BUILT_IN_INSTALLS,
  WEB_PROVIDERS,
  bootstrapCuratedRepos,
  installRepoFromUrl,
  loadCustomRepos,
  loadDisabledPlugins,
  loadEnabledProviders,
  loadPrefs,
  pluginKey,
  removeCustomRepo,
  saveEnabledProviders,
  savePrefs,
  setPluginDisabled,
  type CustomRepo,
  type PlaybackPrefs,
} from "../lib/providers";

type Mode = "browse" | "details" | "watch" | "extensions";
type Tab = "discover" | "movies" | "series" | "youtube" | "dailymotion" | "peertube";

interface StreamResult {
  id: string;
  title: string;
  channel: string;
  thumb: string;
  duration: string;
  embed: string;
  provider: "Dailymotion" | "PeerTube";
}

interface YtResult {
  id: string;
  title: string;
  channel: string;
  thumb: string;
  duration: string;
  minutes: number;
  live: boolean;
}

interface ResolvedStream {
  key: string;
  title: string;
  meta: string;
  badge: string;
  badgeClass: string;
  play: () => void;
}

const TABS: [Tab, string][] = [
  ["discover", "Discover"],
  ["movies", "Movies · Archive"],
  ["series", "Series · Archive"],
  ["youtube", "YouTube"],
  ["dailymotion", "Dailymotion"],
  ["peertube", "PeerTube"],
];

function parseDuration(iso: string): { text: string; minutes: number } {
  const m = /PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/.exec(iso || "");
  if (!m) return { text: "", minutes: 0 };
  const h = Number(m[1] || 0);
  const min = Number(m[2] || 0);
  const s = Number(m[3] || 0);
  const total = h * 60 + min + s / 60;
  const text = h > 0 ? `${h}:${String(min).padStart(2, "0")}:${String(s).padStart(2, "0")}` : `${min}:${String(s).padStart(2, "0")}`;
  return { text, minutes: total };
}

function clockOf(secs: number): string {
  return `${Math.floor(secs / 3600)}:${String(Math.floor((secs % 3600) / 60)).padStart(2, "0")}:${String(secs % 60).padStart(2, "0")}`;
}

// Request dedupe for provider reads whose payloads are effectively immutable
// within a session (catalog top rows, Archive metadata/files). Collapses the
// duplicate in-flight requests the page used to fire on every tab switch and
// lets a second visit to the same title skip the network entirely.
const CACHE_TTL = 5 * 60_000;
const CACHE_MAX = 32;
const cache = new Map<string, { at: number; value: Promise<unknown> }>();

function cached<T>(key: string, load: () => Promise<T>, ttl = CACHE_TTL): Promise<T> {
  const now = Date.now();
  const hit = cache.get(key);
  if (hit && now - hit.at < ttl) return hit.value as Promise<T>;
  const value = load();
  cache.set(key, { at: now, value });
  value.catch(() => {
    if (cache.get(key)?.value === value) cache.delete(key);
  });
  if (cache.size > CACHE_MAX + 16) {
    const stale = Array.from(cache.entries()).sort((a, b) => a[1].at - b[1].at);
    for (const [k] of stale.slice(0, stale.length - CACHE_MAX)) cache.delete(k);
  }
  return value;
}

const topMovies = () => cached("cine:top:movie", () => catalog("movie", {}));
const topSeries = () => cached("cine:top:series", () => catalog("series", {}));
const recentIa = () => cached("ia:recent", () => listRecentIa());
const iaDetails = (id: string) => cached(`ia:details:${id}`, () => getIaDetails(id));
const iaFiles = (id: string) => cached(`ia:files:${id}`, () => getIaFiles(id));

// YouTube provider: long-form only (minMins+ or live), embeddable. Module
// scope: it holds no component state, so every render was rebuilding it.
async function searchYouTube(q: string, minMins = 15): Promise<YtResult[]> {
  const params = new URLSearchParams({ part: "snippet", type: "video", maxResults: "12", q: q.trim() });
  const res = await ytApiFetch(`https://www.googleapis.com/youtube/v3/search?${params.toString()}`);
  if (!res.ok) throw new Error(`yt search HTTP ${res.status}`);
  const items = ((await res.json())?.items || []) as any[];
  const ids = items.map((i) => i.id?.videoId).filter(Boolean).join(",");
  if (!ids) return [];
  const vparams = new URLSearchParams({ part: "snippet,status,contentDetails", id: ids });
  const vres = await ytApiFetch(`https://www.googleapis.com/youtube/v3/videos?${vparams.toString()}`);
  if (!vres.ok) throw new Error(`yt videos HTTP ${vres.status}`);
  const out: YtResult[] = [];
  for (const v of ((await vres.json())?.items || []) as any[]) {
    if (v.status?.embeddable === false) continue;
    const live = v.snippet?.liveBroadcastContent === "live";
    const { text, minutes } = parseDuration(v.contentDetails?.duration || "");
    if (!live && minutes < minMins) continue;
    out.push({
      id: v.id,
      title: v.snippet?.title || v.id,
      channel: v.snippet?.channelTitle || "YouTube",
      thumb: v.snippet?.thumbnails?.medium?.url || v.snippet?.thumbnails?.default?.url || "",
      duration: live ? "LIVE" : text,
      minutes,
      live,
    });
  }
  return out;
}

// Dailymotion provider: full videos, keyless CORS-open API.
async function searchDailymotion(q: string): Promise<StreamResult[]> {
  const params = new URLSearchParams({
    search: q.trim(),
    limit: "12",
    fields: "id,title,duration,thumbnail_480_url",
    family_filter: "1",
  });
  const res = await fetch(`https://api.dailymotion.com/videos?${params.toString()}`);
  if (!res.ok) throw new Error(`dm HTTP ${res.status}`);
  const out: StreamResult[] = [];
  for (const v of (((await res.json())?.list || []) as any[])) {
    const secs = Number(v.duration || 0);
    if (secs < 20 * 60) continue;
    out.push({
      id: String(v.id),
      title: String(v.title || v.id),
      channel: "Dailymotion",
      thumb: String(v.thumbnail_480_url || ""),
      duration: clockOf(secs),
      embed: `https://www.dailymotion.com/embed/video/${v.id}?autoplay=1&mute=1`,
      provider: "Dailymotion",
    });
  }
  return out;
}

// PeerTube provider (SepiaSearch index): duration-filtered, embeds.
async function searchPeertube(q: string): Promise<StreamResult[]> {
  const params = new URLSearchParams({ search: q.trim(), start: "0", count: "12", sort: "-hotScore", nsfw: "false" });
  const res = await fetch(`https://sepiasearch.org/api/v1/search/videos?${params.toString()}`);
  if (!res.ok) throw new Error(`pt HTTP ${res.status}`);
  const out: StreamResult[] = [];
  for (const v of (((await res.json())?.data || []) as any[])) {
    const secs = Number(v.duration || 0);
    if (secs < 20 * 60 || !v.embedUrl) continue;
    out.push({
      id: String(v.uuid || v.id),
      title: String(v.name || v.uuid),
      channel: String(v.channel?.displayName || v.account?.displayName || "PeerTube"),
      thumb: String(v.thumbnailUrl || ""),
      duration: clockOf(secs),
      embed: String(v.embedUrl).includes("?") ? `${v.embedUrl}&autoplay=1` : `${v.embedUrl}?autoplay=1`,
      provider: "PeerTube",
    });
  }
  return out;
}

// Shimmer tiles for the first paint of a grid. Reuses the existing skeleton
// classes so no stylesheet change is needed.
const SKELETON_TILES = ["s1", "s2", "s3", "s4", "s5", "s6", "s7", "s8"].map((k) => (
  <div key={k} className="cs-card" style={{ pointerEvents: "none" }} aria-hidden="true">
    <div className="yt-tv-skeleton-thumb" style={{ aspectRatio: "2 / 3" }} />
    <div className="yt-tv-skeleton-line" style={{ margin: "8px 10px 0" }} />
  </div>
));

// ---------------------------------------------------------------------------
// Back navigation.
//
// navigate("/next") used to be the Back button's only behaviour, so leaving
// Cinema always pushed a fresh /next entry: hitting Back twice from /next
// stacked duplicate /next entries, and a page behind us that was not /next
// (Live TV, the storage hub, YouTube) was simply unreachable. Back now steps
// the real history entry and only falls back to /next when there is nothing
// usable behind us (deep link into /cinema). The fallback is a replaceState,
// never a push, so /next can never be duplicated, and a landing on a splash
// route is rewritten to /next so Back is never a dead end into the intro.
// ---------------------------------------------------------------------------
const CINEMA_ROUTE = "/cinema";
const BACK_FALLBACK_ROUTE = "/next";
// Splashes are never a Back target: leaving Cinema for an intro screen
// re-enters the splash flow instead of the page the user was on.
const NON_BACKABLE_ROUTES = new Set(["/", "/index.html", "/youtube-splash"]);
const BACKABLE_ROUTES = new Set([
  "/next",
  "/tv-signin",
  "/livetv",
  "/cinema",
  "/storage",
  "/screensaver",
  "/youtube",
]);
// A shell can swallow the history step, so the fallback is re-checked shortly
// after instead of trusting it.
const BACK_VERIFY_MS = 1500;

// History entries carry no path (navigate() pushes a null state), so
// history.length cannot tell a same-document app step from a foreign document
// that would walk the user out of the app on a deep link. Mirror the routes
// instead. App.tsx imports every page eagerly, so this module is evaluated at
// app start and the mirror covers the whole in-app session.
const visitedAppRoutes: string[] = [];
// The router canonicalizes routes (trailing slashes, /index.html,
// /screensaver/*) with replaceState and fires no second popstate, so the mirror
// normalizes the same way. Without this "/next/" misses BACKABLE_ROUTES and a
// perfectly good Back degrades into the fallback.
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
// return to: Cinema was deep-linked into, or a splash sits right behind us.
function findPreviousAppRoute(): string {
  for (let i = visitedAppRoutes.length - 1; i >= 0; i -= 1) {
    const route = normalizeAppPath(visitedAppRoutes[i]);
    if (route === CINEMA_ROUTE) continue; // this page is not a destination
    if (NON_BACKABLE_ROUTES.has(route)) return "";
    return BACKABLE_ROUTES.has(route) ? route : "";
  }
  return "";
}

const BOOKMARK_KEY = "auracast_cinema_bookmarks";

// Shared favourites convention (same key Live TV uses, ids namespaced with a
// "fav:" prefix so TV channel ids can never collide with title ids).
const FAVOURITES_KEY = "auracast_favourites";

function loadFavourites(): string[] {
  try {
    const raw = localStorage.getItem(FAVOURITES_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === "string") : [];
  } catch {
    return [];
  }
}

function saveFavourites(ids: string[]) {
  try {
    localStorage.setItem(FAVOURITES_KEY, JSON.stringify(ids));
  } catch {}
}

function loadBookmarks(): IaItem[] {
  try {
    const raw = localStorage.getItem(BOOKMARK_KEY);
    const parsed = raw ? (JSON.parse(raw) as IaItem[]) : [];
    return Array.isArray(parsed) ? parsed.filter((b) => b && b.id) : [];
  } catch {
    return [];
  }
}

export default function Cinema() {
  const [mode, setMode] = useState<Mode>("browse");
  const [tab, setTab] = useState<Tab>("discover");
  const [discoMovies, setDiscoMovies] = useState<CineMeta[]>([]);
  const [discoSeries, setDiscoSeries] = useState<CineMeta[]>([]);
  const [discoResults, setDiscoResults] = useState<CineMeta[]>([]);
  const [cine, setCine] = useState<CineMeta | null>(null);
  const [cineLoading, setCineLoading] = useState(false);
  const [iaMatch, setIaMatch] = useState<IaItem | null>(null);
  const [iaMatchState, setIaMatchState] = useState<"idle" | "checking" | "found" | "none">("idle");
  const [streams, setStreams] = useState<ResolvedStream[]>([]);
  const [streamsState, setStreamsState] = useState<"idle" | "checking" | "done">("idle");
  const [dmResults, setDmResults] = useState<StreamResult[]>([]);
  const [ptResults, setPtResults] = useState<StreamResult[]>([]);
  const [embedSrc, setEmbedSrc] = useState<{ url: string; title: string } | null>(null);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<IaItem[]>([]);
  const [ytResults, setYtResults] = useState<YtResult[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [item, setItem] = useState<IaItem | null>(null);
  const [files, setFiles] = useState<QualityOption[]>([]);
  const [filesLoading, setFilesLoading] = useState(false);
  const [qualityIndex, setQualityIndex] = useState(0);
  const [continueList, setContinueList] = useState<ContinueEntry[]>(() => loadContinueWatching());
  const [offline, setOffline] = useState<OfflineEntry[]>(() => loadOffline());
  const [dlProgress, setDlProgress] = useState<{ label: string; pct: number } | null>(null);
  const [usage, setUsage] = useState("");
  const [prefs, setPrefs] = useState<PlaybackPrefs>(() => loadPrefs());
  const [customRepos, setCustomRepos] = useState<CustomRepo[]>(() => loadCustomRepos());
  const [disabledPlugins, setDisabledPlugins] = useState<string[]>(() => loadDisabledPlugins());
  const [repoUrl, setRepoUrl] = useState("");
  const [repoBusy, setRepoBusy] = useState(false);
  // Curated bootstrap, run once on the first extensions visit of a session.
  const [bootState, setBootState] = useState<"idle" | "loading" | "done">("idle");
  const [bootError, setBootError] = useState("");
  const [recent, setRecent] = useState<IaItem[]>([]);
  const [topState, setTopState] = useState<"idle" | "loading" | "done" | "error">("idle");
  const [watched, setWatched] = useState<WatchedEntry[]>(() => loadWatched());
  const [history, setHistory] = useState<string[]>(() => loadSearchHistory());
  const [subs, setSubs] = useState<SubTrack[]>([]);
  const [subIndex, setSubIndex] = useState(-1);
  const [bookmarks, setBookmarks] = useState<IaItem[]>(() => loadBookmarks());
  const [favourites, setFavourites] = useState<string[]>(() => loadFavourites());
  const [favOnly, setFavOnly] = useState(false);
  const [downloading, setDownloading] = useState("");
  const [enabled, setEnabled] = useState<Record<string, boolean>>(() => loadEnabledProviders());
  const [menuOpen, setMenuOpen] = useState(true);
  const [notice, setNotice] = useState("");

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const menuTimerRef = useRef<number | null>(null);
  const progressTimerRef = useRef<number | null>(null);
  const noticeTimerRef = useRef<number | null>(null);
  // Latest tab without making the search runner depend on `tab`: the mount
  // effect used to re-run (and re-fetch four providers) on every tab switch.
  const tabRef = useRef<Tab>("discover");
  // Monotonic tokens so a slow provider response can never overwrite a newer
  // one (rapid tab switching, back-then-forward on a title).
  const searchSeqRef = useRef(0);
  const detailsSeqRef = useRef(0);
  const cineSeqRef = useRef(0);
  const bootedRef = useRef(false);
  // Back handshake state: "step" = history step in flight, "fix" = fallback
  // already applied. Empty means no Back is pending.
  const backIntentRef = useRef<"" | "step" | "fix">("");
  const backVerifyTimerRef = useRef<number | null>(null);
  // Curated repo bootstrap: once per session, on the first extensions visit.
  const bootRepoRef = useRef(false);
  const topRetryRef = useRef(true);
  const topSeqRef = useRef(0);

  // O(1) membership: isFav() is called several times per card and the card
  // grids re-render on every notice, tab and menu tick.
  const favSet = useMemo(() => new Set(favourites), [favourites]);
  const bookmarkSet = useMemo(() => new Set(bookmarks.map((b) => b.id)), [bookmarks]);
  const favVisible = useCallback(
    <T,>(list: T[], idOf: (entry: T) => string) => (favOnly ? list.filter((entry) => favSet.has(idOf(entry))) : list),
    [favOnly, favSet]
  );
  const isFav = useCallback((id: string) => favSet.has(id), [favSet]);
  const isBookmarked = useCallback((id: string) => bookmarkSet.has(id), [bookmarkSet]);
  const searchQuery = query.trim();
  const discoHits = useMemo(
    () => ({
      movie: discoResults.filter((c) => c.type === "movie"),
      series: discoResults.filter((c) => c.type === "series"),
    }),
    [discoResults]
  );
  // Curated bootstrap writes into the custom list, and the built-in CSX
  // entry shares a URL with it, so dedupe by URL (custom wins — it carries
  // the freshly fetched manifest) instead of concatenating.
  const repos = useMemo(() => {
    const byUrl = new Map<string, CustomRepo>();
    for (const r of BUILT_IN_INSTALLS) byUrl.set(r.url, r);
    for (const r of customRepos) byUrl.set(r.url, r);
    return Array.from(byUrl.values());
  }, [customRepos]);
  const currentFile = files[qualityIndex];

  const keepMenuOpen = useCallback(() => {
    setMenuOpen(true);
    if (menuTimerRef.current) window.clearTimeout(menuTimerRef.current);
    menuTimerRef.current = window.setTimeout(() => setMenuOpen(false), 4000);
  }, []);

  useEffect(() => {
    keepMenuOpen();
    return () => {
      if (menuTimerRef.current) window.clearTimeout(menuTimerRef.current);
      if (progressTimerRef.current) window.clearInterval(progressTimerRef.current);
      if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    };
  }, [keepMenuOpen]);

  const playEmbed = (r: StreamResult) => {
    setEmbedSrc({ url: r.embed, title: r.title });
    setFiles([]);
    setItem({ id: `embed:${r.provider}:${r.id}`, title: r.title, year: "", description: "", poster: r.thumb });
    setMode("watch");
    keepMenuOpen();
  };

  const runSearch = useCallback(async (q: string, which?: Tab) => {
    const t = which || tabRef.current;
    const seq = ++searchSeqRef.current;
    const live = () => seq === searchSeqRef.current;
    const clean = q.trim();
    setLoading(true);
    setError("");
    if (clean) {
      saveSearchHistory(q);
      setHistory(loadSearchHistory());
    }
    try {
      if (t === "discover") {
        if (!clean) {
          setDiscoResults([]);
          setTotal(0);
        } else {
          const [m, s] = await Promise.all([catalog("movie", { search: q }), catalog("series", { search: q })]);
          if (!live()) return;
          setDiscoResults([...m, ...s].slice(0, 36));
          setTotal(m.length + s.length);
        }
      } else if (t === "youtube") {
        if (!clean) {
          setYtResults([]);
          setTotal(0);
        } else {
          const r = await searchYouTube(q);
          if (!live()) return;
          setYtResults(r);
          setTotal(r.length);
        }
      } else if (t === "dailymotion") {
        if (!clean) {
          setDmResults([]);
          setTotal(0);
        } else {
          const r = await searchDailymotion(q);
          if (!live()) return;
          setDmResults(r);
          setTotal(r.length);
        }
      } else if (t === "peertube") {
        if (!clean) {
          setPtResults([]);
          setTotal(0);
        } else {
          const r = await searchPeertube(q);
          if (!live()) return;
          setPtResults(r);
          setTotal(r.length);
        }
      } else if (t === "series") {
        const r = clean ? await searchSeries(q) : await listPopularSeries();
        if (!live()) return;
        setResults(r.items);
        setTotal(r.total);
      } else {
        const r = clean ? await searchIa(q) : await listPopularIa();
        if (!live()) return;
        setResults(r.items);
        setTotal(r.total);
      }
    } catch {
      if (!live()) return;
      setError(
        t === "youtube"
          ? "YouTube quota or connection failed — try other tabs."
          : t === "dailymotion" || t === "peertube"
          ? `${t === "dailymotion" ? "Dailymotion" : "PeerTube"} unreachable — try another tab.`
          : "Archive.org is unreachable. Check connection and retry."
      );
      if (t === "youtube") setYtResults([]);
      else if (t === "dailymotion") setDmResults([]);
      else if (t === "peertube") setPtResults([]);
      else setResults([]);
    } finally {
      if (live()) setLoading(false);
    }
  }, []);

  const switchTab = (t: Tab) => {
    tabRef.current = t;
    setTab(t);
    setMode("browse");
    keepMenuOpen();
    runSearch(query, t);
  };

  // Trailer (ResultTrailerPlayer parity): one explicit-tap YouTube search,
  // handed to the /youtube player via the play-request bridge.
  const playTrailer = async () => {
    if (!item) return;
    showNotice("Finding trailer…");
    try {
      const params = new URLSearchParams({
        part: "snippet",
        type: "video",
        maxResults: "1",
        q: `${item.title} ${item.year} trailer`,
      });
      const res = await ytApiFetch(`https://www.googleapis.com/youtube/v3/search?${params.toString()}`);
      if (!res.ok) throw new Error();
      const vid = (await res.json())?.items?.[0]?.id?.videoId;
      if (!vid) throw new Error();
      try {
        localStorage.setItem("aura_yt_play_request", JSON.stringify({ id: vid }));
      } catch {}
      navigate("/youtube");
    } catch {
      // Quota-safe fallback: YouTube's own search page always works.
      window.open(`https://www.youtube.com/results?search_query=${encodeURIComponent(`${item.title} ${item.year} trailer`)}`, "_blank", "noopener");
      showNotice("Opened trailer search on YouTube");
    }
  };

  const playYtResult = (r: YtResult) => {
    try {
      localStorage.setItem("aura_yt_play_request", JSON.stringify({ id: r.id }));
    } catch {}
    navigate("/youtube");
  };

  // Subtitle mode sync onto the <video> text tracks.
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    try {
      const tracks = v.textTracks;
      for (let i = 0; i < tracks.length; i++) {
        tracks[i].mode = i === subIndex ? "showing" : "disabled";
      }
    } catch {}
  }, [subs, subIndex, mode, qualityIndex]);

  // TV gestures (PlayerGestureHelper parity): arrows seek/volume,
  // F fullscreen, M mute, Space play/pause — watch mode only.
  useEffect(() => {
    if (mode !== "watch") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const v = videoRef.current;
      if (!v) return;
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        v.currentTime = Math.max(0, (v.currentTime || 0) - 10);
        keepMenuOpen();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        if (isFinite(v.duration)) v.currentTime = Math.min(v.duration, (v.currentTime || 0) + 10);
        keepMenuOpen();
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        try {
          v.volume = Math.min(1, (v.volume || 0) + 0.1);
          v.muted = false;
        } catch {}
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        try {
          v.volume = Math.max(0, (v.volume || 0) - 0.1);
        } catch {}
      } else if (e.key === "f" || e.key === "F") {
        try {
          if (document.fullscreenElement) document.exitFullscreen()?.catch?.(() => {});
          else document.documentElement.requestFullscreen()?.catch?.(() => {});
        } catch {}
      } else if (e.key === "m" || e.key === "M") {
        try {
          v.muted = !v.muted;
        } catch {}
      } else if (e.key === " ") {
        e.preventDefault();
        if (v.paused) v.play()?.catch(() => {});
        else v.pause();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mode, keepMenuOpen]);

  // Background audio (service parity): lock-screen + notification controls.
  useEffect(() => {
    if (mode !== "watch" || !item) return;
    try {
      const nav = navigator as Navigator & { mediaSession?: any };
      if (!nav.mediaSession) return;
      nav.mediaSession.metadata = new (window as any).MediaMetadata({
        title: item.title,
        artist: "Internet Archive",
        artwork: [{ src: item.poster, sizes: "512x512", type: "image/jpeg" }],
      });
      const v = () => videoRef.current;
      nav.mediaSession.setActionHandler("play", () => v()?.play()?.catch(() => {}));
      nav.mediaSession.setActionHandler("pause", () => v()?.pause());
      nav.mediaSession.setActionHandler("seekbackward", () => {
        const el = v();
        if (el) el.currentTime = Math.max(0, (el.currentTime || 0) - 10);
      });
      nav.mediaSession.setActionHandler("seekforward", () => {
        const el = v();
        if (el && isFinite(el.duration)) el.currentTime = Math.min(el.duration, (el.currentTime || 0) + 10);
      });
    } catch {}
  }, [mode, item]);

  // Boot exactly once. Kept independent of `runSearch`'s identity on purpose:
  // a handoff query is consumed from localStorage here, so a second pass
  // (StrictMode, or the old tab-dependent dep) would wipe it and re-fetch
  // every provider on each tab switch.
  useEffect(() => {
    if (bootedRef.current) return;
    bootedRef.current = true;
    // Handoff from TV home search / My List.
    let initial = "";
    try {
      initial = localStorage.getItem("aura_cinema_query") || "";
      localStorage.removeItem("aura_cinema_query");
    } catch {}
    if (initial) setQuery(initial);
    tabRef.current = "discover";
    setTab("discover");
    runSearch(initial, "discover");
    // One-time wipe: all repos uninstalled, all plugins cleared —
    // only the built-in CSX repo remains, everything on.
    try {
      if (!localStorage.getItem("auracast_repos_reset_v2")) {
        localStorage.removeItem("auracast_custom_repos");
        localStorage.removeItem("auracast_plugins_disabled");
        localStorage.setItem("auracast_repos_reset_v2", "1");
      }
    } catch {}
    setCustomRepos(loadCustomRepos());
    setDisabledPlugins(loadDisabledPlugins());
    recentIa()
      .then((r) => setRecent(r.items))
      .catch(() => {});
    estimateOfflineUsage()
      .then(setUsage)
      .catch(() => {});
    let focus = "";
    try {
      focus = localStorage.getItem("aura_cinema_focus") || "";
      localStorage.removeItem("aura_cinema_focus");
    } catch {}
    if (focus === "mylist") {
      window.setTimeout(() => {
        document.getElementById("cs-mylist")?.scrollIntoView({ behavior: "smooth" });
      }, 600);
    }
  }, [runSearch]);

  // Curated repo bootstrap, gated on the first extensions visit (a ref, not
  // state, so re-entering the screen never re-fetches three manifests). Runs
  // after the mount one-time reset above, so it can't be wiped by it.
  useEffect(() => {
    if (mode !== "extensions" || bootRepoRef.current) return;
    bootRepoRef.current = true;
    setBootState("loading");
    setBootError("");
    bootstrapCuratedRepos()
      .then((report) => {
        setCustomRepos(loadCustomRepos());
        setBootState("done");
        const ok = report.repos.length;
        const bad = report.failed.length;
        if (bad === 0) showNotice(`Curated repos ready — ${ok} updated`);
        else if (ok === 0) {
          setBootError(`Could not load curated repos: ${report.failed.map((f) => f.name).join(", ")}. Paste a repo URL below.`);
          showNotice("Curated repos unreachable — check connection");
        } else {
          setBootError(`Not loaded: ${report.failed.map((f) => f.name).join(", ")} (${report.failed.map((f) => f.error).join(", ")}). You can install them again from a URL below.`);
          showNotice(`${ok} curated repos ready · ${bad} failed`);
        }
      })
      .catch(() => {
        setBootState("done");
        setBootError("Could not load curated repos. Check connection, or paste a repo URL below.");
        showNotice("Curated repos unreachable — check connection");
      });
  }, [mode]);

  // Top catalog rails: fetched only once the empty-query view is actually on
  // screen (a handoff search hides them), both lists in one pass, and served
  // from the request cache afterwards. Re-armed by typing so clearing the
  // search retries a failed load. No cleanup guard: a StrictMode double pass
  // would trip it and strand the rails on the skeleton.
  useEffect(() => {
    if (searchQuery) {
      topRetryRef.current = true;
      return;
    }
    if (topState === "loading" || topState === "done" || !topRetryRef.current) return;
    topRetryRef.current = false;
    const seq = ++topSeqRef.current;
    setTopState("loading");
    Promise.all([topMovies(), topSeries()])
      .then(([m, s]) => {
        if (seq !== topSeqRef.current) return;
        setDiscoMovies(m);
        setDiscoSeries(s);
        setTopState("done");
      })
      .catch(() => {
        if (seq === topSeqRef.current) setTopState("error");
      });
  }, [searchQuery, topState]);

  // Save-offline queue with progress (real offline via IndexedDB).
  const saveOffline = async () => {
    const f = files[qualityIndex];
    if (!item || !f) return;
    const key = `${item.id}::${f.label}`;
    if (offline.some((e) => e.id === key)) {
      showNotice("Already saved offline");
      return;
    }
    setDlProgress({ label: f.label, pct: 0 });
    try {
      await downloadToOffline(
        { id: key, title: item.title, poster: item.poster, year: item.year, label: f.label },
        f.url,
        (pct) => setDlProgress({ label: f.label, pct })
      );
      setOffline(loadOffline());
      estimateOfflineUsage()
        .then(setUsage)
        .catch(() => {});
      showNotice("Saved offline — plays without internet");
    } catch {
      showNotice("Offline save failed (file too big or blocked)");
    } finally {
      setDlProgress(null);
    }
  };

  const playOffline = async (entry: OfflineEntry) => {
    showNotice("Loading offline file…");
    const url = await idbGetUrl(entry.id);
    if (!url) {
      showNotice("Offline file missing — removed");
      setOffline(loadOffline());
      return;
    }
    setItem({ id: entry.id, title: entry.title, year: entry.year, description: "", poster: entry.poster });
    setFiles([{ label: entry.label || "Offline", url }]);
    setQualityIndex(0);
    window.setTimeout(() => startWatch(), 120);
  };

  const addRepo = async () => {
    if (!repoUrl.trim() || repoBusy) return;
    setRepoBusy(true);
    try {
      const repo = await installRepoFromUrl(repoUrl);
      setCustomRepos(loadCustomRepos());
      setRepoUrl("");
      showNotice(`${repo.name}: ${repo.plugins.length} plugins listed`);
    } catch {
      showNotice("Repo unreachable or not JSON");
    } finally {
      setRepoBusy(false);
    }
  };

  const toggleBookmark = (it: IaItem) => {
    setBookmarks((prev) => {
      const next = prev.some((b) => b.id === it.id) ? prev.filter((b) => b.id !== it.id) : [...prev, it];
      try {
        localStorage.setItem(BOOKMARK_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  // Favourites (persistent watchlist). Same localStorage key Live TV uses;
  // ids are namespaced "fav:<kind>:<id>" so the two lists never collide.
  const toggleFav = (id: string) => {
    setFavourites((prev) => {
      const next = prev.includes(id) ? prev.filter((v) => v !== id) : [id, ...prev];
      saveFavourites(next);
      return next;
    });
    keepMenuOpen();
  };

  const downloadFile = async (url: string, label: string) => {
    if (!item) return;
    setDownloading(label);
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const blob = await res.blob();
      const obj = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = obj;
      a.download = `${item.title.replace(/[^\w\- ]+/g, "").trim()} ${label}.mp4`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(obj), 30000);
      showNotice("Saved — check your downloads");
    } catch {
      window.open(url, "_blank", "noopener");
      showNotice("Opened file — save it from the player menu");
    } finally {
      setDownloading("");
    }
  };

  const openDetails = async (it: IaItem) => {
    // Cine bookmarks route to catalog details instead of Archive.
    if (it.id.startsWith("cine:")) {
      const [, type, imdb] = it.id.split(":");
      if ((type === "movie" || type === "series") && imdb) {
        openCine(type, imdb, it.title);
        return;
      }
    }
    const seq = ++detailsSeqRef.current;
    const live = () => seq === detailsSeqRef.current;
    cineSeqRef.current += 1;
    setCine(null);
    setCineLoading(false);
    setError("");
    setItem(it);
    setMode("details");
    setFiles([]);
    setFilesLoading(true);
    keepMenuOpen();
    try {
      // Cached: the free-copy probe already read this title's files.
      const [details, f] = await Promise.all([iaDetails(it.id), iaFiles(it.id)]);
      if (!live()) return;
      setItem(details);
      setFiles(f.map((x) => ({ label: x.label, url: x.url })));
      setQualityIndex(0);
      if (f.length === 0) setError("No playable files for this title.");
    } catch {
      if (!live()) return;
      setError("Could not load this title's files.");
    } finally {
      if (live()) setFilesLoading(false);
    }
  };

  // Catalog details: full meta + quota-free trailer + free-copy match.
  const openCine = async (type: "movie" | "series", id: string, fallbackTitle?: string) => {
    const seq = ++cineSeqRef.current;
    const live = () => seq === cineSeqRef.current;
    detailsSeqRef.current += 1;
    setItem(null);
    setCine(null);
    setIaMatch(null);
    setIaMatchState("idle");
    setStreams([]);
    setStreamsState("idle");
    setFilesLoading(false);
    setError("");
    setMode("details");
    setCineLoading(true);
    keepMenuOpen();
    try {
      const meta = await getCineMeta(type, id);
      if (!live()) return;
      if (!meta.id) throw new Error();
      setCine(meta);
    } catch {
      if (!live()) return;
      setError("Could not load this title.");
      setMode("browse");
    } finally {
      if (live()) setCineLoading(false);
    }
    void fallbackTitle;
  };

  const playCineTrailer = () => {
    if (!cine?.trailerId) {
      showNotice("No trailer listed for this title");
      return;
    }
    try {
      localStorage.setItem("aura_yt_play_request", JSON.stringify({ id: cine.trailerId }));
    } catch {}
    navigate("/youtube");
  };

  // Stream resolver: full-length uploads for this exact title across
  // YouTube (40+/20+ min), Dailymotion + PeerTube (20+ min). Listed like
  // provider links with repo badges.
  const findStreams = async () => {
    if (!cine || streamsState === "checking") return;
    const seq = cineSeqRef.current;
    setStreamsState("checking");
    try {
      const min = cine.type === "movie" ? 40 : 20;
      const base = `${cine.name} ${cine.year || ""}`.trim();
      const [yt, dm, pt] = await Promise.allSettled([
        searchYouTube(`${base} full ${cine.type === "movie" ? "movie" : "episode"}`, min),
        searchDailymotion(`${base} full movie`),
        searchPeertube(`${base} full movie`),
      ]);
      if (seq !== cineSeqRef.current) return;
      const out: ResolvedStream[] = [];
      if (yt.status === "fulfilled") {
        for (const r of yt.value.slice(0, 4)) {
          out.push({
            key: `yt${r.id}`, title: r.title, meta: `${r.channel} · ${r.duration}`,
            badge: "YouTube", badgeClass: "cs-badge-yt", play: () => playYtResult(r),
          });
        }
      }
      if (dm.status === "fulfilled") {
        for (const r of dm.value.slice(0, 3)) {
          out.push({
            key: `dm${r.id}`, title: r.title, meta: `${r.channel} · ${r.duration}`,
            badge: "Dailymotion", badgeClass: "cs-badge-dm", play: () => playEmbed(r),
          });
        }
      }
      if (pt.status === "fulfilled") {
        for (const r of pt.value.slice(0, 3)) {
          out.push({
            key: `pt${r.id}`, title: r.title, meta: `${r.channel} · ${r.duration}`,
            badge: "PeerTube", badgeClass: "cs-badge-pt", play: () => playEmbed(r),
          });
        }
      }
      setStreams(out.slice(0, 10));
      if (out.length === 0) showNotice("No full uploads found — try trailer");
    } catch {
      if (seq !== cineSeqRef.current) return;
      showNotice("Stream lookup failed — try trailer");
    } finally {
      if (seq === cineSeqRef.current) setStreamsState("done");
    }
  };

  // Free-copy match: whole-archive title scoring + verified playable
  // files (not just feature_films). Only streamable copies count.
  const checkIaMatch = async () => {
    if (!cine || iaMatchState === "checking" || iaMatchState === "found") return;
    const seq = cineSeqRef.current;
    setIaMatchState("checking");
    try {
      const hit = await findFreeCopy(cine.name, cine.year || "");
      if (seq !== cineSeqRef.current) return;
      setIaMatch(hit);
      setIaMatchState(hit ? "found" : "none");
      if (!hit) showNotice("No free copy on Archive for this one");
    } catch {
      if (seq === cineSeqRef.current) setIaMatchState("none");
    }
  };

  const persistProgress = useCallback(() => {
    const v = videoRef.current;
    if (!v || !item || !isFinite(v.duration) || v.duration < 60) return;
    if ((v.currentTime || 0) < 10) return;
    saveContinueEntry({
      id: item.id,
      title: item.title,
      poster: item.poster,
      year: item.year,
      url: files[qualityIndex]?.url || "",
      time: v.currentTime,
      duration: v.duration,
      at: Date.now(),
    });
  }, [item, files, qualityIndex]);

  const updatePrefs = (patch: Partial<PlaybackPrefs>) => {
    setPrefs((prev) => {
      const next = { ...prev, ...patch };
      savePrefs(next);
      return next;
    });
  };

  const clearBackVerify = useCallback(() => {
    if (backVerifyTimerRef.current !== null) {
      window.clearTimeout(backVerifyTimerRef.current);
      backVerifyTimerRef.current = null;
    }
  }, []);

  // /next without a new history entry: the Back target must not be duplicated.
  const applyBackFallback = useCallback(() => {
    clearBackVerify();
    window.history.replaceState(null, "", BACK_FALLBACK_ROUTE);
    window.dispatchEvent(new PopStateEvent("popstate"));
  }, [clearBackVerify]);

  // Back returns to the page the user actually came from (TV home, Live TV,
  // the storage hub, YouTube...). /next is only the fallback for a deep link
  // or for a splash sitting behind us.
  const goBack = useCallback(() => {
    persistProgress();
    if (!findPreviousAppRoute()) {
      applyBackFallback();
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
      if (normalizeAppPath(window.location.pathname) !== CINEMA_ROUTE) {
        // The step landed late, but correctly.
        backIntentRef.current = "";
        return;
      }
      backIntentRef.current = "fix";
      applyBackFallback();
    }, BACK_VERIFY_MS);
  }, [applyBackFallback, clearBackVerify, persistProgress]);

  // Back handshake. Whatever the history step produced, it is repaired to a
  // real app page: /next when the step did not move us, and /next in place
  // when it exposed a splash the mirror could not see.
  useEffect(() => {
    const handleBackLanding = () => {
      const intent = backIntentRef.current;
      if (intent === "") return;
      const landed = normalizeAppPath(window.location.pathname);
      if (landed === CINEMA_ROUTE) {
        // The step did not take us anywhere.
        backIntentRef.current = "fix";
        applyBackFallback();
        return;
      }
      clearBackVerify();
      backIntentRef.current = "";
      if (!NON_BACKABLE_ROUTES.has(landed)) return;
      window.history.replaceState(null, "", BACK_FALLBACK_ROUTE);
      window.dispatchEvent(new PopStateEvent("popstate"));
    };

    window.addEventListener("popstate", handleBackLanding);
    return () => {
      window.removeEventListener("popstate", handleBackLanding);
      clearBackVerify();
    };
  }, [applyBackFallback, clearBackVerify]);

  const startWatch = (resumeFrom?: number) => {
    if (files.length === 0) return;
    setEmbedSrc(null);
    // Quality pref: smallest bandwidth entry wins when set.
    if (prefs.quality === "smallest" && qualityIndex === 0 && files.length > 1) {
      setQualityIndex(files.length - 1);
    }
    setMode("watch");
    keepMenuOpen();
    window.setTimeout(() => {
      const v = videoRef.current;
      if (!v) return;
      try {
        v.playbackRate = prefs.speed || 1;
      } catch {}
      if (resumeFrom && resumeFrom > 10) {
        try {
          v.currentTime = resumeFrom;
        } catch {}
      }
      v.play()?.catch(() => {});
    }, 60);
    if (progressTimerRef.current) window.clearInterval(progressTimerRef.current);
    progressTimerRef.current = window.setInterval(persistProgress, 15000);
  };

  const stopWatch = (to: Mode) => {
    setEmbedSrc(null);
    persistProgress();
    if (progressTimerRef.current) {
      window.clearInterval(progressTimerRef.current);
      progressTimerRef.current = null;
    }
    try {
      videoRef.current?.pause();
    } catch {}
    setContinueList(loadContinueWatching());
    setMode(to);
    keepMenuOpen();
  };

  const changeQuality = (i: number) => {
    const v = videoRef.current;
    const t = v ? v.currentTime : 0;
    const wasPlaying = v ? !v.paused : false;
    setQualityIndex(i);
    window.setTimeout(() => {
      const el = videoRef.current;
      if (!el) return;
      try {
        el.currentTime = t;
      } catch {}
      if (wasPlaying) el.play()?.catch(() => {});
    }, 60);
  };

  const toggleProvider = (id: string) => {
    setEnabled((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      saveEnabledProviders(next);
      return next;
    });
  };

  const showNotice = (text: string) => {
    setNotice(text);
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => setNotice(""), 2500);
  };

  const src = currentFile?.url || "";

  return (
    <main className={`glass-tv-app menu-is-open`} onMouseMove={keepMenuOpen} onTouchStart={keepMenuOpen} style={{ overflowX: "hidden", overflowY: mode === "watch" ? "hidden" : "auto" }}>
      <div className="cs-page">
        <header className="glass-top-nav" style={{ position: "sticky" }}>
          <button type="button" className="glass-round-button" onClick={goBack} aria-label="Back">‹</button>
          <div className="glass-wordmark">PRANAV <b>CINEMA</b></div>
          <div className="glass-nav-spacer" />
          <button type="button" className={`glass-round-button${mode === "browse" ? " is-active" : ""}`} onClick={() => { setMode("browse"); keepMenuOpen(); }} aria-label="Browse">▦</button>
          <button type="button" className={`glass-round-button${mode === "extensions" ? " is-active" : ""}`} onClick={() => { setMode("extensions"); keepMenuOpen(); }} aria-label="Extensions">🧩</button>
        </header>

        {mode === "browse" && (
          <section className="cs-browse" aria-busy={loading || undefined}>
            <div className="glass-universal-search" style={{ margin: "3.6px clamp(4.4px, 4vw, 13.2px) 1.2px" }}>
              <span>⌕</span>
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") runSearch(query);
                }}
                aria-label="Search movies, series, and YouTube"
                placeholder="Search movies, series, YouTube"
              />
              <button type="button" className="glass-menu-toggle" style={{ borderRadius: 6, padding: "6px 12px", fontSize: 11 }} onClick={() => runSearch(query)}>Search</button>
            </div>
            {history.length > 0 && (
              <div className="cs-history">
                {history.map((h) => (
                  <button key={h} type="button" onClick={() => { setQuery(h); runSearch(h); }}>◷ {h}</button>
                ))}
              </div>
            )}
            <div className="cs-meta-line">
              {loading ? "Loading…" : `${results.length} titles${total > results.length ? ` of ${total.toLocaleString()}` : ""} · Internet Archive`}
            </div>
            {error && <div className="glass-player-error" style={{ position: "static", margin: "2.4px clamp(4.4px, 4vw, 13.2px)" }}>{error}</div>}

            {bookmarks.length > 0 && (
              <div className="cs-rail" id="cs-mylist">
                <h3>My List</h3>
                <div className="cs-grid">
                  {bookmarks.map((b) => (
                    <div key={b.id} className="cs-card" role="button" tabIndex={0} onClick={() => openDetails(b)} onKeyDown={(e) => { if (e.key === "Enter") openDetails(b); }}>
                      <span className="cs-fallback">{(b.title || "?")[0].toUpperCase()}</span>
                      <img src={b.poster} alt={b.title} loading="lazy" referrerPolicy="no-referrer" onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }} />
                      <b>{b.title}</b>
                      <small>{b.year || "Classic"}</small>
                      <button type="button" className="cs-remove" aria-label={`Remove ${b.title} from My List`} onClick={(e) => { e.stopPropagation(); toggleBookmark(b); }}>×</button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {continueList.length > 0 && (
              <div className="cs-rail">
                <h3>Continue watching</h3>
                <div className="cs-grid">
                  {continueList.map((c) => (
                    <div key={c.id} className="cs-card" role="button" tabIndex={0}
                      onClick={() => {
                        const it: IaItem = { id: c.id, title: c.title, year: c.year, description: "", poster: c.poster };
                        setItem(it);
                        setMode("details");
                        setFiles([{ label: "Resume", url: c.url }]);
                        setQualityIndex(0);
                        window.setTimeout(() => startWatch(c.time), 120);
                      }}
                      onKeyDown={(e) => { if (e.key === "Enter") { const it: IaItem = { id: c.id, title: c.title, year: c.year, description: "", poster: c.poster }; setItem(it); setMode("details"); } }}>
                      <span className="cs-fallback">{(c.title || "?")[0].toUpperCase()}</span>
                      <img src={c.poster} alt="" loading="lazy" referrerPolicy="no-referrer" onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }} />
                      <div className="cs-progress"><i style={{ width: `${Math.min(100, (c.time / Math.max(1, c.duration)) * 100)}%` }} /></div>
                      <b>{c.title}</b>
                      <small>Resume {Math.floor(c.time / 60)}:{String(Math.floor(c.time % 60)).padStart(2, "0")}</small>
                      <button type="button" className="cs-remove" aria-label={`Remove ${c.title} from Continue watching`} onClick={(e) => { e.stopPropagation(); removeContinueEntry(c.id); setContinueList(loadContinueWatching()); }}>×</button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {watched.length > 0 && (
              <div className="cs-rail">
                <h3>Watched</h3>
                <div className="cs-grid">
                  {watched.map((w) => (
                    <div key={w.id} className="cs-card" role="button" tabIndex={0}
                      onClick={() => openDetails({ id: w.id, title: w.title, year: w.year, description: "", poster: w.poster })}
                      onKeyDown={(e) => { if (e.key === "Enter") openDetails({ id: w.id, title: w.title, year: w.year, description: "", poster: w.poster }); }}>
                      <span className="cs-fallback">{(w.title || "?")[0].toUpperCase()}</span>
                      <img src={w.poster} alt={w.title} loading="lazy" referrerPolicy="no-referrer" onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }} />
                      <b>{w.title}</b>
                      <small>✓ {w.year || "Classic"}</small>
                      <button type="button" className="cs-remove" aria-label={`Remove ${w.title} from Watched`} onClick={(e) => { e.stopPropagation(); removeWatched(w.id); setWatched(loadWatched()); }}>×</button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {(offline.length > 0 || dlProgress) && (
              <div className="cs-rail">
                <h3>Downloads{usage ? ` · ${usage}` : ""}</h3>
                {dlProgress && <p className="cs-hint">Saving {dlProgress.label}… {dlProgress.pct}%</p>}
                <div className="cs-grid">
                  {offline.map((o) => (
                    <div key={o.id} className="cs-card" role="button" tabIndex={0} onClick={() => playOffline(o)} onKeyDown={(e) => { if (e.key === "Enter") playOffline(o); }}>
                      <span className="cs-fallback">{(o.title || "?")[0].toUpperCase()}</span>
                      <img src={o.poster} alt={o.title} loading="lazy" referrerPolicy="no-referrer" onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }} />
                      <span className="cs-badge">Offline</span>
                      <b>{o.title}</b>
                      <small>{o.label} · {(o.bytes / 1024 / 1024).toFixed(0)} MB</small>
                      <button type="button" className="cs-remove" aria-label={`Delete offline download ${o.title}`} onClick={(e) => { e.stopPropagation(); idbDelete(o.id).then(() => { setOffline(loadOffline()); estimateOfflineUsage().then(setUsage).catch(() => {}); }); }}>×</button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {recent.length > 0 && !searchQuery && tab === "movies" && (
              <div className="cs-rail">
                <h3>Recently added</h3>
                <div className="cs-grid">
                  {recent.map((r) => (
                    <div key={r.id} className="cs-card" role="button" tabIndex={0} onClick={() => openDetails(r)} onKeyDown={(e) => { if (e.key === "Enter") openDetails(r); }}>
                      <span className="cs-fallback">{(r.title || "?")[0].toUpperCase()}</span>
                      <img src={r.poster} alt={r.title} loading="lazy" referrerPolicy="no-referrer" onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }} />
                      <span className="cs-badge">Archive</span>
                      <b>{r.title}</b>
                      <small>{r.year || "Classic"}</small>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="cs-tabs">
              {TABS.map(([t, label]) => (
                <button key={t} type="button" className={`cs-tab${tab === t ? " is-active" : ""}`} onClick={() => switchTab(t)}>{label}</button>
              ))}
              <button
                type="button"
                className={`cs-tab${favOnly ? " is-active" : ""}`}
                aria-pressed={favOnly}
                onClick={() => { setFavOnly((v) => !v); keepMenuOpen(); }}
              >
                ★ Favourites{favourites.length > 0 ? ` (${favourites.length})` : ""}
              </button>
            </div>
            <div className="cs-meta-line">
              {loading ? "Loading…" : tab === "youtube"
                ? `${ytResults.length} long-form videos · YouTube`
                : tab === "dailymotion"
                ? `${dmResults.length} full videos · Dailymotion`
                : tab === "peertube"
                ? `${ptResults.length} long videos · PeerTube`
                : tab === "discover"
                ? "Every movie & series · posters, ratings, trailers"
                : `${results.length} titles${total > results.length ? ` of ${total.toLocaleString()}` : ""} · Internet Archive ${tab === "series" ? "· Series" : "· Movies"}`}
            </div>

            {tab === "discover" ? (
            <>
              <div className="cs-rail">
                <h3>{searchQuery ? "Catalog results" : "Top movies"}</h3>
                <div className="cs-grid">
                  {!searchQuery && topState === "loading" ? SKELETON_TILES : favVisible(searchQuery ? discoHits.movie : discoMovies, (c) => `fav:cine:movie:${c.id}`).map((c) => (
                    <div key={c.id} className="cs-card" role="button" tabIndex={0} onClick={() => openCine("movie", c.id)} onKeyDown={(e) => { if (e.key === "Enter") openCine("movie", c.id); }}>
                      <span className="cs-fallback">{(c.name || "?")[0].toUpperCase()}</span>
                      {c.poster ? <img src={c.poster} alt={c.name} loading="lazy" referrerPolicy="no-referrer" onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }} /> : null}
                      <span className="cs-badge">Catalog{c.rating ? ` ★${c.rating}` : ""}</span>
                      <b>{c.name}</b>
                      <small>{c.year || ""}</small>
                      <button type="button" className="cs-remove" style={{ left: "auto", right: 4, color: isFav(`fav:cine:movie:${c.id}`) ? "#ffd34d" : "rgba(255,255,255,.6)" }} aria-label={`${isFav(`fav:cine:movie:${c.id}`) ? "Remove" : "Add"} ${c.name} ${isFav(`fav:cine:movie:${c.id}`) ? "from" : "to"} favourites`} aria-pressed={isFav(`fav:cine:movie:${c.id}`)} onClick={(e) => { e.stopPropagation(); toggleFav(`fav:cine:movie:${c.id}`); }}>{isFav(`fav:cine:movie:${c.id}`) ? "★" : "☆"}</button>
                    </div>
                  ))}
                </div>
              </div>
              <div className="cs-rail">
                <h3>{searchQuery ? "Series" : "Top series"}</h3>
                <div className="cs-grid">
                  {!searchQuery && topState === "loading" ? SKELETON_TILES : favVisible(searchQuery ? discoHits.series : discoSeries, (c) => `fav:cine:series:${c.id}`).map((c) => (
                    <div key={c.id} className="cs-card" role="button" tabIndex={0} onClick={() => openCine("series", c.id)} onKeyDown={(e) => { if (e.key === "Enter") openCine("series", c.id); }}>
                      <span className="cs-fallback">{(c.name || "?")[0].toUpperCase()}</span>
                      {c.poster ? <img src={c.poster} alt={c.name} loading="lazy" referrerPolicy="no-referrer" onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }} /> : null}
                      <span className="cs-badge">Catalog{c.rating ? ` ★${c.rating}` : ""}</span>
                      <b>{c.name}</b>
                      <small>{c.year || ""}</small>
                      <button type="button" className="cs-remove" style={{ left: "auto", right: 4, color: isFav(`fav:cine:series:${c.id}`) ? "#ffd34d" : "rgba(255,255,255,.6)" }} aria-label={`${isFav(`fav:cine:series:${c.id}`) ? "Remove" : "Add"} ${c.name} ${isFav(`fav:cine:series:${c.id}`) ? "from" : "to"} favourites`} aria-pressed={isFav(`fav:cine:series:${c.id}`)} onClick={(e) => { e.stopPropagation(); toggleFav(`fav:cine:series:${c.id}`); }}>{isFav(`fav:cine:series:${c.id}`) ? "★" : "☆"}</button>
                    </div>
                  ))}
                </div>
              </div>
              {!loading && searchQuery && discoResults.length === 0 && !error && <div className="glass-empty-state"><strong>No signal found</strong><small>Try another title.</small></div>}
            </>
            ) : tab === "movies" || tab === "series" ? (
            <div className="cs-rail">
              <h3>{searchQuery ? "Results" : tab === "series" ? "Classic TV" : "Most downloaded classics"}</h3>
              <div className="cs-grid">
                {favVisible(results, (r) => `fav:ia:${r.id}`).map((r) => (
                  <div key={r.id} className="cs-card" role="button" tabIndex={0} onClick={() => openDetails(r)} onKeyDown={(e) => { if (e.key === "Enter") openDetails(r); }}>
                    <span className="cs-fallback">{(r.title || "?")[0].toUpperCase()}</span>
                    <img src={r.poster} alt={r.title} loading="lazy" referrerPolicy="no-referrer" onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }} />
                    <span className="cs-badge">Archive</span>
                    <b>{r.title}</b>
                    <small>{r.year || "Classic"}</small>
                    <button type="button" className="cs-remove" style={{ left: "auto", right: 4, color: isFav(`fav:ia:${r.id}`) ? "#ffd34d" : "rgba(255,255,255,.6)" }} aria-label={`${isFav(`fav:ia:${r.id}`) ? "Remove" : "Add"} ${r.title} ${isFav(`fav:ia:${r.id}`) ? "from" : "to"} favourites`} aria-pressed={isFav(`fav:ia:${r.id}`)} onClick={(e) => { e.stopPropagation(); toggleFav(`fav:ia:${r.id}`); }}>{isFav(`fav:ia:${r.id}`) ? "★" : "☆"}</button>
                  </div>
                ))}
              </div>
              {!loading && results.length === 0 && !error && <div className="glass-empty-state"><strong>No signal found</strong><small>Try another title.</small></div>}
            </div>
            ) : tab === "youtube" ? (
            <div className="cs-rail">
              <h3>{searchQuery ? "Long videos (15+ min)" : "Search YouTube above"}</h3>
              <div className="cs-grid">
                {favVisible(ytResults, (r) => `fav:yt:${r.id}`).map((r) => (
                  <div key={r.id} className="cs-card" role="button" tabIndex={0} onClick={() => playYtResult(r)} onKeyDown={(e) => { if (e.key === "Enter") playYtResult(r); }}>
                    <span className="cs-fallback">{(r.title || "?")[0].toUpperCase()}</span>
                    {r.thumb ? <img src={r.thumb} alt={r.title} loading="lazy" referrerPolicy="no-referrer" onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }} /> : null}
                    <span className="cs-badge cs-badge-yt">YouTube · {r.duration}</span>
                    <b>{r.title}</b>
                    <small>{r.channel}</small>
                    <button type="button" className="cs-remove" style={{ left: "auto", right: 4, color: isFav(`fav:yt:${r.id}`) ? "#ffd34d" : "rgba(255,255,255,.6)" }} aria-label={`${isFav(`fav:yt:${r.id}`) ? "Remove" : "Add"} ${r.title} ${isFav(`fav:yt:${r.id}`) ? "from" : "to"} favourites`} aria-pressed={isFav(`fav:yt:${r.id}`)} onClick={(e) => { e.stopPropagation(); toggleFav(`fav:yt:${r.id}`); }}>{isFav(`fav:yt:${r.id}`) ? "★" : "☆"}</button>
                  </div>
                ))}
              </div>
              {!loading && ytResults.length === 0 && !error && <div className="glass-empty-state"><strong>{searchQuery ? "No long videos found" : "Type a title to search YouTube"}</strong><small>Shorts and clips are filtered out.</small></div>}
            </div>
            ) : null}
            {(tab === "dailymotion" || tab === "peertube") && (
            <div className="cs-rail">
              <h3>{searchQuery ? `Full videos (20+ min) · ${tab === "dailymotion" ? "Dailymotion" : "PeerTube"}` : `Search ${tab === "dailymotion" ? "Dailymotion" : "PeerTube"} above`}</h3>
              <div className="cs-grid">
                {favVisible(tab === "dailymotion" ? dmResults : ptResults, (r) => `fav:${r.provider === "Dailymotion" ? "dm" : "pt"}:${r.id}`).map((r) => (
                  <div key={r.provider + r.id} className="cs-card" role="button" tabIndex={0} onClick={() => playEmbed(r)} onKeyDown={(e) => { if (e.key === "Enter") playEmbed(r); }}>
                    <span className="cs-fallback">{(r.title || "?")[0].toUpperCase()}</span>
                    {r.thumb ? <img src={r.thumb} alt={r.title} loading="lazy" referrerPolicy="no-referrer" onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }} /> : null}
                    <span className={`cs-badge ${r.provider === "Dailymotion" ? "cs-badge-dm" : "cs-badge-pt"}`}>{r.provider} · {r.duration}</span>
                    <b>{r.title}</b>
                    <small>{r.channel}</small>
                    <button
                      type="button"
                      className="cs-remove"
                      style={{ left: "auto", right: 4, color: isFav(`fav:${r.provider === "Dailymotion" ? "dm" : "pt"}:${r.id}`) ? "#ffd34d" : "rgba(255,255,255,.6)" }}
                      aria-label={`${isFav(`fav:${r.provider === "Dailymotion" ? "dm" : "pt"}:${r.id}`) ? "Remove" : "Add"} ${r.title} ${isFav(`fav:${r.provider === "Dailymotion" ? "dm" : "pt"}:${r.id}`) ? "from" : "to"} favourites`}
                      aria-pressed={isFav(`fav:${r.provider === "Dailymotion" ? "dm" : "pt"}:${r.id}`)}
                      onClick={(e) => { e.stopPropagation(); toggleFav(`fav:${r.provider === "Dailymotion" ? "dm" : "pt"}:${r.id}`); }}
                    >
                      {isFav(`fav:${r.provider === "Dailymotion" ? "dm" : "pt"}:${r.id}`) ? "★" : "☆"}
                    </button>
                  </div>
                ))}
              </div>
              {!loading && (tab === "dailymotion" ? dmResults : ptResults).length === 0 && !error && <div className="glass-empty-state"><strong>{searchQuery ? "Nothing long enough found" : "Type a title to search"}</strong><small>Only 20+ minute videos are listed.</small></div>}
            </div>
            )}
            {favOnly && favourites.length === 0 && (
              <div className="glass-empty-state">
                <strong>No favourites yet</strong>
                <small>Tap ☆ on any title to keep it here — saved on this device.</small>
              </div>
            )}
          </section>
        )}

        {/* Entrance state: openCine() blanks item + cine while the meta
            request is in flight, which used to render nothing at all. */}
        {mode === "details" && !item && !cine && (
          <section className="cs-details" aria-busy="true">
            <div className="cs-details-hero">
              <div className="yt-tv-skeleton-thumb" style={{ width: "min(240px,38vw)", aspectRatio: "2 / 3" }} aria-hidden="true" />
              <div>
                <span className="glass-overline">CATALOG</span>
                <h1>Loading…</h1>
                <div className="yt-tv-skeleton-line" style={{ width: "min(420px, 60%)" }} aria-hidden="true" />
                <p className="cs-hint">Fetching title details…</p>
              </div>
            </div>
          </section>
        )}

        {mode === "details" && item && (
          <section className="cs-details">
            <div className="cs-details-hero">
              <img src={item.poster} alt="" referrerPolicy="no-referrer" onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }} />
              <div>
                <span className="glass-overline">INTERNET ARCHIVE · {item.year || "CLASSIC"}</span>
                <h1>{item.title}</h1>
                <p>{item.description || "No synopsis available."}</p>
                {filesLoading && <small>Loading playable files…</small>}
                {!filesLoading && files.length > 0 && (
                  <div className="cs-file-row">
                    {files.map((f, i) => (
                      <button key={f.label + i} type="button" className={i === qualityIndex ? "is-active" : ""} onClick={() => setQualityIndex(i)}>{f.label}</button>
                    ))}
                  </div>
                )}
                <div className="cs-details-actions">
                  <button type="button" className="tv-primary" disabled={files.length === 0} onClick={() => startWatch()}>▶ Play now</button>
                  <button type="button" className="tv-secondary" onClick={playTrailer}>🎬 Trailer</button>
                  <button
                    type="button"
                    className="tv-secondary"
                    onClick={() => {
                      if (!item) return;
                      if (ottOpen()) return;
                      if (isAndroid()) csSearch(`${item.title} ${item.year || ""}`.trim());
                      else showNotice("OTT is available on Android");
                    }}
                  >
                    📱 CloudStream
                  </button>
                  <button type="button" className="tv-secondary" onClick={() => item && toggleBookmark(item)}>{item && isBookmarked(item.id) ? "★ In My List" : "☆ My List"}</button>
                  {item && (
                    <button
                      type="button"
                      className="tv-secondary"
                      aria-pressed={isFav(`fav:ia:${item.id}`)}
                      onClick={() => item && toggleFav(`fav:ia:${item.id}`)}
                    >
                      {isFav(`fav:ia:${item.id}`) ? "★ Favourites" : "☆ Favourites"}
                    </button>
                  )}
                  <button type="button" className="tv-secondary" aria-label={`Download ${currentFile?.label || "video"}`} disabled={files.length === 0 || downloading !== ""} onClick={() => currentFile && downloadFile(currentFile.url, currentFile.label)}>{downloading ? `Saving ${downloading}…` : `⬇ ${currentFile?.label || "Download"}`}</button>
                  <button type="button" className="tv-secondary" aria-label="Save video for offline viewing" disabled={files.length === 0 || dlProgress !== null} onClick={saveOffline}>{dlProgress ? `Saving ${dlProgress.pct}%` : "💾 Offline"}</button>
                  <button type="button" className="tv-secondary" onClick={() => { setMode("browse"); keepMenuOpen(); }}>Back</button>
                </div>
              </div>
            </div>
          </section>
        )}

        {mode === "details" && cine && (
          <section className="cs-details">
            {cine.background && <div className="cs-backdrop" style={{ backgroundImage: `url("${cine.background}")` }} aria-hidden="true" />}
            <div className="cs-details-hero">
              {cine.poster ? <img src={cine.poster} alt="" referrerPolicy="no-referrer" onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }} /> : null}
              <div>
                <span className="glass-overline">CATALOG · {(cine.type || "").toUpperCase()} · {cine.year || ""}</span>
                <h1>{cineLoading ? "Loading…" : cine.name}</h1>
                <p className="cs-meta-row">
                  {cine.rating ? <b>★ {cine.rating}</b> : null}
                  {cine.runtime ? <span>{cine.runtime}</span> : null}
                  {(cine.genres || []).map((g) => <span key={g} className="cs-genre">{g}</span>)}
                </p>
                <p>{cine.description || "No synopsis available."}</p>
                {(cine.cast || []).length > 0 && <p className="cs-cast">Cast: {cine.cast?.join(", ")}</p>}
                {cine.director && <p className="cs-cast">Director: {cine.director}</p>}
                <div className="cs-details-actions">
                  {cine.trailerId && <button type="button" className="tv-primary" onClick={playCineTrailer}>🎬 Trailer</button>}
                  <button
                    type="button"
                    className="tv-secondary"
                    onClick={() => {
                      if (ottOpen()) return;
                      if (isAndroid()) csSearch(`${cine.name} ${cine.year || ""}`.trim());
                      else showNotice("OTT is available on Android");
                    }}
                  >
                    📱 CloudStream
                  </button>
                  {iaMatchState !== "found" ? (
                    <button type="button" className="tv-secondary" disabled={iaMatchState === "checking"} onClick={checkIaMatch}>
                      {iaMatchState === "checking" ? "Checking Archive…" : "🔍 Free copy on Archive?"}
                    </button>
                  ) : (
                    <button type="button" className="tv-primary" onClick={() => iaMatch && openDetails(iaMatch)}>▶ Play free copy</button>
                  )}
                  <button type="button" className="tv-secondary" disabled={streamsState === "checking"} onClick={findStreams}>
                    {streamsState === "checking" ? "Searching uploads…" : "🎞 Find streams"}
                  </button>
                  <button
                    type="button"
                    className="tv-secondary"
                    onClick={() => toggleBookmark({ id: `cine:${cine.type}:${cine.id}`, title: cine.name, year: cine.year, description: cine.description || "", poster: cine.poster })}
                  >
                    {isBookmarked(`cine:${cine.type}:${cine.id}`) ? "★ In My List" : "☆ My List"}
                  </button>
                  <button
                    type="button"
                    className="tv-secondary"
                    aria-pressed={isFav(`fav:cine:${cine.type}:${cine.id}`)}
                    onClick={() => toggleFav(`fav:cine:${cine.type}:${cine.id}`)}
                  >
                    {isFav(`fav:cine:${cine.type}:${cine.id}`) ? "★ Favourites" : "☆ Favourites"}
                  </button>
                  <button type="button" className="tv-secondary" onClick={() => { setMode("browse"); keepMenuOpen(); }}>Back</button>
                </div>
                {streams.length > 0 && (
                  <div className="cs-stream-list">
                    <span className="glass-overline">FULL UPLOADS · TAP TO PLAY</span>
                    {streams.map((s) => (
                      <button key={s.key} type="button" className="cs-stream-row" onClick={s.play}>
                        <span className="cs-stream-dot" />
                        <span className="cs-stream-title">{s.title}</span>
                        <span className={`cs-badge ${s.badgeClass}`} style={{ position: "static" }}>{s.badge}</span>
                        <span className="cs-stream-meta">{s.meta}</span>
                        <span className="cs-stream-go">▶</span>
                      </button>
                    ))}
                  </div>
                )}
                {streamsState === "done" && streams.length === 0 && (
                  <p className="cs-hint">No full-length uploads surfaced — trailer + Archive copy are the options for this one.</p>
                )}
              </div>
            </div>
          </section>
        )}

        {mode === "watch" && (
          <section className={`cs-watch${menuOpen ? " menu-is-open" : " menu-is-hidden"}`} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", overflow: "hidden", background: "#000" }}>
            <div className="glass-video-background" style={{ background: "#000" }}>
              {embedSrc ? (
                <iframe key={embedSrc.url} src={embedSrc.url} title={embedSrc.title} style={{ width: "100%", height: "100%", border: 0, background: "#000" }} allow="autoplay; encrypted-media; fullscreen" allowFullScreen />
              ) : (
              <video
                ref={videoRef}
                src={src}
                playsInline
                controls={false}
                className={`cs-sub-${prefs.subSize}`}
                onPlay={keepMenuOpen}
                onPause={() => { persistProgress(); setContinueList(loadContinueWatching()); }}
                onEnded={() => {
                  // Auto-play next part (series) when enabled, else library.
                  if (prefs.autoplayNext && qualityIndex + 1 < files.length) {
                    const next = qualityIndex + 1;
                    setQualityIndex(next);
                    window.setTimeout(() => {
                      const el = videoRef.current;
                      if (!el) return;
                      try {
                        el.playbackRate = prefs.speed || 1;
                      } catch {}
                      el.play()?.catch(() => {});
                    }, 120);
                    showNotice(`Next: ${files[next]?.label || "part " + (next + 1)}`);
                    return;
                  }
                  if (item) {
                    removeContinueEntry(item.id);
                    saveWatched({ id: item.id, title: item.title, poster: item.poster, year: item.year });
                  }
                  setContinueList(loadContinueWatching());
                  setWatched(loadWatched());
                }}
                onError={() => showNotice("This file won't play — try another quality.")}
                style={{ width: "100%", height: "100%", objectFit: "contain", background: "#000" }}
              >
                {subs.map((s, i) => (
                  <track key={s.url + i} kind="subtitles" srcLang="en" label={s.label} src={s.url} />
                ))}
              </video>
              )}
              <div className="glass-video-shade" />
            </div>
            {embedSrc && menuOpen && (
              <div className="cs-controls" onClick={(e) => e.stopPropagation()}>
                <div className="cs-controls-top">
                  <button type="button" className="cs-btn" onClick={() => stopWatch("browse")} aria-label="Back">‹</button>
                  <div className="cs-title"><b>{embedSrc.title}</b><small>External player · use its own controls</small></div>
                </div>
                <div />
                <div />
              </div>
            )}
            {menuOpen && !embedSrc && (
              <PlayerControls
                videoRef={videoRef}
                title={item?.title || "Now playing"}
                subtitle={currentFile?.label}
                qualities={files}
                qualityIndex={qualityIndex}
                onQualityChange={changeQuality}
                onBack={() => stopWatch("details")}
                onCloseMenus={keepMenuOpen}
                subtitles={subs}
                subIndex={subIndex}
                onSubIndex={setSubIndex}
                subSize={prefs.subSize}
                onSubSize={(size) => updatePrefs({ subSize: size })}
                onUploadSub={(f) => {
                  subFileToTrack(f)
                    .then((t) => {
                      // Functional append: the render-time `subs.length` was
                      // stale when two tracks landed in the same tick.
                      setSubs((prev) => {
                        setSubIndex(prev.length);
                        return [...prev, t];
                      });
                      showNotice(`Subtitles: ${t.label}`);
                    })
                    .catch(() => showNotice("Could not read that subtitle file"));
                }}
                onUrlSub={(u) => {
                  subUrlToTrack(u)
                    .then((t) => {
                      setSubs((prev) => {
                        setSubIndex(prev.length);
                        return [...prev, t];
                      });
                      showNotice(`Subtitles: ${t.label}`);
                    })
                    .catch(() => showNotice("Could not load subtitles from URL"));
                }}
                onCast={() => {
                  const url = currentFile?.url;
                  if (!url) return;
                  if (!castSupported()) {
                    showNotice("Casting needs Chrome on the same Wi-Fi");
                    return;
                  }
                  castMedia({ url, title: item?.title || "Movie", poster: item?.poster, contentType: "video/mp4" })
                    .then(() => showNotice(`Casting ${item?.title || "movie"}…`))
                    .catch(() => showNotice("No Cast devices found"));
                }}
              />
            )}
          </section>
        )}

        {mode === "extensions" && (
          <section className="cs-browse">
            <div className="cs-rail">
              <h3>Installed repos · all plugins on</h3>
              <p className="cs-hint">
                {bootState === "loading"
                  ? "Refreshing curated repos…"
                  : "Pre-installed out of the box. Toggle individual plugins; .cs3 plugins execute in the Android app."}
              </p>
              {bootError && <div className="glass-player-error" style={{ position: "static" }}>{bootError}</div>}
              {repos.map((r) => (
                <div key={r.url} className="cs-repo">
                  <div style={{ flex: 1 }}>
                    <b>{r.name}</b>
                    <small className="cs-url">{r.url}</small>
                    <div className="cs-plugin-list">
                      {r.plugins.map((p) => {
                        const off = disabledPlugins.includes(pluginKey(r.url, p.name));
                        return (
                          <span key={p.name} className={`cs-plugin${off ? " is-off" : ""}`} title={p.description || p.name}>
                            {p.icon ? <img src={p.icon} alt="" loading="lazy" onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }} /> : <i>{(p.name || "?")[0]}</i>}
                            {p.name}{p.version ? ` v${p.version}` : ""}
                            <button
                              type="button"
                              aria-label={off ? `Enable ${p.name}` : `Disable ${p.name}`}
                              onClick={() => {
                                setPluginDisabled(r.url, p.name, !off);
                                setDisabledPlugins(loadDisabledPlugins());
                              }}
                            >
                              {off ? "○" : "●"}
                            </button>
                          </span>
                        );
                      })}
                      {r.plugins.length === 0 && <small>No plugin list parsed.</small>}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="cs-toggle is-on"
                    onClick={() => {
                      if (isAndroid()) csInstallRepo(r.url);
                      else showNotice("Installs into the CloudStream app (Android)");
                    }}
                  >
                    Open
                  </button>
                  {r.at > 0 && (
                    <button type="button" className="cs-toggle"                     aria-label={`Remove repository ${r.name}`}
                    onClick={() => { removeCustomRepo(r.url); setCustomRepos(loadCustomRepos()); }}>Remove</button>
                  )}
                </div>
              ))}
              <div className="cs-repo">
                <input
                  value={repoUrl}
                  onChange={(e) => setRepoUrl(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") addRepo(); }}
                  aria-label="Repository JSON URL"
                  placeholder="Paste repo.json URL to install…"
                  style={{ flex: 1, padding: "8px 12px", border: "1px solid rgba(255,255,255,.25)", borderRadius: 8, color: "#fff", background: "rgba(255,255,255,.06)", fontSize: 12 }}
                />
                <button type="button" className="cs-toggle is-on" disabled={repoBusy} onClick={addRepo}>{repoBusy ? "…" : "Install"}</button>
              </div>
            </div>
            <div className="cs-rail">
              <h3>Playback prefs</h3>
              <div className="cs-repo"><div><b>Default speed</b></div>
                <div style={{ display: "flex", gap: 1.2 }}>
                  {[1, 1.25, 1.5, 2].map((s) => (
                    <button key={s} type="button" className={`cs-toggle${prefs.speed === s ? " is-on" : ""}`} onClick={() => updatePrefs({ speed: s })}>{s}×</button>
                  ))}
                </div>
              </div>
              <div className="cs-repo"><div><b>Default quality</b></div>
                <div style={{ display: "flex", gap: 1.2 }}>
                  {(["best", "smallest"] as const).map((q) => (
                    <button key={q} type="button" className={`cs-toggle${prefs.quality === q ? " is-on" : ""}`} onClick={() => updatePrefs({ quality: q })}>{q}</button>
                  ))}
                </div>
              </div>
              <div className="cs-repo"><div><b>Auto-play next part</b><small>Series parts advance automatically</small></div>
                <button type="button" className={`cs-toggle${prefs.autoplayNext ? " is-on" : ""}`} onClick={() => updatePrefs({ autoplayNext: !prefs.autoplayNext })}>{prefs.autoplayNext ? "On" : "Off"}</button>
              </div>
              <div className="cs-repo"><div><b>Subtitle size</b></div>
                <div style={{ display: "flex", gap: 1.2 }}>
                  {(["s", "m", "l"] as const).map((s) => (
                    <button key={s} type="button" className={`cs-toggle${prefs.subSize === s ? " is-on" : ""}`} onClick={() => updatePrefs({ subSize: s })}>{s.toUpperCase()}</button>
                  ))}
                </div>
              </div>
              {usage && <p className="cs-hint">Offline storage: {usage}</p>}
            </div>
            <div className="cs-rail">
              <h3>Providers on this device</h3>
              <p className="cs-hint">Web-native providers, enabled by default. Toggle what Cinema and TV rows may use.</p>
              {WEB_PROVIDERS.map((p) => (
                <div key={p.id} className="cs-repo">
                  <div><b>{p.name}</b><small>{p.description}</small></div>
                  <button type="button" className={`cs-toggle${enabled[p.id] ? " is-on" : ""}`} onClick={() => toggleProvider(p.id)}>{enabled[p.id] ? "On" : "Off"}</button>
                </div>
              ))}
            </div>
          </section>
        )}

        {notice && <div className="glass-player-error" style={{ position: "absolute", left: "50%", bottom: 26, transform: "translateX(-50%)", width: "min(720px, calc(100% - 44px))", textAlign: "center" }}>{notice}</div>}
      </div>
    </main>
  );
}
