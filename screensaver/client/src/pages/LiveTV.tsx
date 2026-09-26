import { Home, Volume2, VolumeX } from "lucide-react";
import { type KeyboardEvent as ReactKeyboardEvent, useEffect, useMemo, useRef, useState } from "react";
import { castMedia, castSupported } from "../lib/cast";
import { navigate } from "../lib/navigate";
import { isYtApiPaused, ytApiFetch } from "../lib/ytApi";
import {
  ENG_PLAYLIST_URL,
  HIN_PLAYLIST_URL,
  ProbeStatus,
  TvChannel,
  TvLang,
  categoryOrder,
  loadStatuses,
  parseM3U,
  probeChannel,
  saveStatuses
} from "../lib/m3u";

// ---- Premium 24/7 streams: stable channel ids + channel avatar logos. ----
// Playback no longer starts from a stored video id: every play resolves the
// channel's CURRENT live video through the Data API (see resolvePremiumLiveId)
// and only falls back to the stored id when that lookup comes back empty.
// live_stream?channel= embeds show "Video unavailable" when a channel runs
// multiple concurrent lives, so they are only the fallback embed — a resolved
// video id is the reliable path and stays reliable when 24/7 streams rotate.
interface PremiumChannel {
  name: string;
  caption: string;
  channelId: string;
  // Last resort only, used when both the API lookup and the channel embed
  // come up empty. Never the source of truth.
  fallbackVideoId: string;
  logo: string;
}
// Forever-live 24/7 streams across categories. Playback resolves the current
// live video from `query`/`match`; `fallbackVideoId` is the same last resort.
interface ForeverChannel {
  name: string;
  category: string;
  query: string;
  match: string;
  // Last resort only, used when the API lookup finds nothing live. A 24/7
  // stream that has been replaced makes this dead, so nothing may depend
  // on it: resolution runs first.
  fallbackVideoId: string;
}
// Forever-live 24/7 streams across categories. Playback resolves the current
// live video through the Data API. Major TV networks live in PREMIUM
// above; seeds cover the rest so no channel appears twice.
const FOREVER_SEEDS: ForeverChannel[] = [
  { name: "Sansad TV", category: "News", query: "Sansad TV live", match: "Sansad", fallbackVideoId: "JO7CTaWAmGk" },
  { name: "News24", category: "News", query: "News24 live Hindi", match: "News 24", fallbackVideoId: "w_xuR0w8L18" },
  { name: "NDTV Profit", category: "News", query: "NDTV Profit live", match: "NDTV Profit", fallbackVideoId: "voeHuntCi-I" }
];
// Premium 24/7 TV networks: stable channel ids (the API resolves their
// current live video) + channel avatar logos. Aaj Tak / India TV / Zee News
// / WION / CNN were dropped: their embeds render white/"unavailable"
// in-browser (India TV's stream is age-gated, the rest block embedding on
// the live event despite the API flag).
const PREMIUM: PremiumChannel[] = [
  { name: "DD News", caption: "Public broadcaster · 24/7", channelId: "UCKwucPzHZ7zCUIf7If-Wo1g", fallbackVideoId: "qD6GkaU2lD0", logo: "https://yt3.ggpht.com/boJiw31wL-Q7F24kbNug_a7Jr433SUKG32Qg6Saq9b48bCDj5Zlj2wo9cRx3oZ0vCr3L7A_rgw=s240-c-k-c0x00ffffff-no-rj" },
  { name: "DD Bharati", caption: "Culture · 24/7", channelId: "UCIAnlTV3O9NYWMI-DwYZaWg", fallbackVideoId: "wpb77nl38HA", logo: "https://yt3.ggpht.com/zFmvbU_75k6sKT8AmuBMM1odUq6XvKMN7z9OBCg_-7DQe60k_k_-7k6Y47FBrfR_LlUv22ukbA=s240-c-k-c0x00ffffff-no-rj" },
  { name: "ABP News", caption: "Hindi news · 24/7", channelId: "UCRWFSbif-RFENbBrSiez1DA", fallbackVideoId: "nyd-xznCpJc", logo: "https://yt3.ggpht.com/cs6p1LSNJDQLhs9abvm8Sc_NT_SG5_6mHQo9ML2CtyIwOcHSDB48W4Apqjrg-LWMXRCXkv4Ai0U=s240-c-k-c0x00ffffff-no-rj" },
  { name: "Republic TV", caption: "Hindi/English news · 24/7", channelId: "UCwqusr8YDwM-3mEYTDeJHzw", fallbackVideoId: "kGu0WE66mqc", logo: "https://yt3.ggpht.com/FrAieGazV-tntIEPk5M9HbnKOSaWr1UKGBucScJyiHlLNBNQq4H41yWFGCKUDMptraHC0NP7UvA=s240-c-k-c0x00ffffff-no-rj" },
  { name: "NDTV India", caption: "Hindi news · 24/7", channelId: "UC9CYT9gSNLevX5ey2_6CK0Q", fallbackVideoId: "MN8p-Vrn6G0", logo: "https://yt3.ggpht.com/95hhgeU4bzgeSppmif-8A8jveJThMdHMwpx04an-TGYounr7CaViWIOqL4zbT4F0a_Si2bqH=s240-c-k-c0x00ffffff-no-rj" },
  { name: "Times Now", caption: "English news · 24/7", channelId: "UC6RJ7-PaXg6TIH2BzZfTV7w", fallbackVideoId: "T4RBDI9oO48", logo: "https://yt3.ggpht.com/tbt86hlboNiJbdDEbSzJAPxcs8f_NGc9PjowG_nv932vS1TM_o1hKpQBQKlhpVDe-wg9NJFWsg=s240-c-k-c0x00ffffff-no-rj" },
  { name: "TV9 Bharatvarsh", caption: "Hindi news · 24/7", channelId: "UCOutOIcn_oho8pyVN3Ng-Pg", fallbackVideoId: "nSpwwcHVp80", logo: "https://yt3.ggpht.com/F57JVOMEllFYGTb4-JrupgCdIXyET4r5JbWOcDdyDd8K4HUxadP_fgwqRshQj32Ifjso_8gnqVA=s240-c-k-c0x00ffffff-no-rj" },
  { name: "News24 Sports", caption: "Live sports · Hindi 24/7", channelId: "UCPckg9pijh0KjJm4X0Xhviw", fallbackVideoId: "-CrtT6PF18k", logo: "https://yt3.ggpht.com/4_7PIaX8PBWc0xI5_yi8-X9Cm8vJPrH3n9Jqi1zi-tdfEiWRgLmb7pc_7HiBKAptkKoSpE7J=s240-c-k-c0x00ffffff-no-rj" },
  { name: "Super Why", caption: "WildBrain kids · English 24/7", channelId: "UCbxK6jzYms1iMkU9Kwvl0sA", fallbackVideoId: "-Ss5bcx4_GI", logo: "https://yt3.ggpht.com/pnoaf-07-5-GViIuVWD3ZxvxcR1-ThCHd_H698ERhXQxz6BpjbLuqMVFcZ8801MNpt_nLbC2CA=s240-c-k-c0x00ffffff-no-rj" },
  { name: "Ishtar Music", caption: "Non-stop Bollywood · 24/7", channelId: "UCWi_65E_L8tQZ34C6wVAlpQ", fallbackVideoId: "kSUNvHbcDBk", logo: "https://yt3.ggpht.com/_2stKAroIlWX3mlvvTTtrUhZHkgK9GaIlJNsBTsces6EhFTvFN9Hqt5kNJZW_FHyDBIz3JJA4g=s240-c-k-c0x00ffffff-no-rj" },
  { name: "Aastha", caption: "Aarti & bhakti · 24/7", channelId: "UCK3KOEZFoYihB_8m6czg1kQ", fallbackVideoId: "CH-Zuo-u3tc", logo: "https://yt3.ggpht.com/-1pzm5LB6bGQlLE0NhvY04ImYSRdI-NOy6QclAY4lHau6oCVWHuy0WueyVtHSotzFjGpkKk1=s240-c-k-c0x00ffffff-no-rj" },
  { name: "Hare Krishna TV", caption: "ISKCON live · 24/7", channelId: "UCZ8S3qwowiFztAQBRTawWfA", fallbackVideoId: "SXALgikY3NM", logo: "https://yt3.ggpht.com/nOjL9QPuOKRkhWEB3AvVWgKsGBPOh8ss3Ey_0Rw1DrjIb3mL5CR22svZZkyI30MdZyPNUdrg=s240-c-k-c0x00ffffff-no-rj" },
  { name: "Tips Official", caption: "Hindi evergreen · 24/7", channelId: "UCJrDMFOdv1I2k8n9oK_V21w", fallbackVideoId: "ZQoso0CoB_o", logo: "https://yt3.ggpht.com/zSQrmF-U4JwDv9QalTMOuEEWjGDjM9LvNgahKGGks6WKhe6XEOFf2C4ErQ-1-J9o2wFrHtIw5A=s240-c-k-c0x00ffffff-no-rj" },
  { name: "T-Series", caption: "Forever Bollywood hits · 24/7", channelId: "UCq-Fj5jknLsUf-MWSy4_brA", fallbackVideoId: "aIXV_HoK608", logo: "https://yt3.ggpht.com/VunTf0NzCeboiPjbesBdnQuxaF3Lja7UGRbBGQAWRJgMSTj9TTLO3pS1X9qPOJGCNnmPrXeY=s240-c-k-c0x00ffffff-no-rj" },
  { name: "Bollywood Melodies", caption: "90s love songs · 24/7", channelId: "UC9mHdvaR0msqacTXgdxyCRw", fallbackVideoId: "eueA1LGhqlk", logo: "https://yt3.ggpht.com/VkskRAqvckhKayJGEiBosFsRKQ4YyhAbrWuD1VKjxdPsHgNnii7IvvHk5-gaybXebq-gC9--Qg=s240-c-k-c0x00ffffff-no-rj" },
  { name: "Bollywood Gaane", caption: "Sadabahar jukebox · 24/7", channelId: "UCBs6vHPbfJnNBDrgqswRxug", fallbackVideoId: "s7VpigNCbQE", logo: "https://yt3.ggpht.com/CJ3EwtRjfftuVNUsiWxAYoSB0IjuYuMnCT0aoka5eyrrrD2mJg4UjXXzE5-hWlq6et79lHO9Zg=s240-c-k-c0x00ffffff-no-rj" }
];

