import { Bell, ChevronLeft, ChevronRight, CircleUserRound, Clapperboard, Clock3, Film, Home, Play, Plus, Search, Settings, Tv, UserRound, Wifi } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { catalog, type CineMeta } from "../lib/cinemeta";
import { isAndroid, openCloudStreamApp } from "../lib/cloudstream";
import type { MediaItem } from "../lib/ott";
import { ottOpen, ottReportContinue } from "../lib/ott";
import { navigate } from "../lib/navigate";
import { YT_ROW_PAUSED, ytApiFetch } from "../lib/ytApi";

const HERO_CROSSFADE_MS = 620;

const images = [
  "/manus-storage/aravind-sreekumar-nair-PrDG8d9_C_c-unsplash_f4a84302.jpg",
  "/manus-storage/pexels-danieljschwarz-34335198_49e99c7f.jpg",
  "/manus-storage/pexels-donaldtong94-55787_1f50dfca.jpg",
  "/manus-storage/pexels-friededia-30649280_9f46636f.jpg",
];

const platforms: { name: string; caption: string; className: string; logo?: string; logoFilter?: string }[] = [
  { name: "Netflix", caption: "Originals & more", className: "platform-netflix", logo: "https://cdn.simpleicons.org/netflix/E50914" },
  { name: "prime video", caption: "Included with Prime", className: "platform-prime", logo: "https://upload.wikimedia.org/wikipedia/commons/9/90/Prime_Video_logo_%282024%29.svg" },
  { name: "JioHotstar", caption: "Live · Sports · Stories", className: "platform-hotstar", logo: "https://upload.wikimedia.org/wikipedia/commons/4/40/JioHotstar_2025.png", logoFilter: "brightness(0) invert(1)" },
  { name: "SONY LIV", caption: "Premium entertainment", className: "platform-sonyliv", logo: "https://upload.wikimedia.org/wikipedia/commons/f/f7/SonyLIV_2020.png" },
  { name: "YouTube", caption: "Creators · Live · Music", className: "platform-youtube", logo: "https://cdn.simpleicons.org/youtube/FF0000" }
];

// Primary nav, Fire TV order: the five destinations a viewer expects, and
// nothing else. "My List" is not a top-level destination here, so it is out of
// the primary nav entirely (the hero keeps its own My list action). Search is a
// local view of this page: it filters the rows already on screen and never
// leaves for the YouTube search surface.
type TVSection = "Home" | "TV Shows" | "Movies";

interface NavTab {
  id: TVSection | "Search" | "Live TV";
  label: string;
  icon: LucideIcon;
  ariaLabel: string;
  // Only Live TV leaves the page; Search and the two browse tabs stay here.
  route?: string;
}

const NAV_TABS: NavTab[] = [
  { id: "Home", label: "Home", icon: Home, ariaLabel: "Go to Home" },
  { id: "Search", label: "Search", icon: Search, ariaLabel: "Open search" },
  { id: "TV Shows", label: "TV Shows", icon: Clapperboard, ariaLabel: "Browse TV Shows" },
  { id: "Movies", label: "Movies", icon: Film, ariaLabel: "Browse Movies" },
  { id: "Live TV", label: "Live TV", icon: Tv, ariaLabel: "Open Live TV", route: "/livetv" }
];

interface YtHistoryRecord {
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

function readContinueWatching(): YtHistoryRecord[] {
  try {
    const raw = JSON.parse(localStorage.getItem("aura_yt_watchtime_data") || "[]") as YtHistoryRecord[];
    if (!Array.isArray(raw)) return [];
    return raw.filter((r) => {
      if (!r || !r.id || (r.watchedSeconds || 0) < 2) return false;
      if (r.isLive) return true; // live has no measurable duration — always continuable
      const dur = r.durationSeconds || 0;
      return dur <= 0 || r.watchedSeconds < dur * 0.95;
    });
  } catch {
    return [];
  }
}

function formatLeft(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  if (m >= 60) return `${Math.floor(m / 60)}h ${m % 60}m left`;
  return `${m}m left`;
}

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

// Entrance animations are decoration, so the OS "reduce motion" setting wins:
// the class hooks below are simply left off, with no CSS of their own. Read
// once during the first render (not in an effect) so a page that DOES animate
// never flashes in reduced state first.
function useReducedMotion() {
  const [reduced, setReduced] = useState(() =>
    typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mql = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduced(mql.matches);
    mql.addEventListener?.("change", sync);
    return () => mql.removeEventListener?.("change", sync);
  }, []);
  return reduced;
}

// Local search matcher: one rule for every row, card and history entry, so the
// popover narrows the page in place instead of querying anything remote.
function matchesQuery(item: { title: string; channelTitle?: string; meta?: string }, query: string) {
  return [item.title, item.channelTitle, item.meta].some((value) => (value || "").toLowerCase().includes(query));
}

// Hub rows: HAND-VERIFIED asset map (portrait HQ posters + landscape
// episode stills, every image eyes-checked). Zero runtime roulette, zero
// API calls — deterministic, instant, never cropped wrong.
interface HubItem {
  id: string;
  title: string;
  channelTitle: string;
  meta?: string;
  thumbnail: string;
  backdrop?: string;
  rank?: number;
  tag?: string;
  isLive?: boolean;
  // Films read differently from shows in the hero line, so the catalog marks
  // what it brought in.
  kind?: "show" | "movie";
}
interface HubRow {
  title: string;
  items: HubItem[];
  note?: string;
}
interface VerifiedShow {
  id: string;
  title: string;
  network: string;
  meta: string;
  poster: string;
  still: string;
}
const IMG = "https://static.tvmaze.com/uploads/images/original_untouched";
const VERIFIED_ROWS: { title: string; shows: VerifiedShow[] }[] = [
  {
    title: "Netflix Spotlight",
    shows: [
      { id: "tv-41322", title: "Delhi Crime", network: "Netflix", meta: "★ 7.2 · Drama / Crime · 2019", poster: `${IMG}/188/470620.jpg`, still: `${IMG}/189/472718.jpg` },
      { id: "tv-56786", title: "Heeramandi: The Diamond Bazaar", network: "Netflix", meta: "Drama / Romance · 2024", poster: `${IMG}/513/1283520.jpg`, still: `${IMG}/517/1292635.jpg` },
      { id: "tv-75079", title: "IC 814: The Kandahar Hijack", network: "Netflix", meta: "Thriller · 2024", poster: `${IMG}/532/1331335.jpg`, still: `${IMG}/533/1333465.jpg` },
      { id: "tv-71748", title: "Kaala Paani", network: "Netflix", meta: "Drama / Thriller · 2023", poster: `${IMG}/481/1204191.jpg`, still: `${IMG}/481/1204379.jpg` },
      { id: "tv-71249", title: "The Railway Men", network: "Netflix", meta: "★ 7.3 · Thriller / History · 2023", poster: `${IMG}/487/1218387.jpg`, still: `${IMG}/487/1218571.jpg` },
      { id: "tv-18197", title: "Sacred Games", network: "Netflix", meta: "★ 7.5 · Drama / Action · 2018", poster: `${IMG}/204/511629.jpg`, still: "" },
      { id: "tv-52027", title: "Mismatched", network: "Netflix", meta: "Drama / Comedy · 2020", poster: `${IMG}/284/711038.jpg`, still: "" },
      { id: "tv-70177", title: "Guns & Gulaabs", network: "Netflix", meta: "Drama / Comedy · 2023", poster: `${IMG}/471/1178000.jpg`, still: "" },
      { id: "tv-64999", title: "Khakee: The Bihar Chapter", network: "Netflix", meta: "Drama / Action · 2022", poster: `${IMG}/429/1073361.jpg`, still: "" },
      { id: "tv-65856", title: "Trial by Fire", network: "Netflix", meta: "Drama / Crime · 2023", poster: `${IMG}/441/1103289.jpg`, still: "" }
    ]
  },
  {
    title: "Prime Spotlight",
    shows: [
      { id: "tv-39868", title: "Mirzapur", network: "Prime Video", meta: "★ 7.6 · Drama / Action · 2018", poster: `${IMG}/619/1549499.jpg`, still: `${IMG}/399/998978.jpg` },
      { id: "tv-47014", title: "Panchayat", network: "Prime Video", meta: "Drama / Comedy · 2020", poster: `${IMG}/517/1293627.jpg`, still: `${IMG}/250/625678.jpg` },
      { id: "tv-66905", title: "Farzi", network: "Prime Video", meta: "Crime / Thriller · 2023", poster: `${IMG}/446/1115765.jpg`, still: `${IMG}/446/1115798.jpg` },
      { id: "tv-55489", title: "Aspirants", network: "Prime Video", meta: "Drama · 2021", poster: `${IMG}/632/1582225.jpg`, still: `${IMG}/501/1253042.jpg` },
      { id: "tv-47606", title: "Paatal Lok", network: "Prime Video", meta: "★ 7.6 · Drama / Crime · 2020", poster: `${IMG}/254/635178.jpg`, still: `${IMG}/256/642404.jpg` },
      { id: "tv-43728", title: "The Family Man", network: "Prime Video", meta: "★ 6.9 · Drama / Action · 2019", poster: `${IMG}/599/1498893.jpg`, still: "" },
      { id: "tv-41207", title: "Made in Heaven", network: "Prime Video", meta: "Drama / Romance · 2019", poster: `${IMG}/472/1180990.jpg`, still: "" },
      { id: "tv-52905", title: "Tandav", network: "Prime Video", meta: "Drama · 2021", poster: `${IMG}/292/731549.jpg`, still: "" },
      { id: "tv-34269", title: "Breathe", network: "Prime Video", meta: "★ 6.8 · Drama / Crime · 2018", poster: `${IMG}/141/353518.jpg`, still: "" },
      { id: "tv-30403", title: "Inside Edge", network: "Prime Video", meta: "Drama / Sports · 2017", poster: `${IMG}/380/952378.jpg`, still: "" }
    ]
  }
];

function buildHubRows(): HubRow[] {
  return VERIFIED_ROWS.map((row) => ({
    title: row.title,
    items: row.shows.map((s, i) => ({
      id: s.id,
      title: s.title,
      channelTitle: s.network,
      meta: s.meta,
      thumbnail: s.poster,
      backdrop: s.still,
      rank: i + 1,
      tag: `#${i + 1} · ${row.title}`
    }))
  }));
}

// Movies / series from Stremio Cinemeta (keyless, no YouTube quota) are mapped
// onto the very same item shape the verified map uses, so one renderer draws
// every row: the 7-column grid, the card markup and the focus order stay
// identical no matter which tab a rail came from.
function toCineItem(meta: CineMeta): HubItem {
  const isMovie = meta.type === "movie";
  return {
    id: `cine-${meta.type}-${meta.id}`,
    title: meta.name,
    channelTitle: isMovie ? "Movie" : "Series",
    meta: [meta.year, meta.rating ? `★ ${meta.rating}` : "", (meta.genres || []).slice(0, 2).join(" / "), meta.runtime || ""].filter(Boolean).join(" · "),
    thumbnail: meta.poster,
    backdrop: meta.background,
    kind: isMovie ? "movie" : "show",
    tag: `${isMovie ? "Featured film" : "Featured series"}${meta.year ? ` · ${meta.year}` : ""}`
  };
}

// ---------------------------------------------------------------------------
// Browse page depth: one deterministic 30-title pick set, then curated rails
// ---------------------------------------------------------------------------
// A browse tab has to look like a catalogue, not a preview: 56 titles per page
// (30 picks + 26 across the remaining rails), all unique, all from the same
// keyless Cinemeta top feed the page already used.
//
// The picks are "random" but not chaotic: the shuffle is seeded from the
// calendar day and the tab, so the same 30 titles are on screen all day and
// across every remount, yet the set is different tomorrow and different
// between TV Shows and Movies. Unseeded shuffling would reshuffle on every
// tab switch, which reads as a bug on a TV.
const CINE_PICKS = 30;
const CINE_RAIL_SIZE = 14; // two full screens of the 7-column grid
const CINE_TOTAL = 56;
const CINE_PAGES = 3;
const CINE_SKIP_STEP = 100;

const CINE_PICK_ROW: Record<"movie" | "series", string> = {
  movie: "Picked for you today",
  series: "Picked for you today"
};

const CINE_RAIL_TITLES: Record<"movie" | "series", string[]> = {
  movie: ["Now Showing", "Top Rated Films", "Recently Added"],
  series: ["Trending Series", "Top Rated Series", "Recently Added"]
};