// ---------------------------------------------------------------------------
// Live video resolution (YouTube Data API v3)
// ---------------------------------------------------------------------------
// Stored 24/7 video ids go stale the moment a channel replaces its permanent
// stream, and a stale id is a dead screen — T-Series' stored id is still live
// today, just no longer the stream the API ranks first. Every play therefore
// asks for the CURRENT live video first:
//   Premium — search.list scoped to the stable channelId (eventType=live),
//            then videos hydration to confirm the candidate is still live
//            and embeddable.
//   Seeds   — the existing query/match through the same live search, with the
//            same hydration.
// liveBroadcasts.list would be the cheap channel-scoped leg (1 unit vs 100)
// but it rejects API keys outright — 401 "API keys are not supported by this
// API. Expected OAuth2 access token" on both configured keys — so it can
// never be used from this key-only client.
// Nothing here throws: an unreachable, quota-exhausted or empty answer
// resolves to null, which the page turns into the channel-ID embed (or the
// stored last-resort id) instead of a crash or a black screen.
// A screensaver can sit on this page all day, so the windows are sized in
// quota, not latency: search is the only leg, so it is re-run rarely. A 24/7
// stream rotates far slower than that, and Retry always bypasses the cache.
const LIVE_SEARCH_TTL = 15 * 60_000;
// "Nothing live" is still an answer, but a short one: an offline row that the
// user keeps re-selecting must not re-burn the search quota every few seconds.
// Retry drops the entry, so the escape hatch is always one tap away.
const LIVE_NEGATIVE_TTL = 5 * 60_000;
const LIVE_FETCH_TIMEOUT = 6000;
// Upper bound on the whole resolve (up to three sequential calls), so a hung
// request falls through to the embed instead of sitting on a black stage.
const LIVE_RESOLVE_TIMEOUT = 11_000;
const LIVE_CACHE_MAX = 64;

type LiveEntry = { at: number; ttl: number; value: Promise<string | null> };
const liveIdCache = new Map<string, LiveEntry>();

// Promise-level cache: repeated plays of the same channel inside the window
// share one in-flight request instead of racing duplicate lookups. Failures
// are evicted immediately; null answers are downgraded to the short TTL.
function cachedLiveId(key: string, ttl: number, load: () => Promise<string | null>): Promise<string | null> {
  const now = Date.now();
  const hit = liveIdCache.get(key);
  if (hit && now - hit.at < hit.ttl) return hit.value;
  const entry: LiveEntry = { at: now, ttl, value: Promise.resolve(null) };
  entry.value = load();
  liveIdCache.set(key, entry);
  entry.value.then(
    (id) => {
      if (id === null && liveIdCache.get(key) === entry) entry.ttl = LIVE_NEGATIVE_TTL;
    },
    () => {
      if (liveIdCache.get(key) === entry) liveIdCache.delete(key);
    }
  );
  if (liveIdCache.size > LIVE_CACHE_MAX) {
    const stale = Array.from(liveIdCache.entries())
      .sort((a, b) => a[1].at - b[1].at)
      .slice(0, liveIdCache.size - LIVE_CACHE_MAX);
    for (const [k] of stale) {
      if (k !== key) liveIdCache.delete(k);
    }
  }
  return entry.value;
}

// Retry drops the cached answer so the next play re-queries the API.
function dropLiveId(key: string) {
  liveIdCache.delete(key);
}

// Every call is time-boxed and swallows its own failure: null means "no
// usable answer", never an exception the page has to survive.
async function ytJson<T = any>(url: string): Promise<T | null> {
  try {
    const init: RequestInit | undefined =
      typeof AbortSignal !== "undefined" && typeof AbortSignal.timeout === "function"
        ? { signal: AbortSignal.timeout(LIVE_FETCH_TIMEOUT) }
        : undefined;
    const res = await ytApiFetch(url, init);
    if (!res.ok) return null;
    return ((await res.json()) as T) || null;
  } catch {
    return null;
  }
}

// Case/punctuation-insensitive fold (Latin + Devanagari, the two scripts the
// guide carries), so "News 24" still matches a channel titled "News24" and
// "Sansad" still matches "Sansad TV: Live". No /u flag: the project targets
// pre-ES6 regex semantics, and an empty fold is treated as "no match".
const foldMatch = (value: string): string => value.toLowerCase().replace(/[^a-z0-9\u0900-\u097F]+/g, "");

interface LiveSearchOpts {
  rank?: (title: string, channel: string) => number;
  // Reject the whole result set when no item belongs to the channel — the
  // caller would rather fall back than play a stranger's live stream.
  require?: (title: string, channel: string) => boolean;
}

// search.list is the expensive leg, so it always runs last and always
// returns ids ordered best-first for the hydration pass.
async function searchLiveIds(search: URLSearchParams, opts: LiveSearchOpts = {}): Promise<string[]> {
  const params = new URLSearchParams(search);
  if (!params.has("part")) params.set("part", "snippet");
  if (!params.has("type")) params.set("type", "video");
  if (!params.has("eventType")) params.set("eventType", "live");
  if (!params.has("maxResults")) params.set("maxResults", "10");
  if (!params.has("relevanceLanguage")) params.set("relevanceLanguage", "hi");
  if (!params.has("regionCode")) params.set("regionCode", "IN");
  const data = await ytJson<any>(`https://www.googleapis.com/youtube/v3/search?${params.toString()}`);
  if (!data || !Array.isArray(data.items)) return [];
  const items = data.items
    .map((item: any) => ({
      id: item?.id?.videoId as string | undefined,
      title: String(item?.snippet?.title || ""),
      channel: String(item?.snippet?.channelTitle || "")
    }))
    .filter((item: any) => !!item.id);
  if (items.length === 0) return [];
  if (opts.require && !items.some((item: any) => opts.require!(item.title, item.channel))) return [];
  if (opts.rank) items.sort((a: any, b: any) => opts.rank!(b.title, b.channel) - opts.rank!(a.title, a.channel));
  return items.map((item: any) => item.id as string);
}

// Cheap, channel-scoped hydration is what makes a candidate safe to embed:
// it drops ended streams and broadcasts that block embedding. `strict: false`
// means the hydration call itself failed — a 500 there must not be read as
// "offline", or one bad response would blank every channel on the page.
async function hydrateLive(candidates: string[]): Promise<{ id: string | null; strict: boolean }> {
  if (candidates.length === 0) return { id: null, strict: true };
  const params = new URLSearchParams({
    part: "id,snippet,status,liveStreamingDetails",
    id: candidates.slice(0, 10).join(",")
  });
  const data = await ytJson<any>(`https://www.googleapis.com/youtube/v3/videos?${params.toString()}`);
  if (!data || !Array.isArray(data.items)) return { id: null, strict: false };
  const live = new Set<string>();
  for (const v of data.items) {
    if (v?.status?.embeddable === false) continue;
    const details = v?.liveStreamingDetails || {};
    if (details.actualEndTime) continue;
    if (v?.snippet?.liveBroadcastContent === "live" || !!details.actualStartTime) live.add(v.id);
  }
  return { id: candidates.find((id) => live.has(id)) || null, strict: true };
}

const resolvePremiumLiveId = (channel: PremiumChannel): Promise<string | null> =>
  cachedLiveId(`chan:${channel.channelId}`, LIVE_SEARCH_TTL, async () => {
    if (isYtApiPaused()) return null;
    // The channelId filter is the stable part: it follows the channel through
    // any stream change, which is exactly what the stored id cannot do.
    const candidates = await searchLiveIds(new URLSearchParams({ channelId: channel.channelId, maxResults: "5" }));
    if (candidates.length === 0) return null;
    const { id, strict } = await hydrateLive(candidates);
    if (id) return id;
    // Hydration ran and rejected every candidate (stream ended, embedding
    // disabled) — a real offline signal, so the page falls back to the
    // channel-ID embed rather than burning another search.
    if (strict) return null;
    return candidates[0];
  });

const resolveSeedLiveId = (seed: ForeverChannel): Promise<string | null> =>
  cachedLiveId(`seed:${seed.name}`, LIVE_SEARCH_TTL, async () => {
    if (isYtApiPaused()) return null;
    const needle = foldMatch(seed.match);
    // A match that folds to nothing cannot identify the channel, and an
    // empty needle would match every result — fall back instead.
    if (!needle) return null;
    const owns = (title: string, channel: string) =>
      foldMatch(channel).includes(needle) || foldMatch(title).includes(needle);
    const candidates = await searchLiveIds(new URLSearchParams({ q: seed.query }), {
      require: owns,
      // Channel-name hits beat title hits, and both beat a near miss.
      rank: (title, channel) => (foldMatch(channel).includes(needle) ? 2 : 0) + (foldMatch(title).includes(needle) ? 1 : 0)
    });
    if (candidates.length === 0) return null;
    const { id, strict } = await hydrateLive(candidates);
    if (id) return id;
    // Nothing survived hydration (ended, or embedding disabled) — the page
    // falls back to the stored id rather than playing a stranger's stream.
    if (strict) return null;
    return candidates[0];
  });

declare global {
  interface Window {
    Hls?: any;
  }
}

const STATUS_META: Record<ProbeStatus, { color: string; label: string }> = {
  untested: { color: "#8a8a8a", label: "Untested" },
  checking: { color: "#b5b5b5", label: "Checking…" },
  playable: { color: "#35d07f", label: "Playable" },
  blocked: { color: "#ffb020", label: "Blocked" },
  dead: { color: "#ff525d", label: "Can't play" }
};

const LIST_CACHE_PREFIX = "aura_iptv_list_v2_";

// Channel ids already probed in this browser session. probeChannel reports
// "untested" for the common outcomes (CORS block, 9s timeout, temporary
// HTTP) and that is NOT a terminal verdict — so a status-only queue filter
// re-fetches every one of those channels on the next pass. The prober
// re-runs whenever the language slice changes, which means every
// Hindi<->English toggle used to re-fire the whole English list (~2.9k
// fetches) and every in-app visit back to /tv did the same. Module scope,
// not a ref, so the ledger survives the unmount/remount that in-app
// navigation causes.
const sessionProbed = new Set<string>();

// hin.m3u carries English + regional feeds (Pix, MENA/APAC variants,
// Cinemalu, Russia/Middle-East editions) — never show them as Hindi.
const HINDI_EXCLUDE = /sony\s*pix|movie\s*club|cinemalu|\bmena\b|\bapac\b|russia|\bmbc\b|good news today|\bme\b/i;

function readListCache(lang: TvLang): TvChannel[] | null {
  try {
    const raw = sessionStorage.getItem(LIST_CACHE_PREFIX + lang);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as TvChannel[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : null;
  } catch {
    return null;
  }
}

export default function LiveTV() {
  const [lang, setLang] = useState<TvLang>("hin");
  // Full pool from BOTH playlists (hin + eng merged); the guide shows the
  // current language slice below. Ids are lang-prefixed, so merge-safe.
  const [pool, setPool] = useState<TvChannel[]>([]);
  const channels = useMemo(() => {
    const list = pool.filter((c) => c.lang === lang);
    return lang === "hin" ? list.filter((c) => !HINDI_EXCLUDE.test(c.name)) : list;
  }, [pool, lang]);
  const [listLoading, setListLoading] = useState(true);
  const [listError, setListError] = useState("");
  const [statuses, setStatuses] = useState<Record<string, ProbeStatus>>({});
  // statusesRef is the authority for probe bookkeeping so the coalesced
  // write batch, the persist step and the render-time helpers all read the
  // same map. Kept in lockstep with the `statuses` state by commitStatuses.
  const statusesRef = useRef<Record<string, ProbeStatus>>({});
  const commitStatuses = (next: Record<string, ProbeStatus>) => {
    statusesRef.current = next;
    setStatuses(next);
  };
  // Probes land up to 5 at a time and each commit re-renders the whole
  // guide over a ~3k-channel list (a dozen O(n) passes each). Stage results
  // and flush on a short timer instead: identical guide, at most one render
  // per second instead of one per probe.
  const pendingRef = useRef<Record<string, ProbeStatus> | null>(null);
  const flushTimerRef = useRef<number | null>(null);
  const flushStatuses = () => {
    if (flushTimerRef.current) {
      window.clearTimeout(flushTimerRef.current);
      flushTimerRef.current = null;
    }
    const pending = pendingRef.current;
    if (!pending) return;
    pendingRef.current = null;
    commitStatuses({ ...statusesRef.current, ...pending });
  };
  const stageStatus = (id: string, status: ProbeStatus) => {
    if (!pendingRef.current) pendingRef.current = {};
    pendingRef.current[id] = status;
    if (flushTimerRef.current) return;
    flushTimerRef.current = window.setTimeout(flushStatuses, 1000);
  };
  const reasonsRef = useRef<Record<string, string>>({});
  const [currentId, setCurrentId] = useState<string>("");
  const [search, setSearch] = useState("");
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [ccOn, setCcOn] = useState(false);
  const [casting, setCasting] = useState(false);
  const [volume, setVolume] = useState(0.9);
  const [playerError, setPlayerError] = useState("");
  const [premium] = useState<PremiumChannel[]>(PREMIUM);
  const [premiumId, setPremiumId] = useState<string>("");
  // Live video id the Data API resolved for the current premium channel.
  // Empty until the lookup lands — the channel-ID embed covers that window.
  const [premiumLiveId, setPremiumLiveId] = useState<string>("");
  // "yts:<name>" of the seed being resolved, "" when nothing is. Drives the
  // resolving line and the seed card's active state.
  const [resolvingKey, setResolvingKey] = useState<string>("");
  // Monotonic id for the current resolve, same job as probeRunRef below: a
  // channel switch leaves its requests on the wire, so a late answer is
  // dropped instead of landing on the next channel.
  const liveRunRef = useRef(0);
  // Bound on a whole resolve; cleared as soon as the answer lands.
  const resolveTimerRef = useRef<number | null>(null);
  const [foreverId, setForeverId] = useState<string>("");
  const [foreverTitle, setForeverTitle] = useState<string>("");
  const [menuOpen, setMenuOpen] = useState(true);
  const [activeCategory, setActiveCategory] = useState<string>("News");
  const [settingsOpen, setSettingsOpen] = useState(false);
  // Mirror for the once-registered keydown listener, which must not close over
  // a stale settingsOpen.
  const settingsOpenRef = useRef(false);
  settingsOpenRef.current = settingsOpen;
  const settingsRef = useRef<HTMLElement | null>(null);
  const settingsTriggerRef = useRef<HTMLButtonElement | null>(null);
  // The gear that opened the drawer, so closing returns focus to it instead of
  // dropping the remote on <body> (where the next Space would hit the player).
  const closeSettings = () => {
    setSettingsOpen(false);
    keepMenuOpen();
  };

  // Returning focus on close is done here rather than in the close handlers so
  // every exit path (gear, X, backdrop, Escape) behaves the same. Driven by the
  // open->closed edge only, so it never steals focus on first mount.
  const wasSettingsOpenRef = useRef(false);
  useEffect(() => {
    if (settingsOpen) {
      wasSettingsOpenRef.current = true;
      return;
    }
    if (!wasSettingsOpenRef.current) return;
    wasSettingsOpenRef.current = false;
    settingsTriggerRef.current?.focus?.();
  }, [settingsOpen]);

  // Remote focus: opening the drawer moves focus to its first control.
  useEffect(() => {
    if (!settingsOpen) return;
    const node = settingsRef.current;
    if (!node) return;
    // Prefer a real setting over the close X: the close button is first in DOM
    // order, and a remote whose first OK press dismisses the drawer reads as
    // "the controls don't work".
    const first =
      node.querySelector<HTMLElement>("select, .glass-setting-toggle") ||
      node.querySelector<HTMLElement>("button");
    first?.focus?.();
  }, [settingsOpen]);

  // Arrow navigation inside the drawer. Buttons are not arrow-focusable, so a
  // remote's up/down did nothing here and the user was stuck on whichever
  // control the open effect happened to land on. Up/Down walk the drawer's
  // own controls in visual order; Left/Right are left to <select>, which needs
  // them to change the value.
  // Quality options, in one place: the <select> renders them and the remote
  // steps through them by the same order.
  const QUALITY_ORDER: Array<typeof quality> = ["max", "auto", "1080p", "720p", "480p"];

  const onSettingsDrawerKeyDown = (event: ReactKeyboardEvent<HTMLElement>) => {
    if (event.key !== "ArrowUp" && event.key !== "ArrowDown" && event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    const root = settingsRef.current;
    if (!root) return;
    const controls = Array.from(root.querySelectorAll<HTMLElement>("select, button")).filter(
      (el) => !el.hasAttribute("disabled") && el.tabIndex !== -1
    );
    if (controls.length === 0) return;

    // Left/Right step the quality <select> instead of opening its popup, which
    // a remote cannot operate. Only the select consumes them; on a button they
    // stay free for the browser.
    if (event.target instanceof HTMLSelectElement && (event.key === "ArrowLeft" || event.key === "ArrowRight")) {
      const step = event.key === "ArrowLeft" ? -1 : 1;
      const next = QUALITY_ORDER[(QUALITY_ORDER.indexOf(quality) + step + QUALITY_ORDER.length) % QUALITY_ORDER.length];
      event.preventDefault();
      event.stopPropagation();
      setQuality(next);
      return;
    }

    // Up/Down walk the drawer's own controls. This also runs while the <select>
    // is focused, so the remote can leave it: a native select swallows Up/Down
    // and there is no other way off it without a pointer.
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") return;
    const current = controls.indexOf(document.activeElement as HTMLElement);
    const dir = event.key === "ArrowDown" ? 1 : -1;
    const next = current < 0 ? 0 : (current + dir + controls.length) % controls.length;
    event.preventDefault();
    event.stopPropagation();
    controls[next].focus();
  };
  const [quality, setQuality] = useState<"auto" | "max" | "1080p" | "720p" | "480p">("max");
  const [reducedMotion, setReducedMotion] = useState(false);
  const [highContrast, setHighContrast] = useState(false);
  const [largeText, setLargeText] = useState(false);
  // Failed streams go red and leave the guide (default). Turn off to
  // audit the dead ones instead of hiding them.
  const [hideUnplayable, setHideUnplayable] = useState<boolean>(() => {
    try {
      const v = localStorage.getItem("auracast_hide_unplayable");
      return v === null ? true : v !== "0";
    } catch { return true; }
  });
  const setHideUnplayableAndSave = (value: boolean) => {
    setHideUnplayable(value);
    try { localStorage.setItem("auracast_hide_unplayable", value ? "1" : "0"); } catch {}
  };
  const [categoryRevision, setCategoryRevision] = useState(0);
  const [favoriteIds, setFavoriteIds] = useState<string[]>(() => {
    try { return JSON.parse(localStorage.getItem("auracast_favourites") || "[]"); } catch { return []; }
  });
  // Membership test runs once per channel per render across the guide;
  // a Set keeps that linear instead of O(channels x favourites).
  const favoriteIdSet = useMemo(() => new Set(favoriteIds), [favoriteIds]);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  // Plain div owned by React — YT.Player creates/removes its own iframe
  // INSIDE it. Never hand a React-rendered <iframe> to YT.Player: the API
  // replaces that node, and React's later removeChild crashes the whole
  // tree (white screen). This was the livetv white-screen cause.
  const ytWrapRef = useRef<HTMLDivElement | null>(null);
  const ytPlayerRef = useRef<any>(null);
  const [ytApiReady, setYtApiReady] = useState<boolean>(() => typeof window !== "undefined" && !!(window as any).YT?.Player);
  const mutedRef = useRef(muted);
  mutedRef.current = muted;
  const stageRef = useRef<HTMLDivElement | null>(null);
  const hlsRef = useRef<any>(null);
  const menuTimerRef = useRef<number | null>(null);
  // Ephemeral toast timer and the delayed 1080p quality retry both outlive
  // the player they were scheduled for; both are cleared on switch/unmount.
  const transientTimerRef = useRef<number | null>(null);
  const qualityRetryRef = useRef<number | null>(null);
  // Monotonic id for the current probe pass. A language switch tears the
  // pass down but the fetches it started are already in flight (probeChannel
  // owns its own AbortController), so late results are dropped by comparing
  // against this instead of being applied out of order.
  const probeRunRef = useRef(0);
  // Pause discipline: a deliberate user pause must stick. The autoplay
  // effect and the gesture-unlock handler used to re-play seconds later.
  const userPausedRef = useRef(false);
  const attachedRef = useRef("");
  // Caps same-type YouTube auto-hops so an all-dead row stops with an
  // error instead of cycling forever. Reset on every successful play.
  const ytHopRef = useRef(0);

  // Ephemeral toast on top of the player error slot. One timer slot, always
  // cancelled before re-arming: a second toast used to race the first one's
  // expiry, and both timers outlived the component.
  const showTransient = (text: string) => {
    setPlayerError(text);
    if (transientTimerRef.current) window.clearTimeout(transientTimerRef.current);
    transientTimerRef.current = window.setTimeout(() => {
      transientTimerRef.current = null;
      setPlayerError((prev) => (prev === text ? "" : prev));
    }, 2600);
  };

  // YouTube captions toggle (CloudStream parity). No-op for HLS.
  const toggleCaptions = () => {
    const player = ytPlayerRef.current;
    if (!player || (!premiumId && !foreverId)) return;
    try {
      if (ccOn) {
        player.unloadModule("captions");
        setCcOn(false);
      } else {
        player.loadModule("captions");
        try {
          player.setOption("captions", "track", { languageCode: "en" });
        } catch {}
        setCcOn(true);
      }
    } catch {}
    keepMenuOpen();
  };

  // Chromecast (experimental): playlist HLS only — YouTube embeds can't
  // be cast to the default receiver, so those get a hint instead.
  const castCurrent = async () => {
    if (premiumId || foreverId) {
      showTransient("Casting works for playlist channels — YouTube stays on this screen.");
      return;
    }
    if (!current) return;
    if (!castSupported()) {
      showTransient("Casting needs Chrome on the same Wi-Fi.");
      return;
    }
    setCasting(true);
    try {
      await castMedia({ url: current.url, title: current.name });
      showTransient(`Casting ${current.name}…`);
    } catch {
      showTransient("No Cast devices found.");
    } finally {
      setCasting(false);
      keepMenuOpen();
    }
  };

  // Mute toggle applied to every player: <video> + YouTube embed.
  const setMutedAndApply = (value: boolean) => {
    setMuted(value);
    const v = videoRef.current;
    if (v) {
      try {
        v.muted = value;
      } catch {}
    }
    const player = ytPlayerRef.current;
    if (player) {
      try {
        if (value) player.mute();
        else player.unMute();
      } catch {}
    }
  };

  // YouTube IFrame API handle for the mounted embed (drives unmute +
  // 1080p default with auto fallback). The API pins the highest available
  // level (hd1080 → hd720 → auto) on ready and on every PLAYING event.
  const forceYtQuality = (player: any) => {
    try {
      const levels: string[] = player?.getAvailableQualityLevels?.() || [];
      if (levels.includes("hd1080")) player.setPlaybackQuality("hd1080");
      else if (levels.includes("hd720")) player.setPlaybackQuality("hd720");
      else if (levels.includes("large")) player.setPlaybackQuality("large");
      // If hd1080 exists but isn't picked yet (levels load async), retry once.
      if (!levels.includes("hd1080")) {
        if (qualityRetryRef.current) window.clearTimeout(qualityRetryRef.current);
        qualityRetryRef.current = window.setTimeout(() => {
          qualityRetryRef.current = null;
          try {
            const retry: string[] = player?.getAvailableQualityLevels?.() || [];
            if (retry.includes("hd1080")) player.setPlaybackQuality("hd1080");
          } catch {}
        }, 4000);
      }
    } catch {}
  };

  // Loads the YouTube IFrame API once; the player itself is created in
  // the mount effect below (needs the current video id).
  useEffect(() => {
    const w = window as any;
    if (w.YT?.Player) {
      setYtApiReady(true);
      return;
    }
    let cancelled = false;
    const previous = w.onYouTubeIframeAPIReady;
    // Registered even when the script tag is already in the head. The tag
    // outlives an unmount, so a remount that returned early here would wait
    // forever on a callback nobody owns and YouTube would never play.
    w.onYouTubeIframeAPIReady = () => {
      if (!cancelled) setYtApiReady(true);
      if (typeof previous === "function") previous();
    };
    if (!document.querySelector("script[data-yt-iframe-api]")) {
      const tag = document.createElement("script");
      tag.src = "https://www.youtube.com/iframe_api";
      tag.setAttribute("data-yt-iframe-api", "1");
      tag.async = true;
      document.head.appendChild(tag);
    }
    return () => {
      cancelled = true;
    };
  }, []);

  const keepMenuOpen = () => {
    setMenuOpen(true);
    if (menuTimerRef.current) window.clearTimeout(menuTimerRef.current);
    menuTimerRef.current = window.setTimeout(() => setMenuOpen(false), 4000);
  };

  const toggleFavorite = (id: string) => {
    setFavoriteIds((prev) => {
      const next = prev.includes(id) ? prev.filter((value) => value !== id) : [...prev, id];
      try { localStorage.setItem("auracast_favourites", JSON.stringify(next)); } catch {}
      return next;
    });
  };

  // Favourite IDs: m3u channels use their channel id as-is;
  // YouTube uses stable prefixes so they survive video-ID refreshes.
  const favIdForPremium = (channelId: string) => `ytp:${channelId}`;
  const favIdForSeed = (name: string) => `yts:${name}`;

  // Auto-favourite: watching the same channel for 3+ minutes adds it.
  // Previously this was promised but never implemented — timer resets on
  // every channel switch. Applies to m3u + YouTube alike. foreverTitle is
  // the seed selector, so the timer survives the API lookup that stands
  // between the tap and the first frame.
  const watchId = currentId || (premiumId ? favIdForPremium(premiumId) : "") || (foreverTitle ? favIdForSeed(foreverTitle) : "");
  useEffect(() => {
    if (!watchId) return;
    const timer = window.setTimeout(() => {
      setFavoriteIds((prev) => {
        if (prev.includes(watchId)) return prev;
        const next = [...prev, watchId];
        try { localStorage.setItem("auracast_favourites", JSON.stringify(next)); } catch {}
        return next;
      });
    }, 3 * 60 * 1000);
    return () => window.clearTimeout(timer);
  }, [watchId]);

  const selectCategory = (category: string) => {
    setActiveCategory(category);
    setSearch("");
    setCategoryRevision((revision) => revision + 1);
    keepMenuOpen();
  };

  const closeMenu = () => {
    if (menuTimerRef.current) {
      window.clearTimeout(menuTimerRef.current);
      menuTimerRef.current = null;
    }
    setMenuOpen(false);
  };

  useEffect(() => {
    keepMenuOpen();
    document.body.classList.add("live-tv-menu-open");
    return () => {
      if (menuTimerRef.current) window.clearTimeout(menuTimerRef.current);
      document.body.classList.remove("live-tv-menu-open");
    };
  }, []);

  useEffect(() => {
    document.body.classList.toggle("live-tv-menu-open", menuOpen);
    if (!menuOpen && menuTimerRef.current) {
      window.clearTimeout(menuTimerRef.current);
      menuTimerRef.current = null;
    }
    return () => document.body.classList.remove("live-tv-menu-open");
  }, [menuOpen]);

  // Premium playback resolves the channel's current live video id through
  // the Data API and plays that. "channel" is the channel-ID embed used when
  // resolution comes back empty (offline, paused API) or the resolved player
  // errors; navigation then advances to the next item in the active category.
  const [premiumMode, setPremiumMode] = useState<"resolving" | "channel" | "video">("channel");
  const premiumModeRef = useRef<"resolving" | "channel" | "video">("channel");
  // Remounts the YouTube iframe without changing channel.
  const [playerRevision, setPlayerRevision] = useState(0);
  const fallbackTimerRef = useRef<number | null>(null);

  // Unmount sweep for every timer this page owns. Each one used to outlive
  // teardown: the toast and the 1080p quality retry wrote state on a
  // component that no longer existed, and the menu timer could re-add the
  // class on <body> after the class had already been removed.
  useEffect(() => {
    const timers = [menuTimerRef, transientTimerRef, qualityRetryRef, flushTimerRef, fallbackTimerRef, resolveTimerRef];
    return () => {
      for (const ref of timers) {
        if (ref.current) window.clearTimeout(ref.current);
        ref.current = null;
      }
    };
  }, []);

  const clearResolveTimer = () => {
    if (resolveTimerRef.current) {
      window.clearTimeout(resolveTimerRef.current);
      resolveTimerRef.current = null;
    }
  };

  // One resolve, bounded and race-safe: the answer is applied only if this
  // play is still the active one, and an empty/failed/overdue answer always
  // lands on `fallback` so the stage can never stay black.
  const resolveThen = (
    key: string,
    load: () => Promise<string | null>,
    apply: (id: string) => void,
    fallback: () => void
  ) => {
    const run = liveRunRef.current;
    setResolvingKey(key);
    const settle = (id: string | null) => {
      clearResolveTimer();
      if (liveRunRef.current !== run || attachedRef.current !== key) return;
      setResolvingKey("");
      if (id) apply(id);
      else fallback();
    };
    load().then(settle, () => settle(null));
    clearResolveTimer();
    resolveTimerRef.current = window.setTimeout(() => settle(null), LIVE_RESOLVE_TIMEOUT);
  };

  const playPremium = (p: PremiumChannel) => {
    destroyPlayer();
    clearResolveTimer();
    if (fallbackTimerRef.current) window.clearTimeout(fallbackTimerRef.current);
    fallbackTimerRef.current = null;
    setCurrentId("");
    setForeverId("");
    setForeverTitle("");
    setPlayerError("");
    userPausedRef.current = false;
    attachedRef.current = `ytp:${p.channelId}`;
    liveRunRef.current += 1;
    setPremiumLiveId("");
    premiumModeRef.current = "resolving";
    setPremiumMode("resolving");
    setPremiumId(p.channelId);
    resolvePremium(p, false);
  };

  // Shared by first play and Retry so both resolve identically. `force`
  // drops the cached id: Retry is the user's "this is wrong, ask again".
  const resolvePremium = (p: PremiumChannel, force: boolean) => {
    if (force) dropLiveId(`chan:${p.channelId}`);
    resolveThen(
      `ytp:${p.channelId}`,
      () => resolvePremiumLiveId(p),
      (id) => {
        setPremiumLiveId(id);
        premiumModeRef.current = "video";
        setPremiumMode("video");
      },
      // No live video resolved — the channel-ID embed is the fallback, and
      // its own bounded timer still gets a turn before navigation moves on.
      () => {
        premiumModeRef.current = "channel";
        setPremiumMode("channel");
      }
    );
  };

  // Forever-live: the current live video comes from the seed's query/match
  // through the Data API, exactly like Premium. The stored id is only the
  // last resort for when the API finds nothing.
  const playForever = (seed: ForeverChannel) => {
    destroyPlayer();
    clearResolveTimer();
    setCurrentId("");
    setPremiumId("");
    setPremiumLiveId("");
    setPlayerError("");
    userPausedRef.current = false;
    attachedRef.current = `yts:${seed.name}`;
    liveRunRef.current += 1;
    setForeverTitle(seed.name);
    setForeverId("");
    resolveSeed(seed, false);
  };

  const resolveSeed = (seed: ForeverChannel, force: boolean) => {
    if (force) dropLiveId(`seed:${seed.name}`);
    resolveThen(
      `yts:${seed.name}`,
      () => resolveSeedLiveId(seed),
      (id) => setForeverId(id),
      () => {
        // Nothing live resolved. The stored id keeps the row playable, and
        // the player error path reports it if that stream is dead too.
        const stored = seed.fallbackVideoId || "";
        if (stored) setForeverId(stored);
        else setPlayerError(`${seed.name} is offline right now — try again later.`);
      }
    );
  };

  const stepPremium = (dir: 1 | -1) => {
    if (premium.length === 0) return;
    const idx = Math.max(0, premium.findIndex((p) => p.channelId === premiumId));
    const next = premium[(idx + dir + premium.length) % premium.length];
    if (next) playPremium(next);
  };

  const premiumCurrent = premium.find((p) => p.channelId === premiumId) || null;
  // The API player carries the resolved live video: premium's primary path
  // and every seed. The stored ids only show up when resolution found
  // nothing. Premium's channel-ID embed stays a plain iframe.
  const ytVideoId =
    premiumCurrent && premiumMode === "video"
      ? premiumLiveId || premiumCurrent.fallbackVideoId
      : !premiumCurrent && foreverId
        ? foreverId
        : null;

  // YouTube player lifecycle. The API builds its own iframe inside the
  // React-owned mount div and destroy() removes it — React never touches
  // API-owned nodes, so channel switches can't crash the tree.
  useEffect(() => {
    if (!ytVideoId || !ytApiReady) return;
    const mount = ytWrapRef.current;
    const w = window as any;
    if (!mount || !w.YT?.Player) return;
    let player: any = null;
    try {
      // The previous player was destroyed but its iframe lingers in the
      // mount div — a new YT.Player on top of it keeps showing the OLD
      // video (stage never refreshes). Clear first; the div is React-owned
      // and empty by contract, so this is always safe.
      try {
        ytPlayerRef.current?.destroy?.();
      } catch {}
      ytPlayerRef.current = null;
      mount.innerHTML = "";
      player = new w.YT.Player(mount, {
        videoId: ytVideoId,
        width: "100%",
        height: "100%",
        playerVars: {
          autoplay: 1,
          mute: 1,
          rel: 0,
          modestbranding: 1,
          playsinline: 1,
          enablejsapi: 1,
          origin: window.location.origin
        },
        events: {
          onReady: (event: any) => {
            if (premiumId && fallbackTimerRef.current) {
              window.clearTimeout(fallbackTimerRef.current);
              fallbackTimerRef.current = null;
            }
            try {
              forceYtQuality(event?.target || player);
              if (!mutedRef.current) (event?.target || player)?.unMute?.();
              else (event?.target || player)?.mute?.();
            } catch {}
          },
          onStateChange: (event: any) => {
            // Re-pin quality when the stream (re)starts playing.
            try {
              if (event?.data === w.YT?.PlayerState?.PLAYING) {
                forceYtQuality(event?.target);
                ytHopRef.current = 0;
                setPlaying(true);
                setPlayerError("");
              } else if (event?.data === w.YT?.PlayerState?.PAUSED) {
                setPlaying(false);
              }
            } catch {}
          },
          onError: (event: any) => {
            // 101/150 = embedding disabled, 100 = not found/ended,
            // 2 = bad param, 5 = HTML5 player error. Premium's video-ID
            // recovery is the final attempt before advancing in-category.
            // (A second `if (premiumId)` arm used to sit here and was
            // unreachable behind the first — same call, different message.)
            const code = event?.data;
            if (premiumId) {
              if (!advanceYtPremium()) setPlayerError("This live stream could not load. Try another channel.");
              return;
            }
            if (foreverId) {
              if (!advanceYtSeed()) setPlayerError("This live video ended — no playable channels left.");
              return;
            }
            if (code === 101 || code === 150) {
              setPlayerError("This live stream blocks embedding — try another channel.");
            } else if (code === 100) {
              setPlayerError("This live video ended — try another channel.");
            } else if (code === 2 || code === 5) {
              setPlayerError("Player error — tap Retry or try another channel.");
            }
          }
        }
      });
      ytPlayerRef.current = player;
    } catch {}
    return () => {
      // Drop any 1080p retry still aimed at the player being torn down.
      if (qualityRetryRef.current) {
        window.clearTimeout(qualityRetryRef.current);
        qualityRetryRef.current = null;
      }
      try {
        player?.destroy();
      } catch {}
      if (ytPlayerRef.current === player) ytPlayerRef.current = null;
    };
  }, [ytVideoId, ytApiReady, playerRevision]);

  useEffect(() => {
    if (!premiumCurrent) return;
    // "resolving" has its own bound (LIVE_RESOLVE_TIMEOUT in resolveThen);
    // arming this one on top of it would race the channel-ID embed in.
    if (premiumMode === "resolving") return;
    const channelId = premiumCurrent.channelId;
    fallbackTimerRef.current = window.setTimeout(() => {
      if (premiumId !== channelId || attachedRef.current !== `ytp:${channelId}`) return;
      if (premiumModeRef.current === "channel") {
        // The channel embed rendered but never reported playback: hop to the
        // video player (resolved id, or the stored last resort).
        premiumModeRef.current = "video";
        setPremiumMode("video");
        return;
      }
      if (!advanceYtPremium()) setPlayerError("This live stream could not load. Try another channel.");
    }, 12000);
    return () => {
      if (fallbackTimerRef.current) window.clearTimeout(fallbackTimerRef.current);
      fallbackTimerRef.current = null;
    };
  }, [premiumCurrent, premiumMode, premiumId, playerRevision]);

  const current = useMemo(
    () => channels.find((c) => c.id === currentId) || null,
    [channels, currentId]
  );

  // ---- playlist load: BOTH hin + eng merged fresh (v2 cache) ----
  useEffect(() => {
    let cancelled = false;
    setListLoading(true);
    setListError("");
    setPool([]);
    setPlayerError("");
    const stash = loadStatuses();
    const restored: Record<string, ProbeStatus> = {};
    for (const k of Object.keys(stash)) {
      // A "checking" row persisted by an interrupted pass is not a verdict.
      // Keeping it would permanently drop that channel out of every future
      // queue (it is neither absent nor "untested"), leaving it stuck on
      // "Checking…" forever.
      if (stash[k] && stash[k].s !== "checking") restored[k] = stash[k].s;
    }
    commitStatuses(restored);

    const loadOne = async (l: TvLang): Promise<TvChannel[]> => {
      const cached = readListCache(l);
      if (cached) return cached;
      const res = await fetch(l === "hin" ? HIN_PLAYLIST_URL : ENG_PLAYLIST_URL);
      if (!res.ok) throw new Error(`playlist HTTP ${res.status}`);
      const list = parseM3U(await res.text(), l);
      try {
        sessionStorage.setItem(LIST_CACHE_PREFIX + l, JSON.stringify(list));
      } catch {}
      return list;
    };

    Promise.allSettled([loadOne("hin"), loadOne("eng")]).then((results) => {
      if (cancelled) return;
      const merged: TvChannel[] = [];
      const failed: string[] = [];
      (["hin", "eng"] as TvLang[]).forEach((l, i) => {
        const r = results[i];
        if (r.status === "fulfilled") merged.push(...r.value);
        else failed.push(l);
      });
      setPool(merged);
      setListLoading(false);
      if (merged.length === 0) {
        setListError("Could not fetch the channel lists. Check connection and retry.");
      } else if (failed.length > 0) {
        setListError(`Could not refresh the ${failed.join("/").toUpperCase()} list — showing the other.`);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Pick the first News item once the initial pool loads. Re-pick only when
  // language data changes; category changes keep the current playback.
  useEffect(() => {
    if (premiumId || foreverId) return;
    if (currentId && channels.some((channel) => channel.id === currentId)) return;
    const first = getNavigationItems()[0];
    if (!first) return;
    if (first.kind === "premium") playPremium(first.channel);
    else if (first.kind === "seed") playForever(first.channel);
    else playChannel(first.channel);
  }, [channels, lang, currentId, premiumId, foreverId, statuses]);

  // ---- background health prober (concurrency-limited, persisted) ----
  // Each channel is fetched at most once per session, per language slice.
  // Two guards make that true:
  //   1. sessionProbed — "untested" is not a verdict (CORS block, timeout,
  //      temporary HTTP all land there), so a status-only filter re-queued
  //      every one of them on the next pass and re-fetched the whole list.
  //   2. probeRunRef — a language switch tears the pass down, but the fetches
  //      it started are already on the wire; late results are dropped instead
  //      of landing on top of the next pass.
  useEffect(() => {
    if (channels.length === 0) return;
    const run = probeRunRef.current + 1;
    probeRunRef.current = run;
    let stopped = false;
    const alive = () => !stopped && probeRunRef.current === run;
    const queue = channels.filter((c) => {
      if (sessionProbed.has(c.id)) return false;
      const s = statusesRef.current[c.id];
      return !s || s === "untested";
    });
    if (queue.length === 0) return;
    // Claim the whole queue up front: a switch mid-pass must not hand the
    // next pass the same ids, and "Checking…" lands in the guide in one go.
    const claimed = queue.map((ch) => ch.id);
    for (const id of claimed) {
      sessionProbed.add(id);
      stageStatus(id, "checking");
    }
    flushStatuses();

    const persist = () => {
      flushStatuses();
      const stash = loadStatuses();
      const current = statusesRef.current;
      for (const k of Object.keys(stash)) {
        if (stash[k] && stash[k].s === "checking") delete stash[k];
      }
      for (const k of Object.keys(current)) {
        if (current[k] === "checking") continue;
        stash[k] = { s: current[k], at: Date.now() };
      }
      saveStatuses(stash);
    };

    const resolved = new Set<string>();
    const mark = (id: string, s: ProbeStatus, reason = "") => {
      resolved.add(id);
      if (reason) reasonsRef.current[id] = reason;
      stageStatus(id, s);
    };

    const workers = Array.from({ length: 5 }, async () => {
      while (alive()) {
        const ch = queue.shift();
        if (!ch) break;
        try {
          const r = await probeChannel(ch);
          if (!alive()) return;
          mark(ch.id, r.status, r.reason);
        } catch {
          if (!alive()) return;
          mark(ch.id, "untested", "probe blocked");
        }
      }
    });

    // No periodic re-persist: the pass now runs to completion, so writing the
    // whole status map on a 15s interval was re-serialising ~3k entries for
    // no new information. Draining and teardown are the only two checkpoints
    // worth a write, and teardown still covers an early navigate away.
    Promise.all(workers).then(() => {
      if (alive()) persist();
    });
    return () => {
      stopped = true;
      // Hand back the ids this pass claimed but never resolved — at most one
      // per worker, so at most five. Without this they would hold their claim
      // for the rest of the session and sit on "Checking…" with no pass left
      // to finish them.
      for (const id of claimed) {
        if (!resolved.has(id)) sessionProbed.delete(id);
      }
      persist();
    };
  }, [pool, lang]);

  // ---- playback ----
  const destroyPlayer = () => {
    try {
      hlsRef.current?.destroy();
    } catch {}
    hlsRef.current = null;
    try {
      ytPlayerRef.current?.destroy?.();
    } catch {}
    ytPlayerRef.current = null;
    const v = videoRef.current;
    if (v) {
      try {
        v.pause();
        v.removeAttribute("src");
        v.load();
      } catch {}
    }
  };

  useEffect(() => destroyPlayer, []);

  const markDead = (id: string, reason: string) => {
    reasonsRef.current[id] = reason;
    // Immediate, not staged: the guide should drop the row on the failure
    // that killed it, not up to a second later.
    commitStatuses({ ...statusesRef.current, [id]: "dead" });
  };

  // Navigation skips sunk channels: blocked/dead (incl. autoplay failures)
  // are never landed on via keys or prev/next buttons. The map is a parameter
  // so the once-registered keydown listener can test against a snapshot
  // instead of re-registering on every status commit.
  const isUnplayable = (id: string, map: Record<string, ProbeStatus> = statuses): boolean => {
    const s = map[id];
    return s === "blocked" || s === "dead";
  };

  const playChannel = (ch: TvChannel) => {
    // State first: when switching from a YouTube embed the <video> element
    // isn't mounted yet (videoRef is null) — the autoplay effect below
    // attaches the stream once it mounts. Early-returning here used to
    // silently swallow the tap and strand the old YouTube player on screen.
    setCurrentId(ch.id);
    setPremiumId("");
    setPremiumLiveId("");
    setForeverId("");
    setForeverTitle("");
    setPlayerError("");
    setPlaying(false);
    userPausedRef.current = false;
    attachedRef.current = "";
    // Invalidate the YouTube resolve still on the wire: its answer belongs
    // to a channel the user just navigated away from.
    liveRunRef.current += 1;
    clearResolveTimer();
    setResolvingKey("");
    destroyPlayer();
    const v = videoRef.current;
    if (!v) return;
    attachedRef.current = ch.id;

    const st = statuses[ch.id];
    if (st === "blocked") {
      setPlayerError(`Likely geo/region locked (${reasonsRef.current[ch.id] || "blocked source"})`);
    }

    const canNative =
      typeof v.canPlayType === "function" &&
      (v.canPlayType("application/vnd.apple.mpegurl") !== "" ||
        v.canPlayType("application/x-mpegURL") !== "");
    if (canNative) {
      v.src = ch.url;
      // Autoplay policy only gates *starting* with sound: begin muted so
      // play() never rejects on policy, then restore the sound preference
      // once playback is running (unmuting a playing video needs no gesture).
      v.muted = true;
      v.volume = volume;
      v.play()
        ?.then(() => {
          setPlaying(true);
          if (!muted) {
            try {
              v.muted = false;
            } catch {}
          }
        })
        .catch(() => {
          // networkState timing is unreliable at reject time — v.error
          // catches the real failures (NO_SOURCE). Either way a genuine
          // failure flips the channel red immediately.
          if (v.networkState === 3 || v.error) {
            markDead(ch.id, "unreachable");
            if (!advanceToNextPlayable(ch.id)) {
              setPlayerError("Can't play this channel (unreachable). No playable channels left.");
            }
          } else {
            setPlayerError("Tap play to start — autoplay was blocked.");
          }
        });
      return;
    }

    const Hls = window.Hls;
    if (!Hls || !Hls.isSupported()) {
      setPlayerError("This browser can't play HLS here (hls.js missing).");
      markDead(ch.id, "no HLS support");
      return;
    }
    const hls = new Hls({ maxBufferLength: 30, manifestLoadingMaxRetry: 1, levelLoadingMaxRetry: 1 });
    hlsRef.current = hls;
    hls.on(Hls.Events.ERROR, (_e: any, data: any) => {
      if (!data || !data.fatal) return;
      if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
        try {
          hls.recoverMediaError();
          return;
        } catch {}
      }
      markDead(ch.id, data.details || "stream error");
      setPlaying(false);
      // Dead stream: hop to the next channel in guide order, never random.
      if (!advanceToNextPlayable(ch.id)) {
        setPlayerError(`Can't play this channel (${data.details || "stream error"}). No playable channels left.`);
      }
    });
    hls.on(Hls.Events.MANIFEST_PARSED, () => {
      // Max quality first: pin to the highest available level. Specific
      // picks fall back to the closest match; "auto" stays adaptive.
      if (quality === "max") {
        const top = hls.levels
          .map((level: any, index: number) => ({ height: level.height || 0, index }))
          .sort((a: any, b: any) => b.height - a.height)[0];
        if (top) hls.currentLevel = top.index;
      } else if (quality !== "auto") {
        const targetHeight = Number(quality.replace("p", ""));
        const matchingLevel = hls.levels
          .map((level: any, index: number) => ({ height: level.height || 0, index }))
          .sort((a: any, b: any) => Math.abs(a.height - targetHeight) - Math.abs(b.height - targetHeight))[0];
        if (matchingLevel) hls.currentLevel = matchingLevel.index;
      }
      v.muted = true;
      v.volume = volume;
      v.play()
        ?.then(() => {
          setPlaying(true);
          if (!muted) {
            try {
              v.muted = false;
            } catch {}
          }
          if (statusesRef.current[ch.id] !== "playable") {
            commitStatuses({ ...statusesRef.current, [ch.id]: "playable" });
          }
        })
        .catch(() => {
          // networkState timing is unreliable at reject time — v.error
          // catches the real failures (NO_SOURCE). Either way a genuine
          // failure flips the channel red immediately.
          if (v.networkState === 3 || v.error) {
            markDead(ch.id, "unreachable");
            if (!advanceToNextPlayable(ch.id)) {
              setPlayerError("Can't play this channel (unreachable). No playable channels left.");
            }
          } else {
            setPlayerError("Tap play to start — autoplay was blocked.");
          }
        });
    });
    hls.loadSource(ch.url);
    hls.attachMedia(v);
  };

  // Auto-attach only: fires once per channel when the <video> element
  // mounts (e.g. after switching from YouTube). Never re-fires on a plain
  // user pause — that used to resume playback seconds later.
  useEffect(() => {
    if (current && videoRef.current && !premiumId && !foreverId && !playing && !userPausedRef.current && attachedRef.current !== currentId) {
      attachedRef.current = currentId;
      playChannel(current);
    }
  }, [current, currentId, channels.length, premiumId, foreverId, playing]);

  const stepChannel = (dir: 1 | -1) => {
    const items = getNavigationItems();
    if (items.length === 0) return;
    let idx = items.findIndex((item) =>
      item.kind === "premium"
        ? item.channel.channelId === premiumId
        : item.kind === "seed"
          ? item.channel.name === foreverTitle
          : item.channel.id === currentId
    );
    if (idx < 0) idx = dir === 1 ? -1 : 0;
    for (let step = 0; step < items.length; step++) {
      idx = (idx + dir + items.length) % items.length;
      const next = items[idx];
      if (next.kind === "premium") {
        playPremium(next.channel);
        return;
      }
      if (next.kind === "seed") {
        playForever(next.channel);
        return;
      }
      if (!isUnplayable(next.channel.id)) {
        playChannel(next.channel);
        return;
      }
    }
  };

  const toggleFullscreen = () => {
    const el = stageRef.current as any;
    if (!el) return;
    try {
      if (document.fullscreenElement) {
        document.exitFullscreen()?.catch?.(() => {});
      } else if (el.requestFullscreen) {
        el.requestFullscreen()?.catch?.(() => {});
      } else if (el.webkitRequestFullscreen) {
        el.webkitRequestFullscreen();
      }
    } catch {}
  };

  // The keydown listener is registered once and reads through this snapshot,
  // refreshed every render. It used to have no dependency array, so it tore
  // down and re-added a window listener on every single render — and any
  // value it closed over was whatever that render happened to see.
  const keyStateRef = useRef({ playing, muted, premiumId, foreverId, currentId, channels, statuses, stepChannel, selectCategory, playChannel });
  keyStateRef.current = { playing, muted, premiumId, foreverId, currentId, channels, statuses, stepChannel, selectCategory, playChannel };

  // True when the key landed on something that owns it itself. The old guard
  // only covered input/textarea/select, so every BUTTON in the app — the
  // settings drawer toggles, the close X, channel cards, category items — was
  // still swallowed by the page shortcuts: Space was preventDefault'd into
  // play/pause (a focused "Reduce motion" toggle stayed off while the player
  // started) and Enter never reached the button's activation. A remote has
  // no other way to press a control, so the whole drawer was dead to it.
  // The page shortcuts are now the fallback for keys aimed at the page body.
  const keyBelongsToControl = (target: EventTarget | null): boolean => {
    const el = target as HTMLElement | null;
    if (!el || typeof el.closest !== "function") return false;
    return !!el.closest("button, a[href], input, textarea, select, [role='button'], [contenteditable='true']");
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Escape always closes the drawer, from anywhere including a control.
      if (e.key === "Escape") {
        if (settingsOpenRef.current) {
          setSettingsOpen(false);
          keepMenuOpen();
        }
        return;
      }
      if (keyBelongsToControl(e.target)) return;
      const s = keyStateRef.current;
      if (e.key === " ") {
        e.preventDefault();
        const player = ytPlayerRef.current;
        if (player && (s.premiumId || s.foreverId)) {
          try {
            if (s.playing) {
              player.pauseVideo();
              userPausedRef.current = true;
            } else {
              player.playVideo();
              userPausedRef.current = false;
            }
          } catch {}
          return;
        }
        const v = videoRef.current;
        if (!v) return;
        if (v.paused) {
          userPausedRef.current = false;
          v.play()?.then(() => setPlaying(true)).catch(() => {});
        } else {
          userPausedRef.current = true;
          v.pause();
          setPlaying(false);
        }
      } else if (e.key === "m" || e.key === "M") {
        setMutedAndApply(!s.muted);
      } else if (e.key === "f" || e.key === "F") {
        toggleFullscreen();
      } else if (e.key === "ArrowRight") {
        s.stepChannel(1);
      } else if (e.key === "ArrowLeft") {
        s.stepChannel(-1);
      } else if (/^[0-9]$/.test(e.key) && s.channels.length > 0) {
        const shortcutIndex = e.key === "0" ? 9 : Number(e.key) - 1;
        for (let step = 0; step < s.channels.length; step++) {
          const target = s.channels[(shortcutIndex + step) % s.channels.length];
          if (target && !isUnplayable(target.id, s.statuses)) {
            s.selectCategory(target.category);
            s.playChannel(target);
            break;
          }
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (playing) ytHopRef.current = 0;
  }, [playing]);

  useEffect(() => {
    const v = videoRef.current;
    if (v) {
      v.muted = muted;
      v.volume = volume;
    }
  }, [muted, volume]);

  // Strict autoplay policies: the first user gesture anywhere unlocks
  // playback with sound (covers browsers that blocked the initial attempt).
  // Never fights a deliberate user pause — that used to resume playback
  // on the next click anywhere.
  useEffect(() => {
    const unlock = () => {
      const player = ytPlayerRef.current;
      if (player && !muted) {
        try {
          player.unMute();
        } catch {}
      }
      if (userPausedRef.current) return;
      const v = videoRef.current;
      if (v && v.paused && (currentId || premiumId || foreverId)) {
        v.muted = muted;
        v.volume = volume;
        v.play()?.then(() => setPlaying(true)).catch(() => {});
      }
    };
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, [currentId, premiumId, foreverId, muted, volume]);

  // Guide source of truth: dead/blocked channels are removed (not just
  // sunk) while hiding is on — a channel that fails playback vanishes
  // instead of sitting green with an error toast.
  const visibleChannels = hideUnplayable ? channels.filter((c) => !isUnplayable(c.id)) : channels;
  const rails = categoryOrder()
    .map((cat) => ({ cat, items: visibleChannels.filter((c) => c.category === cat) }))
    .filter((r) => r.items.length > 0);
  const favoriteChannels = visibleChannels.filter((channel) => favoriteIdSet.has(channel.id));
  // Worst-first sort: playable on top, untested/checking next, and
  // blocked/dead (incl. autoplay-failure via markDead) sunk to the bottom.
  const statusRank = (id: string): number => {
    const s = statuses[id] || "untested";
    if (s === "playable") return 0;
    if (s === "checking" || s === "untested") return 1;
    if (s === "blocked") return 2;
    return 3;
  };
  const sinkUnplayable = (list: TvChannel[]): TvChannel[] =>
    [...list].sort((a, b) => statusRank(a.id) - statusRank(b.id));
  const selectedCategory = activeCategory || "Favourites";
  const selectedItems = sinkUnplayable(selectedCategory === "Favourites"
    ? favoriteChannels
    : visibleChannels.filter((channel) => channel.category === selectedCategory));
  const q = search.trim().toLowerCase();
  const searchResults = q
    ? sinkUnplayable(visibleChannels.filter((channel) => `${channel.name} ${channel.category} ${lang === "hin" ? "hindi" : "english"}`.toLowerCase().includes(q)))
    : [];
  const iconFor = (category: string) => ({ News: "◉", Music: "♫", Kids: "✦", Sports: "◈", Movies: "▣", Religious: "✧" }[category] || "●");

  // Favourite YouTube channels (by stable fav id) — shown in Favourites.
  const favPremium = premium.filter((p) => favoriteIdSet.has(favIdForPremium(p.channelId)));
  const favSeeds = FOREVER_SEEDS.filter((s) => favoriteIdSet.has(favIdForSeed(s.name)));

  // YouTube TV networks pinned above the playlist in their category.
  // Direct video-ID embeds (verified live); seeds play hardcoded video IDs.
  const PREMIUM_CATEGORY: Record<string, string> = {
    "DD News": "News",
    "DD Bharati": "Documentary",
    "ABP News": "News",
    "Republic TV": "News",
    "NDTV India": "News",
    "Times Now": "News",
    "TV9 Bharatvarsh": "News",
    "News24 Sports": "Sports",
    "Super Why": "Kids",
    "Ishtar Music": "Music",
    "Tips Official": "Music",
    "T-Series": "Music",
    "Bollywood Melodies": "Music",
    "Bollywood Gaane": "Music",
    "Aastha": "Religious",
    "Hare Krishna TV": "Religious"
  };
  const ytTopPremium = (cat: string): PremiumChannel[] =>
    premium.filter((p) => (PREMIUM_CATEGORY[p.name] || "News") === cat);
  const ytTopSeeds = (cat: string): ForeverChannel[] =>
    FOREVER_SEEDS.filter((s) => s.category === cat);

  type NavigationItem =
    | { kind: "playlist"; channel: TvChannel }
    | { kind: "premium"; channel: PremiumChannel }
    | { kind: "seed"; channel: ForeverChannel };
  const getNavigationItems = (): NavigationItem[] => {
    if (selectedCategory === "Favourites") {
      return [
        ...favPremium.map((channel) => ({ kind: "premium" as const, channel })),
        ...favSeeds.map((channel) => ({ kind: "seed" as const, channel })),
        ...favoriteChannels.map((channel) => ({ kind: "playlist" as const, channel }))
      ];
    }
    return [
      ...ytTopPremium(selectedCategory).map((channel) => ({ kind: "premium" as const, channel })),
      ...ytTopSeeds(selectedCategory).map((channel) => ({ kind: "seed" as const, channel })),
      ...selectedItems.map((channel) => ({ kind: "playlist" as const, channel }))
    ];
  };

  useEffect(() => {
    if (selectedCategory === "Favourites" || categoryRevision === 0) return;
    const first = getNavigationItems()[0];
    if (!first) return;
    if (first.kind === "premium") playPremium(first.channel);
    else if (first.kind === "seed") playForever(first.channel);
    else playChannel(first.channel);
  }, [categoryRevision, selectedCategory, channels.length]);

  // Tapping a sunk (blocked/dead) card jumps to the next playable in
  // the visible list instead of showing an error.
  const playOrSkip = (ch: TvChannel) => {
    if (!isUnplayable(ch.id)) {
      playChannel(ch);
      return;
    }
    const pool = q ? searchResults : selectedItems;
    const next = pool.find((c) => !isUnplayable(c.id));
    playChannel(next || ch);
  };

  // Sequential auto-advance on fatal playback failure: next channel in
  // guide order (wrapping), skipping anything known-unplayable including
  // the channel that just died. Never random. False when none playable.
  const advanceToNextPlayable = (deadId: string): boolean => {
    if (channels.length === 0) return false;
    let idx = channels.findIndex((c) => c.id === deadId);
    if (idx < 0) idx = -1;
    for (let step = 1; step <= channels.length; step++) {
      const next = channels[(idx + step) % channels.length];
      if (next && next.id !== deadId && !isUnplayable(next.id)) {
        selectCategory(next.category);
        playChannel(next);
        return true;
      }
    }
    return false;
  };

  // After Premium recovery fails, advance once through the active
  // category/filter list. The bound prevents an all-failing row cycling.
  const advanceYtPremium = (): boolean => {
    const items = getNavigationItems();
    if (items.length === 0 || ytHopRef.current >= items.length - 1) return false;
    const idx = items.findIndex((item) =>
      item.kind === "premium" && item.channel.channelId === premiumId
    );
    if (idx < 0) return false;
    for (let step = 1; step <= items.length - 1; step++) {
      const next = items[(idx + step) % items.length];
      if (next.kind === "premium") {
        ytHopRef.current += 1;
        playPremium(next.channel);
        return true;
      }
      if (next.kind === "seed") {
        ytHopRef.current += 1;
        playForever(next.channel);
        return true;
      }
      if (!isUnplayable(next.channel.id)) {
        ytHopRef.current += 1;
        playChannel(next.channel);
        return true;
      }
    }
    return false;
  };
  const advanceYtSeed = (): boolean => {
    const list = selectedCategory === "Favourites" ? favSeeds : ytTopSeeds(selectedCategory);
    if (list.length === 0 || ytHopRef.current >= list.length - 1) return false;
    ytHopRef.current += 1;
    const idx = list.findIndex((s) => s.name === foreverTitle);
    const next = list[(idx + 1 + list.length) % list.length];
    if (!next) return false;
    playForever(next);
    return true;
  };

  // Retry keeps playlist selection. For YouTube it re-resolves from scratch:
  // the cached id is dropped (a 24/7 stream can have been replaced since the
  // last lookup) and the fresh answer drives the same primary path a tap
  // would. If resolution still comes back empty, Premium falls to the
  // channel-ID embed and seeds to the stored id, exactly as on first play.
  const retryPlayback = () => {
    setPlayerError("");
    if (current && !isUnplayable(current.id)) {
      playChannel(current);
      return;
    }
    const pool = q ? searchResults : selectedItems;
    const next = pool.find((c) => !isUnplayable(c.id));
    if (next) {
      selectCategory(next.category);
      playChannel(next);
      return;
    }
    if (premiumCurrent) {
      destroyPlayer();
      liveRunRef.current += 1;
      setPremiumLiveId("");
      premiumModeRef.current = "resolving";
      setPremiumMode("resolving");
      resolvePremium(premiumCurrent, true);
      return;
    }
    const seed = FOREVER_SEEDS.find((s) => s.name === foreverTitle);
    if (seed) {
      destroyPlayer();
      liveRunRef.current += 1;
      setForeverId("");
      resolveSeed(seed, true);
    }
  };

  const renderCard = (channel: TvChannel) => {
    const status: ProbeStatus = statuses[channel.id] || "untested";
    const meta = STATUS_META[status];
    const isFavorite = favoriteIdSet.has(channel.id);
    return (
      <div key={channel.id} className={`glass-channel-card${channel.id === currentId ? " is-active" : ""}`} role="button" aria-label={`Play ${channel.name}, ${channel.category}, ${lang === "hin" ? "Hindi" : "English"}`} aria-current={channel.id === currentId ? "true" : undefined} tabIndex={0} onClick={() => { playOrSkip(channel); keepMenuOpen(); }} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); playOrSkip(channel); keepMenuOpen(); } }}>
        <span className="glass-channel-logo" style={{ position: "relative" }}>{(channel.name || "?")[0].toUpperCase()}{channel.logo ? <img src={channel.logo} alt="" loading="lazy" referrerPolicy="no-referrer" onError={(event) => { (event.currentTarget as HTMLImageElement).style.display = "none"; }} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", borderRadius: "inherit" }} /> : null}</span>
        <span className="glass-channel-main"><b>{channel.name}</b><small>{channel.category} · {lang === "hin" ? "Hindi" : "English"}</small><em><i style={{ background: meta.color }} />{meta.label}</em></span>
        <span className="glass-channel-actions"><span>{channel.geoMarked ? "G" : "HD"}</span><button type="button" aria-label={isFavorite ? `Remove ${channel.name} from favourites` : `Add ${channel.name} to favourites`} aria-pressed={isFavorite} onClick={(event) => { event.stopPropagation(); toggleFavorite(channel.id); }}>{isFavorite ? "★" : "☆"}</button></span>
      </div>
    );
  };

  const renderPremiumTopCard = (p: PremiumChannel) => {
    const favId = favIdForPremium(p.channelId);
    const isFav = favoriteIdSet.has(favId);
    // Poster follows the resolved live video when we have one, so the card
    // never advertises a thumbnail for a stream that has been replaced.
    const posterId = (p.channelId === premiumId && premiumLiveId) || p.fallbackVideoId;
    return (
    <div key={`yt-premium-${p.channelId}`} className={`glass-channel-card${p.channelId === premiumId ? " is-active" : ""}`} role="button" aria-label={`Play ${p.name} live channel`} aria-current={p.channelId === premiumId ? "true" : undefined} tabIndex={0} onClick={() => { playPremium(p); keepMenuOpen(); }} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); playPremium(p); keepMenuOpen(); } }}>
      <span className="glass-channel-logo" style={{ position: "relative" }}>{(p.name || "?")[0].toUpperCase()}<img src={p.logo} alt="" loading="lazy" referrerPolicy="no-referrer" onError={(event) => { const img = event.currentTarget as HTMLImageElement; img.onerror = null; img.src = `https://i.ytimg.com/vi/${posterId}/hqdefault.jpg`; }} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", borderRadius: "inherit" }} /></span>
      <span className="glass-channel-main"><b>{p.name}</b><small>YouTube · {p.caption}</small><em><i style={{ background: "#e62117" }} />LIVE · 24/7</em></span>
      <span className="glass-channel-actions"><span>HD</span><button type="button" aria-label={isFav ? `Remove ${p.name} from favourites` : `Add ${p.name} to favourites`} aria-pressed={isFav} onClick={(event) => { event.stopPropagation(); toggleFavorite(favId); }}>{isFav ? "★" : "☆"}</button></span>
    </div>
    );
  };

  const renderSeedTopCard = (s: ForeverChannel) => {
    // The active seed shows the id the API just resolved; the rest keep the
    // stored poster so the guide renders without waiting on a lookup.
    const vid = (foreverTitle === s.name && foreverId) || s.fallbackVideoId || "";
    const isActive = foreverTitle === s.name && (!!foreverId || resolvingKey === `yts:${s.name}`);
    const favId = favIdForSeed(s.name);
    const isFav = favoriteIdSet.has(favId);
    return (
    <div key={`yt-seed-${s.name}`} className={`glass-channel-card${isActive ? " is-active" : ""}`} role="button" aria-label={`Play ${s.name} live channel`} aria-current={isActive ? "true" : undefined} tabIndex={0} onClick={() => { playForever(s); keepMenuOpen(); }} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); playForever(s); keepMenuOpen(); } }}>
      <span className="glass-channel-logo" style={{ position: "relative" }}>{(s.name || "?")[0].toUpperCase()}{vid ? <img src={`https://i.ytimg.com/vi/${vid}/mqdefault.jpg`} alt="" loading="lazy" referrerPolicy="no-referrer" onError={(event) => { (event.currentTarget as HTMLImageElement).style.display = "none"; }} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", borderRadius: "inherit" }} /> : null}</span>
      <span className="glass-channel-main"><b>{s.name}</b><small>YouTube · {s.category} · Hindi</small><em><i style={{ background: "#e62117" }} />LIVE · 24/7</em></span>
      <span className="glass-channel-actions"><span>HD</span><button type="button" aria-label={isFav ? `Remove ${s.name} from favourites` : `Add ${s.name} to favourites`} aria-pressed={isFav} onClick={(event) => { event.stopPropagation(); toggleFavorite(favId); }}>{isFav ? "★" : "☆"}</button></span>
    </div>
    );
  };

  return (
    <main className={`glass-tv-app${menuOpen ? " menu-is-open" : " menu-is-hidden"}${reducedMotion ? " reduced-motion" : ""}${highContrast ? " high-contrast" : ""}${largeText ? " large-text" : ""}`} onMouseMove={keepMenuOpen} onTouchStart={keepMenuOpen}>
      <div className="glass-video-background" ref={stageRef} style={{ width: "100%", height: "100%", background: "#000" }}>
        {premiumCurrent ? (
          premiumMode === "resolving" ? null : premiumMode === "video" ? (
            <div ref={ytWrapRef} key={`p-${premiumLiveId || premiumCurrent.fallbackVideoId}-${playerRevision}`} className="yt-player-mount" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", background: "#000" }} />
          ) : (
            <iframe key={`p-${premiumCurrent.channelId}-${premiumMode}-${playerRevision}`} src={`https://www.youtube.com/embed/live_stream?channel=${premiumCurrent.channelId}&autoplay=1&mute=1&rel=0&modestbranding=1&playsinline=1`} title={premiumCurrent.name} onLoad={() => { if (attachedRef.current !== `ytp:${premiumCurrent.channelId}`) return; if (fallbackTimerRef.current) window.clearTimeout(fallbackTimerRef.current); fallbackTimerRef.current = null; setPlaying(true); setPlayerError(""); }} onError={() => { if (attachedRef.current !== `ytp:${premiumCurrent.channelId}`) return; if (premiumModeRef.current === "channel") { premiumModeRef.current = "video"; setPremiumMode("video"); return; } if (!advanceYtPremium()) setPlayerError("This live stream could not load. Try another channel."); }} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", border: 0, objectFit: "cover", background: "#000" }} allow="autoplay; encrypted-media; fullscreen" allowFullScreen />
          )
        ) : foreverId ? (
          <div ref={ytWrapRef} key={`f-${foreverId}-${playerRevision}`} className="yt-player-mount" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", background: "#000" }} />
        ) : <video ref={videoRef} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", background: "#000", objectFit: "cover" }} playsInline autoPlay muted={muted} controls={false} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onError={() => { const el = videoRef.current; if (!el || !el.getAttribute("src") || !currentId) return; markDead(currentId, "stream error"); setPlaying(false); if (!advanceToNextPlayable(currentId)) setPlayerError("Can't play this channel (unreachable). No playable channels left."); }} />}
        <div className="glass-video-shade" aria-hidden="true" />
      </div>

      <header className="glass-top-nav">
        <button type="button" className="glass-round-button" onClick={() => navigate("/next")} aria-label="Home"><Home size={17} /></button>
        <div className="glass-wordmark">PRANAV <b>TV</b></div>
        <div className="glass-nav-spacer" />
        <span className="glass-clock">{new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
        <button type="button" className="glass-round-button glass-hide-with-menu" onClick={() => { setMutedAndApply(!muted); keepMenuOpen(); }} aria-label={muted ? "Unmute" : "Mute"}>{muted ? <VolumeX size={17} /> : <Volume2 size={17} />}</button>
        {(premiumId || foreverId) && <button type="button" className="glass-round-button glass-hide-with-menu" style={ccOn ? { background: "#fff", color: "#000" } : undefined} onClick={toggleCaptions} aria-label={ccOn ? "Turn captions off" : "Turn captions on"} aria-pressed={ccOn}>CC</button>}
        <button type="button" className="glass-round-button glass-hide-with-menu" style={casting ? { background: "#fff", color: "#000" } : undefined} onClick={castCurrent} aria-label="Cast current channel to a device" aria-pressed={casting}>📺</button>
        <button type="button" ref={settingsTriggerRef} className="glass-round-button glass-hide-with-menu" onClick={() => { setSettingsOpen((open) => !open); keepMenuOpen(); }} aria-label={settingsOpen ? "Close player settings" : "Open player settings"} aria-expanded={settingsOpen} aria-controls="live-tv-settings">⚙</button>
      </header>

      {/* Backdrop for the settings drawer. Rendered only while open so it can
          never swallow clicks on the guide when the drawer is closed, and it
          gives the remote a click-anywhere-to-dismiss target. */}
      {settingsOpen && <div className="glass-settings-backdrop" aria-hidden="true" onClick={() => { setSettingsOpen(false); keepMenuOpen(); }} />}
      <aside id="live-tv-settings" ref={settingsRef} onKeyDown={onSettingsDrawerKeyDown} className={`glass-settings-drawer${settingsOpen ? " is-open" : ""}`} aria-label="Settings" aria-hidden={!settingsOpen} style={{ transform: settingsOpen ? undefined : "translateY(-60px)" }}>
        <div className="glass-settings-head"><div><span className="glass-overline">PLAYER SETTINGS</span><h2>Settings</h2></div><button type="button" className="glass-settings-close" onClick={closeSettings} aria-label="Close settings">×</button></div>
        <label className="glass-setting-row"><span><b>Stream quality</b><small>Best pins the top HLS level</small></span><select value={quality} onChange={(event) => setQuality(event.target.value as typeof quality)}><option value="max">Best quality</option><option value="auto">Auto</option><option value="1080p">1080p</option><option value="720p">720p</option><option value="480p">480p</option></select></label>
        <button type="button" className="glass-setting-row glass-setting-toggle" aria-pressed={reducedMotion} onClick={() => setReducedMotion((value) => !value)}><span><b>Reduce motion</b><small>Use calmer category transitions</small></span><i className={reducedMotion ? "is-on" : ""} /></button>
        <button type="button" className="glass-setting-row glass-setting-toggle" aria-pressed={highContrast} onClick={() => setHighContrast((value) => !value)}><span><b>High contrast</b><small>Increase guide and card separation</small></span><i className={highContrast ? "is-on" : ""} /></button>
        <button type="button" className="glass-setting-row glass-setting-toggle" aria-pressed={largeText} onClick={() => setLargeText((value) => !value)}><span><b>Larger text</b><small>Improve readability across the guide</small></span><i className={largeText ? "is-on" : ""} /></button>
        <button type="button" className="glass-setting-row glass-setting-toggle" aria-pressed={hideUnplayable} onClick={() => setHideUnplayableAndSave(!hideUnplayable)}><span><b>Hide unplayable</b><small>Remove failed streams from the guide</small></span><i className={hideUnplayable ? "is-on" : ""} /></button>
        <p className="glass-settings-hint">Number keys <b>1–9</b> select channels 1–9. Press <b>0</b> for channel 10.</p>
      </aside>

      <aside className="glass-language-nav" style={{ transform: menuOpen ? undefined : "translateX(-90px)" }}>
        <button type="button" className="glass-back-home" onClick={() => navigate("/next")}>‹ <span>Home</span></button>
        <div className="glass-section-label">LANGUAGES</div>
        {(["hin", "eng"] as TvLang[]).map((language) => <button key={language} type="button" className={`glass-language-item${lang === language ? " is-active" : ""}`} onClick={() => { setLang(language); selectCategory("Favourites"); }}><span className="glass-language-icon">{language === "hin" ? "अ" : "A"}</span><span>{language === "hin" ? "Hindi" : "English"}</span><small>{language === "hin" ? "हिंदी" : "EN"}</small></button>)}
        <div className="glass-section-label category-label">CATEGORIES</div>
        <button type="button" className={`glass-category-item${selectedCategory === "Favourites" ? " is-active" : ""}`} onClick={() => selectCategory("Favourites")}><span>★</span><b>Favourites</b><small>{favoriteChannels.length + favPremium.length + favSeeds.length}</small></button>
        {rails.map((rail) => <button key={rail.cat} type="button" className={`glass-category-item${selectedCategory === rail.cat ? " is-active" : ""}`} onClick={() => selectCategory(rail.cat)}><span>{iconFor(rail.cat)}</span><b>{rail.cat}</b><small>{rail.items.length}</small></button>)}
      </aside>

      <section className="glass-channel-drawer" style={{ transform: menuOpen ? undefined : "translateX(-90px)" }}>
        <div className="glass-drawer-head"><div><span className="glass-overline">{q ? "UNIVERSAL SEARCH" : selectedCategory.toUpperCase()}</span><h1>{q ? `${searchResults.length} results` : selectedCategory}</h1></div><button type="button" className="glass-menu-toggle" onClick={menuOpen ? closeMenu : keepMenuOpen}>{menuOpen ? "Hide" : "Menu"}</button></div>
        <div className="glass-universal-search"><span>⌕</span><input aria-label="Search channels by name, language, or category" value={search} onChange={(event) => { setSearch(event.target.value); keepMenuOpen(); }} placeholder="Search every channel, language or category" /><kbd>⌘ K</kbd></div>
        <div key={`${selectedCategory}-${categoryRevision}`} className="glass-channel-list category-swap">
          {!q && selectedCategory !== "Favourites" && ytTopPremium(selectedCategory).map(renderPremiumTopCard)}
          {!q && selectedCategory !== "Favourites" && ytTopSeeds(selectedCategory).map(renderSeedTopCard)}
          {!q && selectedCategory === "Favourites" && favPremium.map(renderPremiumTopCard)}
          {!q && selectedCategory === "Favourites" && favSeeds.map(renderSeedTopCard)}
          {(q ? searchResults : selectedItems).slice(0, 10).map(renderCard)}
          {!q && selectedCategory === "Favourites" && favoriteChannels.length === 0 && favPremium.length === 0 && favSeeds.length === 0 && <div className="glass-empty-state"><strong>Your favourites live here</strong><small>Tap ☆ on any channel — or watch 3 mins to auto-save.</small></div>}
          {!q && selectedItems.length > 10 && <div className="glass-list-note">Showing 10 of {selectedItems.length} · use next channel to continue</div>}
          {q && searchResults.length === 0 && <div className="glass-empty-state"><strong>No signal found</strong><small>Try a channel, language, or category name.</small></div>}
        </div>
      </section>

      <nav className="glass-channel-controls" aria-label="Channel and playback controls" style={{ transform: "translateX(50%)" }}><button type="button" onClick={() => { stepChannel(-1); keepMenuOpen(); }} aria-label="Previous channel">‹<small>PREV</small></button><button type="button" className="glass-play-button" onClick={() => { const player = ytPlayerRef.current; if (player && (premiumId || foreverId)) { try { if (playing) { player.pauseVideo(); userPausedRef.current = true; } else { player.playVideo(); userPausedRef.current = false; } } catch {} return; } const video = videoRef.current; if (!video) return; if (video.paused) { userPausedRef.current = false; video.play()?.then(() => setPlaying(true)).catch(() => {}); } else { userPausedRef.current = true; video.pause(); setPlaying(false); } }} aria-label={playing ? "Pause" : "Play"}>{playing ? "Ⅱ" : "▶"}</button><button type="button" onClick={() => { stepChannel(1); keepMenuOpen(); }} aria-label="Next channel"><small>NEXT</small>›</button></nav>
      <div className="glass-footer-hint"><span>← / → <b>switch channel</b></span><span>Space <b>play / pause</b></span><span>{lang === "hin" ? "HINDI" : "ENGLISH"} · {channels.length} CHANNELS</span></div>
      {playerError && <div className="glass-player-error">{playerError}<button type="button" onClick={retryPlayback}>Retry</button>{(premiumCurrent || foreverId) && <a href={premiumCurrent ? `https://www.youtube.com/channel/${premiumCurrent.channelId}/live` : `https://www.youtube.com/watch?v=${foreverId}`} target="_blank" rel="noreferrer" style={{ marginLeft: 2, color: "#fff" }}>Open on YouTube</a>}</div>}
      {listLoading && <div className="glass-loading">Loading {lang === "hin" ? "Hindi" : "English"} channels…</div>}
      {resolvingKey && !listLoading && <div className="glass-loading">Finding the live stream…</div>}
      {listError && <div className="glass-player-error">{listError}</div>}
    </main>
  );
}