function seedFromDay(tab: string): number {
  const day = new Date().toISOString().slice(0, 10);
  let hash = 2166136261;
  for (const ch of `${day}:${tab}`) {
    hash ^= ch.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleSeeded<T>(list: T[], seed: number): T[] {
  const out = list.slice();
  const next = mulberry32(seed);
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// Deep catalog read: one top page is 100 items, but a partial/short response
// must still fill the page, so walk `skip` until there is enough to choose from
// or the feed stops answering.
async function fetchCatalogDeep(type: "movie" | "series"): Promise<CineMeta[]> {
  const byId = new Map<string, CineMeta>();
  for (let page = 0; page < CINE_PAGES; page++) {
    const batch = await catalog(type, { skip: page * CINE_SKIP_STEP });
    for (const meta of batch) {
      if (meta.id && !byId.has(meta.id)) byId.set(meta.id, meta);
    }
    if (byId.size >= CINE_TOTAL || batch.length === 0) break;
  }
  return Array.from(byId.values());
}

// 30 picks + the remainder chunked into full 14-tile rails. Every id is
// claimed once, so no title can appear twice on a page.
function buildCineRows(type: "movie" | "series", metas: CineMeta[]): HubRow[] {
  const seed = seedFromDay(type);
  const pool = metas.filter((m) => m.id && m.name);
  const picks = shuffleSeeded(pool, seed).slice(0, CINE_PICKS);
  const pickedIds = new Set(picks.map((m) => m.id));
  const rest = shuffleSeeded(pool.filter((m) => !pickedIds.has(m.id)), seed ^ 0x9e3779b9).slice(0, Math.max(0, CINE_TOTAL - CINE_PICKS));
  const rows: HubRow[] = [{ title: CINE_PICK_ROW[type], items: picks.map(toCineItem) }];
  for (let i = 0; i < rest.length; i += CINE_RAIL_SIZE) {
    const chunk = rest.slice(i, i + CINE_RAIL_SIZE);
    const index = rows.length - 1;
    rows.push({ title: CINE_RAIL_TITLES[type][index % CINE_RAIL_TITLES[type].length], items: chunk.map(toCineItem) });
  }
  return rows;
}

// Posters + stills of the hand-verified rails. Computed at module load so
// warming can start on the very first mount, before any fetch resolves.
const VERIFIED_IMAGES: string[] = Array.from(
  new Set(VERIFIED_ROWS.flatMap((row) => row.shows.flatMap((s) => [s.poster, s.still]).filter(Boolean)))
);

// ---------------------------------------------------------------------------
// Invisible poster / backdrop preloading
// ---------------------------------------------------------------------------
// Every tile on this page paints from a CSS background or a bare <img>, so the
// browser only meets each URL at the instant React mounts it — one round trip
// per tile and a visible pop-in. Warming the identical URL from a detached
// Image object puts the bytes in the HTTP cache first, so the real element
// paints on its first frame.
//
// Properties this design relies on:
// - nothing is appended to the DOM, so the visible UI, the 7-column rails and
//   the focus order are untouched;
// - the loader never touches React state, so there is no update-after-unmount
//   path to get wrong, and a warm failure can never break the row it belongs to;
// - every attempt is bounded (parallel cap, session budget, own timeout) and
//   releases its request on completion, failure, timeout or unmount.

const PRELOAD_PARALLEL = 6;
const PRELOAD_BUDGET = 160;
const PRELOAD_TIMEOUT_MS = 8000;

interface PreloadOwner {
  alive: boolean;
  queued: Set<string>;
  active: Set<HTMLImageElement>;
}

interface PreloadTask {
  url: string;
  priority: number;
  owner: PreloadOwner | null;
}

interface PreloadRun {
  url: string;
  owner: PreloadOwner | null;
  timeout: number;
}

// One attempt per URL per session: a remount (route back to /next) must not
// refetch what is already cached, and a 404 must not be retried every render.
const preloadSettled = new Set<string>();
let preloadEnqueued = 0;
let waiting: PreloadTask[] = [];
const running = new Map<HTMLImageElement, PreloadRun>();
let pumpHandle: number | null = null;
let pumping = false;

function releasePreload(img: HTMLImageElement, retryable: boolean) {
  const run = running.get(img);
  if (!run) return;
  running.delete(img);
  window.clearTimeout(run.timeout);
  img.onload = null;
  img.onerror = null;
  // Drop the request instead of parking a finished image: no lingering socket,
  // no lingering decoder, nothing for the GC to chase.
  try {
    img.removeAttribute("src");
  } catch {}
  run.owner?.active.delete(img);
  // A timeout or an aborted mount frees its URL for a later attempt; a real
  // network failure stays settled so a dead host is never hammered.
  if (retryable) preloadSettled.delete(run.url);
  if (!pumping) schedulePump();
}

function startPreload(task: PreloadTask) {
  const img = new Image();
  img.decoding = "async";
  task.owner?.queued.delete(task.url);
  const run: PreloadRun = {
    url: task.url,
    owner: task.owner,
    timeout: window.setTimeout(() => releasePreload(img, true), PRELOAD_TIMEOUT_MS)
  };
  running.set(img, run);
  task.owner?.active.add(img);
  img.onload = () => releasePreload(img, false);
  img.onerror = () => releasePreload(img, false);
  try {
    img.src = task.url;
  } catch {
    releasePreload(img, false);
  }
}

function pumpPreloads() {
  pumpHandle = null;
  pumping = true;
  try {
    while (running.size < PRELOAD_PARALLEL) {
      const index = waiting.findIndex((task) => !task.owner || task.owner.alive);
      if (index < 0) return;
      const [task] = waiting.splice(index, 1);
      startPreload(task);
    }
  } finally {
    pumping = false;
  }
}

function cancelPump() {
  if (pumpHandle === null) return;
  // The handle may belong to either scheduler, so both cancel paths run; each
  // ignores an id it never issued.
  if (typeof window.cancelIdleCallback === "function") window.cancelIdleCallback(pumpHandle);
  window.clearTimeout(pumpHandle);
  pumpHandle = null;
}

function schedulePump() {
  if (pumpHandle !== null || waiting.length === 0) return;
  if (typeof window.requestIdleCallback === "function") {
    pumpHandle = window.requestIdleCallback(pumpPreloads, { timeout: 200 });
  } else {
    // Plenty of TV WebViews ship no requestIdleCallback; a short timer keeps
    // warming alive instead of silently stalling the whole queue.
    pumpHandle = window.setTimeout(pumpPreloads, 16);
  }
}

function enqueuePreloads(urls: string[], priority: number, owner: PreloadOwner) {
  let queued = false;
  for (const raw of urls) {
    const url = (raw || "").trim();
    if (!url || preloadSettled.has(url)) continue;
    if (preloadEnqueued >= PRELOAD_BUDGET) break;
    preloadSettled.add(url);
    preloadEnqueued++;
    owner.queued.add(url);
    waiting.push({ url, priority, owner });
    queued = true;
  }
  if (!queued) return;
  // Stable sort, so equal priorities keep catalog order.
  waiting.sort((a, b) => a.priority - b.priority);
  schedulePump();
}

function useImagePreload(urls: string[], priority: number) {
  const latest = useRef(urls);
  latest.current = urls;
  // The array is rebuilt on every render; its joined contents are the real
  // dependency, so an identical set of urls never restarts the work.
  const key = urls.join("|");
  useEffect(() => {
    const owner: PreloadOwner = { alive: true, queued: new Set(), active: new Set() };
    enqueuePreloads(latest.current, priority, owner);
    return () => {
      owner.alive = false;
      // Hand back every url this owner still holds so a later mount can warm
      // it, then drop its in-flight requests.
      owner.queued.forEach((url) => preloadSettled.delete(url));
      waiting = waiting.filter((task) => task.owner !== owner);
      owner.queued.clear();
      owner.active.forEach((img) => releasePreload(img, true));
      // Last owner gone: no callback left holding the queue.
      if (waiting.length === 0 && running.size === 0) cancelPump();
    };
  }, [key, priority]);
}

// Landscape still fetcher kept as fallback (verified map above needs no fetch).

function persistHub(rows: HubRow[]) {
  try {
    if (rows.length > 0) localStorage.setItem("aura_hub_rows_tv_snapshot", JSON.stringify({ at: Date.now(), rows }));
  } catch {}
}

async function fetchHubRows(): Promise<HubRow[]> {
  // Verified map is primary: deterministic, instant, zero API.
  return buildHubRows();
}

// Genre rows, resolved live via TVMaze (free, keyless). HQ originals only,
// spotlight IDs excluded so nothing repeats.
async function fetchGenreRow(title: string, query: string, exclude: Set<string>): Promise<HubRow> {
  try {
    const res = await fetch(`https://api.tvmaze.com/search/shows?q=${encodeURIComponent(query)}`);
    if (!res.ok) return { title, items: [] };
    const data = await res.json();
    const items: HubItem[] = [];
    for (const entry of (Array.isArray(data) ? data : []) as any[]) {
      const show = entry.show;
      if (!show?.id || exclude.has(`tv-${show.id}`)) continue;
      const poster = show.image?.original || "";
      if (!poster || !show.name) continue;
      const net = show.network?.name || show.webChannel?.name || "";
      items.push({
        id: `tv-${show.id}`,
        title: show.name,
        channelTitle: net || "TV",
        meta: [show.rating?.average ? `★ ${show.rating.average.toFixed(1)}` : "", (show.genres || []).slice(0, 2).join(" / "), show.premiered?.slice(0, 4) || ""].filter(Boolean).join(" · "),
        thumbnail: poster
      });
      if (items.length >= 10) break;
    }
    return { title, items };
  } catch {
    return { title, items: [] };
  }
}

// YouTube picks row: 5 recommendations, paused until explicitly resumed.
async function fetchYtRow(): Promise<HubRow> {
  if (YT_ROW_PAUSED) {
    return { title: "YouTube Picks", items: [], note: "Paused — resumes on your word" };
  }
  try {
    const res = await ytApiFetch(
      `https://www.googleapis.com/youtube/v3/videos?part=snippet&chart=mostPopular&regionCode=IN&maxResults=5`
    );
    if (!res.ok) return { title: "YouTube Picks", items: [] };
    const data = await res.json();
    const items: HubItem[] = (data?.items || [])
      .filter((i: any) => typeof i.id === "string" && i.snippet?.title)
      .map((i: any) => ({
        id: i.id as string,
        title: i.snippet.title as string,
        channelTitle: (i.snippet.channelTitle || "YouTube") as string,
        meta: "Trending on YouTube",
        thumbnail: (i.snippet.thumbnails?.maxres?.url || i.snippet.thumbnails?.high?.url || i.snippet.thumbnails?.medium?.url || "") as string
      }))
      .filter((v: HubItem) => v.thumbnail);
    return { title: "YouTube Picks", items };
  } catch {
    return { title: "YouTube Picks", items: [] };
  }
}

const descriptions = [
  "A quiet journey through open water, warm light, and the places that make us feel at home.",
  "When the city slows down, every frame becomes a story worth staying for.",
  "A fresh collection of films and series, selected for your evening.",
];

export default function TVHome() {
  const [section, setSection] = useState<TVSection>("Home");
  const [selected, setSelected] = useState(0);
  const [heroImageIndex, setHeroImageIndex] = useState(0);
  const [incomingHeroIndex, setIncomingHeroIndex] = useState<number | null>(null);
  const incomingHeroRef = useRef<number | null>(null);
  const selectedRef = useRef(0);
  const audioContextRef = useRef<AudioContext | null>(null);
  const pageRef = useRef<HTMLElement | null>(null);
  const [heroDirection, setHeroDirection] = useState<"left" | "right">("right");
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const searchTabRef = useRef<HTMLButtonElement | null>(null);
  const reduceMotion = useReducedMotion();
  const [notice, setNotice] = useState("");
  const now = useMemo(() => new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", hour: "numeric", minute: "2-digit" }).format(new Date()), []);

  const handlePageKey = (event: React.KeyboardEvent<HTMLElement>) => {
    const page = pageRef.current;
    if (!page) return;
    // The search field owns Enter, Escape and the arrow keys while it is open;
    // swallowing them here would strand the page scroll and the local results.
    if (searchOpen && (event.target as HTMLElement | null)?.tagName === "INPUT") return;
    const step = Math.max(240, page.clientHeight * 0.72);
    const actions: Record<string, () => void> = {
      ArrowDown: () => page.scrollBy({ top: step, behavior: "smooth" }),
      PageDown: () => page.scrollBy({ top: step, behavior: "smooth" }),
      ArrowUp: () => page.scrollBy({ top: -step, behavior: "smooth" }),
      PageUp: () => page.scrollBy({ top: -step, behavior: "smooth" }),
      Home: () => page.scrollTo({ top: 0, behavior: "smooth" }),
      End: () => page.scrollTo({ top: page.scrollHeight, behavior: "smooth" })
    };
    const action = actions[event.key];
    if (!action) return;
    event.preventDefault();
    action();
  };

  const playCue = (type: "hero" | "menu") => {
    if (typeof window === "undefined") return;
    const AudioContextClass = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return;
    const context = audioContextRef.current ?? new AudioContextClass();
    audioContextRef.current = context;
    if (context.state === "suspended") void context.resume();
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const start = context.currentTime;
    oscillator.type = "triangle";
    oscillator.frequency.setValueAtTime(type === "hero" ? 520 : 680, start);
    oscillator.frequency.exponentialRampToValueAtTime(type === "hero" ? 760 : 470, start + (type === "hero" ? .16 : .08));
    gain.gain.setValueAtTime(.0001, start);
    gain.gain.exponentialRampToValueAtTime(type === "hero" ? .065 : .045, start + .012);
    gain.gain.exponentialRampToValueAtTime(.0001, start + (type === "hero" ? .2 : .12));
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(start);
    oscillator.stop(start + (type === "hero" ? .22 : .14));
  };

  useEffect(() => {
    const next = selected % slideCount;
    if (next === heroImageIndex || incomingHeroRef.current === next) return;
    incomingHeroRef.current = next;
    setIncomingHeroIndex(next);
    // Time-based commit (not animationend): dropped animation events and
    // reduced-motion (animation:none) used to strand the incoming layer.
    const commit = window.setTimeout(() => {
      setHeroImageIndex(next);
      incomingHeroRef.current = null;
      setIncomingHeroIndex(null);
    }, HERO_CROSSFADE_MS);
    return () => window.clearTimeout(commit);
  }, [selected, heroImageIndex]);

  useEffect(() => {
    selectedRef.current = selected;
  }, [selected]);

  // A tab change re-points the hero at a different catalog, so the rotation
  // restarts from the first slide instead of resuming mid-crossfade on a
  // source list that no longer exists.
  useEffect(() => {
    incomingHeroRef.current = null;
    setIncomingHeroIndex(null);
    setHeroImageIndex(0);
    selectedRef.current = 0;
    setSelected(0);
  }, [section]);

  useEffect(() => {
    const rotation = window.setInterval(() => {
      const next = (selectedRef.current + 1) % slideCountRef.current;
      setHeroDirection("right");
      selectedRef.current = next;
      setSelected(next);
    }, 4500);
    return () => window.clearInterval(rotation);
  }, []);

  useEffect(() => () => {
    if (audioContextRef.current && audioContextRef.current.state !== "closed") void audioContextRef.current.close();
  }, []);

  const showNotice = (text: string) => {
    setNotice(text);
    window.setTimeout(() => setNotice(""), 1800);
  };

  // Real Continue Watching from YouTube watch history (shared localStorage).
  // Refreshes whenever /next regains focus (e.g. back from /youtube).
  const [continueWatching, setContinueWatching] = useState<YtHistoryRecord[]>(() => readContinueWatching());
  useEffect(() => {
    const refresh = () => setContinueWatching(readContinueWatching());
    refresh();
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);

  // Mirror the same progress into the native OTT module (Android shell) via
  // the existing reportContinue bridge. Best-effort and inert everywhere
  // else — window.OTT is absent on web, so this is a no-op there. Reports
  // an empty list when there is no history, which clears stale rows.
  useEffect(() => {
    const items: MediaItem[] = continueWatching.slice(0, 12).map((r) => {
      const dur = r.durationSeconds || 0;
      const progress = dur > 0 ? Math.min(1, Math.max(0, r.watchedSeconds / dur)) : r.isLive ? 1 : 0;
      return {
        id: r.id,
        title: r.title,
        poster: r.thumbnail,
        provider: r.channelTitle,
        progress,
        duration: dur || undefined
      };
    });
    ottReportContinue(items);
  }, [continueWatching]);

  // Jump to YouTube and resume exactly where history left off.
  // SPA navigation (no reload) so fullscreen survives the move.
  const resumeOnYouTube = (record: YtHistoryRecord) => {
    try {
      localStorage.setItem("aura_yt_resume_request", JSON.stringify({ id: record.id }));
    } catch {}
    navigate("/youtube");
  };

  // Live catalog rows for the hub.
  // Seeded instantly from the last-good snapshot (localStorage), then
  // refreshed in background — posters show even offline or first paint.
  const [hubRows, setHubRows] = useState<HubRow[]>(() => {
    try {
      const snap = localStorage.getItem("aura_hub_rows_tv_snapshot");
      if (snap) {
        const parsed = JSON.parse(snap) as { rows?: HubRow[] };
        if (Array.isArray(parsed?.rows) && parsed.rows.length > 0) return parsed.rows;
      }
    } catch {}
    return [];
  });
  const [hubLoading, setHubLoading] = useState(true);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const verified = buildHubRows();
      if (!cancelled) {
        setHubRows(verified);
        persistHub(verified);
      }
      const exclude = new Set(verified.flatMap((r) => r.items.map((i) => i.id)));
      const genreDefs = [
        ["Comedies", "comedy"],
        ["Crime & Thriller", "crime"],
        ["Action & Adventure", "action"],
        ["Sci-Fi Worlds", "science-fiction"],
        ["Romance", "romance"],
        ["Horror Nights", "horror"]
      ] as [string, string][];
      const [genreRows, ytRow] = await Promise.all([
        Promise.all(genreDefs.map(([title, q]) => fetchGenreRow(title, q, exclude))),
        fetchYtRow()
      ]);
      if (cancelled) return;
      const all = [ytRow, ...verified, ...genreRows].filter((r) => r.items.length > 0 || r.note);
      setHubRows(all);
      persistHub(all);
      setHubLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Movies / TV Shows browse rails. Stremio Cinemeta, keyless and quota-free
  // (the same two calls /cinema already makes). Fetched once, on the first
  // visit to either tab, and kept for the rest of the mount.
  const [cineRows, setCineRows] = useState<{ movies: CineMeta[]; series: CineMeta[] }>({ movies: [], series: [] });
  const [cineStatus, setCineStatus] = useState<"idle" | "loading" | "done">("idle");
  const cineRequestedRef = useRef(false);
  const cineTrailersRef = useRef(new Map<string, string>());
  // "idle" counts as busy on a browse tab, so the first paint there shows the
  // loading rail instead of flashing the "unavailable" one.
  const cineBusy = section !== "Home" && cineStatus !== "done";
  useEffect(() => {
    if (section === "Home" || cineRequestedRef.current) return;
    cineRequestedRef.current = true;
    let cancelled = false;
    setCineStatus("loading");
    (async () => {
      // Paged, not a single top call: 56 unique titles per tab is more than one
      // short response can promise.
      const [movies, series] = await Promise.all([
        fetchCatalogDeep("movie").catch(() => [] as CineMeta[]),
        fetchCatalogDeep("series").catch(() => [] as CineMeta[])
      ]);
      if (cancelled) return;
      // Trailers are the only thing a catalog tile may hand to YouTube, so the
      // id is looked up on click instead of written to storage up front.
      const trailers = new Map<string, string>();
      for (const meta of [...movies, ...series]) {
        if (meta.trailerId) trailers.set(`cine-${meta.type}-${meta.id}`, meta.trailerId);
      }
      cineTrailersRef.current = trailers;
      setCineRows({ movies, series });
      setCineStatus("done");
      // Both catalogs empty means the host never answered, so the next visit
      // to a browse tab is allowed to ask again.
      if (movies.length === 0 && series.length === 0) cineRequestedRef.current = false;
    })();
    return () => {
      cancelled = true;
    };
  }, [section]);

  // Hero stage: 5 rotating spotlights from the Spotlight rows only
  // (round-robin Netflix/Prime mix). Category + YouTube rows stay on rails.
  // On Movies the same stage is fed by the film catalog, so the hero always
  // belongs to the tab it is sitting under.
  const heroSlides: HubItem[] = useMemo(() => {
    if (section === "Movies") {
      const films = cineRows.movies.slice(0, 5).map(toCineItem);
      return [...films.filter((f) => f.backdrop), ...films.filter((f) => !f.backdrop)];
    }
    const spotRows = hubRows.filter((r) => r.title.includes("Spotlight"));
    const out: HubItem[] = [];
    const seen = new Set<string>();
    const maxLen = Math.max(...spotRows.map((r) => r.items.length), 0);
    for (let i = 0; i < maxLen && out.length < 5; i++) {
      for (const row of spotRows) {
        const item = row.items[i];
        if (item && !seen.has(item.id)) {
          seen.add(item.id);
          out.push(item);
          if (out.length >= 5) break;
        }
      }
    }
    return [...out.filter((s) => s.backdrop), ...out.filter((s) => !s.backdrop)];
  }, [section, hubRows, cineRows]);
  const slideCount = heroSlides.length > 0 ? heroSlides.length : 3;
  // Single full-bleed landscape still per slide — never a sliced collage,
  // never a cropped portrait. Falls back to house art with no slides.
  const bgSources: string[] = heroSlides.length > 0
    ? heroSlides.map((s) => s.backdrop || s.thumbnail)
    : images;
  const slideCountRef = useRef(3);
  slideCountRef.current = slideCount;

  // Rows for the active tab. Home keeps every row it has always shown. Both
  // browse tabs are pure catalogues: the fetched Cinemeta set only — 30 daily
  // picks plus filled rails. The verified Netflix/Prime/TVMaze rows stay on
  // Home, so TV Shows never shows a hand-written title.
  const cineBrowseRows: Record<"movie" | "series", HubRow[]> = useMemo(
    () => ({ movie: buildCineRows("movie", cineRows.movies), series: buildCineRows("series", cineRows.series) }),
    [cineRows]
  );
  const sectionRows: HubRow[] = useMemo(() => {
    if (section === "Movies") return cineBrowseRows.movie;
    if (section === "TV Shows") return cineBrowseRows.series;
    return hubRows;
  }, [section, hubRows, cineBrowseRows]);

  // Local search: the query narrows the rows already on this page. No request
  // leaves the page and no YouTube search surface is ever opened from here.
  const query = searchQuery.trim().toLowerCase();
  const visibleRows: HubRow[] = useMemo(() => {
    if (!query) return sectionRows;
    return sectionRows
      .map((row) => ({ ...row, items: row.items.filter((item) => matchesQuery(item, query)) }))
      .filter((row) => row.items.length > 0);
  }, [sectionRows, query]);
  // Continue Watching belongs to Home only; a browse tab starts with its
  // catalogue, and the match count has to count what is actually on screen.
  const visibleContinue = useMemo(() => {
    if (section !== "Home") return [];
    if (!query) return continueWatching.slice(0, 12);
    return continueWatching.slice(0, 12).filter((record) => matchesQuery(record, query));
  }, [continueWatching, query, section]);
  const matchCount = visibleRows.reduce((total, row) => total + row.items.length, 0) + visibleContinue.length;

  // Posters the rails are about to mount, plus the Continue Watching
  // thumbnails. Backdrops are deliberately absent: they only ever reach the
  // hero, which warms them at the higher priority below.
  const railSources = useMemo(() => {
    const out: string[] = [];
    for (const row of sectionRows) for (const item of row.items) if (item.thumbnail) out.push(item.thumbnail);
    if (section === "Home") for (const record of continueWatching.slice(0, 12)) if (record.thumbnail) out.push(record.thumbnail);
    return out;
  }, [sectionRows, continueWatching, section]);

  // Warm order: hero first, because a backdrop swaps on a 4.5s rotation timer
  // and a cold slide is the one thing a viewer can actually notice.
  useImagePreload(bgSources, 0);
  useImagePreload(VERIFIED_IMAGES, 1);
  useImagePreload(railSources, 2);

  // Play any hub tile on YouTube. TV-catalog tiles (tv-*) have no video id,
  // so they hand over a trailer search instead — zero YouTube quota burned
  // on /next itself; the search runs only after the user taps play.
  const playOnYouTube = (id: string, title?: string) => {
    if (!id) return;
    try {
      if (id.startsWith("tv-")) {
        localStorage.removeItem("aura_yt_play_request");
        localStorage.setItem("aura_yt_search_request", JSON.stringify({ q: `${title || id} trailer` }));
      } else {
        localStorage.removeItem("aura_yt_search_request");
        localStorage.setItem("aura_yt_play_request", JSON.stringify({ id }));
      }
    } catch {}
    navigate("/youtube");
  };

  // One click path for every tile on the page. Catalog tiles (cine-*) only
  // ever hand over a real trailer id, so a film or series never turns into a
  // YouTube search from this screen.
  const playTile = (item: HubItem) => {
    if (item.id.startsWith("cine-")) {
      const trailer = cineTrailersRef.current.get(item.id);
      if (!trailer) {
        showNotice(`No trailer for ${item.title}`);
        return;
      }
      playOnYouTube(trailer);
      return;
    }
    playOnYouTube(item.id, item.title);
  };

  // Primary nav. Search and the two browse tabs swap the content of this page
  // in place; Live TV is the one real destination.
  const handleNavTab = (tab: NavTab) => {
    playCue("menu");
    if (tab.id === "Search") {
      if (searchOpen) {
        setSearchOpen(false);
        setSearchQuery("");
        searchTabRef.current?.focus();
        return;
      }
      setSearchOpen(true);
      window.requestAnimationFrame(() => searchInputRef.current?.focus());
      return;
    }
    if (tab.id === "Live TV") {
      navigate(tab.route || "/livetv");
      return;
    }
    setSection(tab.id);
    setSearchOpen(false);
    setSearchQuery("");
    pageRef.current?.scrollTo({ top: 0 });
  };

  // Browse tabs own a hero, and that hero belongs to the tab's own Cinema
  // catalogue: the backdrop, the title and the tile are all the same title, so
  // "show me more like this" is exactly the slide the viewer is looking at.
  // Home is left alone — its hero still plays straight to YouTube.
  const browseSection = section === "Movies" || section === "TV Shows";

  // SPA move (navigate), so fullscreen and playback survive, plus the existing
  // one-shot localStorage handoff that /cinema reads and clears on boot.
  const browseInCinema = (item: HubItem | null) => {
    const title = (item?.title || "").trim();
    if (!title) {
      showNotice("No title on this slide yet");
      return;
    }
    playCue("menu");
    try {
      localStorage.setItem("aura_cinema_query", title);
    } catch {}
    navigate("/cinema");
  };

  // Derived (no state): the slide actually on screen right now, taking the
  // incoming crossfade layer as soon as it exists. One source of truth for the
  // hero copy, the browse action and the hero click target.
  const heroVisibleIndex = (incomingHeroIndex ?? heroImageIndex) % bgSources.length;
  const heroSlide = heroSlides.length > 0 ? heroSlides[heroVisibleIndex] : null;

  // The hero region is a click target on browse tabs only. Inner buttons
  // (Play now, My list, Browse in Cinema) keep their own handlers and are
  // skipped here, so a tap on one of them never fires both paths. The a11y
  // name for this action is the dedicated button, not the region, so nothing
  // focusable is duplicated inside the hero's heading structure.
  const handleHeroClick = (event: React.MouseEvent<HTMLElement>) => {
    if (!browseSection) return;
    if ((event.target as HTMLElement | null)?.closest("button")) return;
    browseInCinema(heroSlide);
  };

  return (
    <main ref={pageRef} className="tv-home" tabIndex={-1} onKeyDown={handlePageKey}>
      <div className="tv-home-bg tv-home-bg-current" style={{ backgroundImage: `url("${bgSources[heroImageIndex % bgSources.length]}")` }} aria-hidden="true" />
      {incomingHeroIndex !== null && <div key={incomingHeroIndex} className={`tv-home-bg tv-home-bg-next tv-slide-${heroDirection}`} style={{ backgroundImage: `url("${bgSources[incomingHeroIndex % bgSources.length]}")` }} aria-hidden="true" />}
      <div className="tv-home-shade" aria-hidden="true" style={section === "Movies" ? { background: "linear-gradient(90deg, rgba(4,6,12,.88) 0%, rgba(4,6,12,.74) 32%, rgba(4,6,12,.2) 62%, rgba(4,6,12,0) 100%)" } : undefined} />
      <header className="tv-nav">
        <div className="tv-nav-start">
          <div className="tv-nav-brand"><span className="tv-nav-orb"><Wifi size={17} aria-hidden="true" /></span><b>pranav</b></div>
          <nav className="tv-nav-links" aria-label="Streaming navigation">
            {NAV_TABS.map((tab) => {
              const isSearch = tab.id === "Search";
              const isCurrent = section === tab.id;
              return <button key={tab.id} ref={isSearch ? searchTabRef : undefined} className={(isSearch ? searchOpen : isCurrent) ? "is-active" : ""} type="button" aria-label={tab.ariaLabel} aria-current={isCurrent ? "page" : undefined} aria-expanded={isSearch ? searchOpen : undefined} aria-controls={isSearch ? "tv-search" : undefined} onClick={() => handleNavTab(tab)}><tab.icon size={15} aria-hidden="true" />{tab.label}</button>;
            })}
          </nav>
        </div>
        <div className="tv-nav-actions" role="group" aria-label="Quick actions">
          <button className={`tv-action${searchOpen ? " is-active" : ""}`} type="button" data-tip="Search" title="Search" onClick={() => setSearchOpen((open) => !open)} aria-label={searchOpen ? "Close search" : "Search titles, genres, and people"} aria-expanded={searchOpen} aria-controls="tv-search"><Search size={18} aria-hidden="true" /></button>
          <button className="tv-action" type="button" data-tip="Notifications" title="Notifications" onClick={() => showNotice("Notifications are up to date")} aria-label="View notifications"><Bell size={18} aria-hidden="true" /></button>
          <button className="tv-action tv-avatar" type="button" data-tip="Profile" title="Profile" onClick={() => showNotice("Profile menu")} aria-label="Open profile menu"><CircleUserRound size={18} aria-hidden="true" /></button>
        </div>
      </header>
      {searchOpen && <div id="tv-search" className={`tv-search-popover${reduceMotion ? "" : " category-swap"}`} role="search"><Search size={16} aria-hidden="true" /><input ref={searchInputRef} autoFocus value={searchQuery} aria-label="Search titles, genres, and people" placeholder="Search titles, genres, people" onChange={(event) => setSearchQuery(event.currentTarget.value)} onKeyDown={(event) => {
        if (event.key === "Enter") {
          event.preventDefault();
          const typed = searchQuery.trim();
          if (!typed) {
            showNotice("Type a title, genre or person");
            return;
          }
          showNotice(matchCount > 0 ? `${matchCount} result${matchCount === 1 ? "" : "s"} for ${typed}` : `No matches for ${typed}`);
          return;
        }
        if (event.key === "Escape") {
          event.preventDefault();
          setSearchOpen(false);
          setSearchQuery("");
          searchTabRef.current?.focus();
        }
      }} /></div>}
      <section
        className="tv-hero"
        onClick={browseSection ? handleHeroClick : undefined}
        style={browseSection ? { cursor: "pointer" } : undefined}
        title={browseSection && heroSlide ? `Browse more like ${heroSlide.title} in Cinema` : undefined}
      >
        {(() => {
          const visibleIndex = heroVisibleIndex;
          const slide = heroSlide;
          return (
        <div key={visibleIndex} className={`tv-hero-copy tv-direction-${heroDirection}`}>
          <span className="tv-hero-kicker"><span className="tv-live-dot" /> {slide ? slide.tag || `Top 10 Spotlight · ${slide.channelTitle}` : "Featured tonight"}</span>
          <h1>{(() => {
            const full = slide ? slide.title : visibleIndex === 0 ? "The Last\nHorizon" : visibleIndex === 1 ? "Night\nDrive" : "Open\nWater";
            const ci = full.indexOf(":");
            if (ci <= 0) return full;
            return (
              <>
                {full.slice(0, ci).trim()}
                <br />
                <span style={{ display: "block", marginTop: 10, fontSize: "0.42em", fontWeight: 600, opacity: 0.85, color: "#fff", letterSpacing: "-0.02em", lineHeight: 1.1 }}>
                  {full.slice(ci + 1).trim()}
                </span>
              </>
            );
          })()}</h1>
          <div className="tv-meta">{slide && slide.meta ? (<><span className="tv-meta-pill">{slide.channelTitle}</span><span>{slide.meta}</span></>) : (<><span>16+</span><span>2026</span><span>2h 08m</span><span className="tv-meta-pill">Dolby Vision</span><span className="tv-stars">★★★★★</span></>)}</div>
          <p>{slide ? (slide.kind === "movie" ? `Now playing in Movies${slide.meta ? ` · ${slide.meta}` : ""}.` : `One of India's most-watched shows — streaming now on ${slide.channelTitle}.`) : descriptions[visibleIndex % descriptions.length]}</p>
          <div className="tv-hero-actions"><button className="tv-primary" type="button" aria-label={slide ? `Play or find ${slide.title}` : "Play featured title"} onClick={() => { if (slide) playTile(slide); else showNotice("Starting playback"); }}><Play size={16} fill="currentColor" aria-hidden="true" /> Play now</button><button className="tv-secondary" type="button" aria-label={slide ? `Add ${slide.title} to My List` : "Add featured title to My List"} onClick={() => showNotice("Added to My List")}><Plus size={17} aria-hidden="true" /> My list</button>{browseSection ? <button className="tv-secondary" type="button" aria-label={slide ? `Browse more like ${slide.title} in Cinema` : "Browse this title in Cinema"} onClick={() => browseInCinema(slide)}><Clapperboard size={17} aria-hidden="true" /> Browse in Cinema</button> : null}</div>
        </div>
          );
        })()}
        <div className="tv-hero-cue"><span>Press</span><b>OK</b><span>to play</span><i /></div>
      </section>
      {section === "Home" && (
      <section className="tv-platforms" aria-label="Streaming services">
        <div className="tv-platforms-head"><div><span className="tv-section-overline">Your services</span><h2>Watch from anywhere</h2></div><span className="tv-platforms-hint">Select a service</span></div>
        <div className="tv-platform-grid">{platforms.map((platform) => <button key={platform.name} type="button" className={`tv-platform-tile ${platform.className}`} aria-label={`Open ${platform.name}. ${platform.caption}`} onClick={() => {
           if (platform.className === "platform-youtube") {
             try {
               localStorage.removeItem("aura_yt_search_request");
               localStorage.removeItem("aura_yt_play_request");
             } catch {}
             navigate("/youtube-splash");
             return;
           }

          if (ottOpen()) {
            playCue("menu");
            return;
          }
          if (isAndroid()) {
            openCloudStreamApp();
            return;
          }
          showNotice("OTT is available on Android");
          playCue("menu");
        }}><span className={`tv-platform-logo ${platform.className}-logo`} aria-label={`${platform.name} logo`} style={platform.logo ? { width: 46, height: 46, minWidth: 46, borderRadius: 0, padding: 5, display: "inline-flex", alignItems: "center", justifyContent: "center" } : undefined}>{platform.logo ? <img src={platform.logo} alt="" loading="lazy" style={{ maxWidth: 36, maxHeight: 36, width: "auto", height: "auto", filter: platform.logoFilter || "none" }} /> : platform.className === "platform-prime" ? "prime" : platform.className === "platform-hotstar" ? "✦" : platform.className === "platform-sonyliv" ? "S" : "▶"}</span><span className="tv-platform-mark">{platform.name}</span><span className="tv-platform-caption">{platform.caption}</span><span className="tv-platform-arrow">↗</span></button>)}</div>
      </section>
      )}
      <section className={`tv-rails${reduceMotion ? "" : " category-swap"}`} key={section} aria-label={`${section} rows`}>
        {/* Continue Watching — REAL YouTube history, never hardcoded. Home only:
            the two browse tabs open straight on their catalogue. */}
        {section === "Home" && (
        <div className="tv-rail" key="continue-watching">
          <div className="tv-rail-head"><h2>Continue Watching</h2><div><span>Keep watching</span><ChevronRight size={16} /></div></div>
          {visibleContinue.length > 0 ? (
            <div className="tv-card-row">
              {visibleContinue.map((record) => {
                const dur = record.durationSeconds || 0;
                const pct = dur > 0 ? Math.min(100, Math.round((record.watchedSeconds / dur) * 100)) : 0;
                const left = dur > 0 ? Math.max(0, dur - record.watchedSeconds) : 0;
                return (
                  <button key={record.id} className="tv-content-card" type="button" aria-label={`Resume ${record.title} from ${record.channelTitle}${record.isLive ? ", live" : left > 0 ? `, ${formatLeft(left)} remaining` : ""}`} onClick={() => resumeOnYouTube(record)}>
                    <div className="tv-card-image" style={{ backgroundImage: `url("${record.thumbnail}")` }}>
                      <span className="tv-card-play"><Play size={14} fill="currentColor" /></span>
                      {record.isLive ? (
                        <span style={{ position: "absolute", top: 8, left: 8, zIndex: 2, background: "#e62117", color: "#fff", borderRadius: 4, padding: "2px 7px", fontSize: 10, fontWeight: 800, letterSpacing: 1 }}>LIVE</span>
                      ) : (
                        <span className="tv-card-progress"><i style={{ width: `${Math.max(4, pct)}%` }} /></span>
                      )}
                    </div>
                    <strong>{record.title}</strong>
                    <span>
                      {record.channelTitle}
                      {record.isLive
                        ? ` · Live · watched ${formatClock(record.watchedSeconds)}`
                        : left > 0 ? ` · ${formatLeft(left)}` : ""}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : continueWatching.length === 0 ? (
            <p style={{ color: "rgba(255,255,255,0.55)", padding: "8px 0 20px" }}>
              Nothing in progress yet. Watch something on YouTube and it resumes here.
            </p>
          ) : null}
        </div>
        )}
        {/* Live catalog rows — genuine trending data, never hardcoded */}
        {section === "Home" && hubLoading && hubRows.length === 0 ? (
          <div className="tv-rail" key="hub-loading">
            <div className="tv-rail-head"><h2>Loading live catalog…</h2></div>
          </div>
        ) : null}
        {section === "Home" && !hubLoading && hubRows.length === 0 ? (
          <div className="tv-rail" key="hub-empty">
            <div className="tv-rail-head"><h2>Fresh picks unavailable</h2></div>
            <p style={{ color: "rgba(255,255,255,0.55)", padding: "8px 0 20px" }}>
              Could not reach the trending catalog. Check connection or API quota.
            </p>
          </div>
        ) : null}
        {section === "Movies" && cineBusy ? (
          <div className="tv-rail" key="cine-loading">
            <div className="tv-rail-head"><h2>Loading movies…</h2></div>
          </div>
        ) : null}
        {section === "Movies" && !cineBusy && cineRows.movies.length === 0 ? (
          <div className="tv-rail" key="cine-empty">
            <div className="tv-rail-head"><h2>Movies unavailable</h2></div>
            <p style={{ color: "rgba(255,255,255,0.55)", padding: "8px 0 20px" }}>
              Could not reach the movie catalog. Check your connection and try again.
            </p>
          </div>
        ) : null}
        {section === "TV Shows" && cineBusy ? (
          <div className="tv-rail" key="cine-series-loading">
            <div className="tv-rail-head"><h2>Loading TV shows…</h2></div>
          </div>
        ) : null}
        {section === "TV Shows" && !cineBusy && cineRows.series.length === 0 ? (
          <div className="tv-rail" key="cine-series-empty">
            <div className="tv-rail-head"><h2>Series unavailable</h2></div>
            <p style={{ color: "rgba(255,255,255,0.55)", padding: "8px 0 20px" }}>
              Could not reach the series catalog. Check your connection and try again.
            </p>
          </div>
        ) : null}
        {query && matchCount === 0 ? (
          <div className="tv-rail" key="no-matches">
            <div className="tv-rail-head"><h2>No matches</h2></div>
            <p style={{ color: "rgba(255,255,255,0.55)", padding: "8px 0 20px" }}>
              Nothing here matches {searchQuery.trim()}. Try another title, genre or person.
            </p>
          </div>
        ) : null}
        {visibleRows.map((row) => <div className="tv-rail" key={row.title}>
          <div className="tv-rail-head"><h2>{row.title}</h2><div><span>View all</span><ChevronRight size={16} /></div></div>
          {row.items.length === 0 && row.note ? (
            <p style={{ color: "rgba(255,255,255,0.55)", padding: "8px 0 20px" }}>{row.note}</p>
          ) : (
          <div className="tv-card-row">
            {row.items.map((item) => <button key={item.id} className="tv-content-card" type="button" aria-label={`Play or find ${item.title} on YouTube${item.channelTitle ? `, from ${item.channelTitle}` : ""}`} onClick={() => playTile(item)}><div className="tv-card-image" style={{ height: "auto" }}><img src={item.thumbnail} alt="" style={{ display: "block", width: "100%", height: "auto" }} /><span className="tv-card-play"><Play size={14} fill="currentColor" aria-hidden="true" /></span>{typeof item.rank === "number" ? <span style={{ position: "absolute", top: 8, right: 8, zIndex: 2, background: "rgba(0,0,0,.75)", border: "1px solid rgba(255,255,255,.35)", color: "#fff", borderRadius: 4, padding: "2px 7px", fontSize: 11, fontWeight: 800 }}>#{item.rank}</span> : null}{item.isLive ? <span style={{ position: "absolute", top: 8, left: 8, zIndex: 2, background: "#e62117", color: "#fff", borderRadius: 4, padding: "2px 7px", fontSize: 10, fontWeight: 800, letterSpacing: 1 }}>LIVE</span> : null}</div><strong>{item.title}</strong><span>{item.channelTitle}{item.meta ? ` · ${item.meta}` : ""}</span></button>)}
          </div>
          )}
        </div>)}
      </section>
      <footer className="tv-home-footer"><span><Wifi size={13} /> Living Room TV</span><span><Clock3 size={13} /> {now}</span><span><Settings size={13} /> Settings</span></footer>
      {notice && <div className="tv-toast" role="status" aria-live="polite"><CheckMark />{notice}</div>}
    </main>
  );
}

function CheckMark() {
  return <span className="tv-toast-check">✓</span>;
}
