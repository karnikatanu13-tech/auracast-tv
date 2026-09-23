// IPTV playlist engine: parse iptv-org m3u, normalize categories,
// probe stream health. Hindi is primary, English secondary.
// Free sources, no keys, no quota — probes are plain HTTP fetches.

export const HIN_PLAYLIST_URL = "https://iptv-org.github.io/iptv/languages/hin.m3u";
export const ENG_PLAYLIST_URL = "https://iptv-org.github.io/iptv/languages/eng.m3u";
export const IND_PLAYLIST_URL = "https://iptv-org.github.io/iptv/countries/in.m3u";

export type TvLang = "hin" | "eng" | "ind";

export interface TvChannel {
  id: string;
  name: string;
  logo: string;
  url: string;
  group: string;
  category: string;
  lang: TvLang;
  geoMarked: boolean;
}

export type ProbeStatus = "untested" | "checking" | "playable" | "blocked" | "dead";

export interface ProbeResult {
  status: Exclude<ProbeStatus, "checking">;
  reason: string;
}

const CATEGORY_ORDER = [
  "News",
  "Sports",
  "Entertainment",
  "Movies",
  "Kids",
  "Music",
  "Documentary",
  "Religious",
  "General"
];

const GROUP_MAP: Record<string, string> = {
  news: "News",
  business: "News",
  legislative: "News",
  sports: "Sports",
  entertainment: "Entertainment",
  series: "Entertainment",
  comedy: "Entertainment",
  lifestyle: "Entertainment",
  shop: "Entertainment",
  movies: "Movies",
  classic: "Movies",
  kids: "Kids",
  animation: "Kids",
  music: "Music",
  documentary: "Documentary",
  culture: "Documentary",
  travel: "Documentary",
  religious: "Religious",
  education: "General",
  general: "General"
};

export function normalizeCategory(group: string): string {
  const parts = (group || "").split(";").map((p) => p.trim().toLowerCase());
  for (const p of parts) {
    if (GROUP_MAP[p]) return GROUP_MAP[p];
  }
  for (const p of parts) {
    for (const key of Object.keys(GROUP_MAP)) {
      if (p.includes(key) || key.includes(p)) return GROUP_MAP[key];
    }
  }
  return "General";
}

export function categoryOrder(): string[] {
  return [...CATEGORY_ORDER];
}

function cleanName(raw: string): string {
  return (raw || "")
    .replace(/\s*\[Geo-blocked\]\s*/gi, "")
    .replace(/\s*\((1080p|720p|576p|480p|360p|1080i|4K|UHD|SD|HD|FHD)\)\s*/gi, "")
    .replace(/\s*\[Not 24\/7\]\s*/gi, "")
    .trim();
}

export function parseM3U(text: string, lang: TvLang): TvChannel[] {
  const channels: TvChannel[] = [];
  const seen = new Set<string>();
  const re = /#EXTINF:-1([^\n]*),([^\n]*)\n(http[^\n\r]*)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    const attrs = m[1] || "";
    const name = cleanName(m[2] || "");
    const url = (m[3] || "").trim();
    if (!name || !url || seen.has(url)) continue;
    seen.add(url);
    const logoMatch = attrs.match(/tvg-logo="([^"]*)"/);
    const groupMatch = attrs.match(/group-title="([^"]*)"/);
    const idMatch = attrs.match(/tvg-id="([^"]*)"/);
    const group = groupMatch ? groupMatch[1] : "";
    channels.push({
      id: `${lang}:${idMatch ? idMatch[1] : name}`,
      name,
      logo: logoMatch ? logoMatch[1] : "",
      url,
      group,
      category: normalizeCategory(group),
      lang,
      geoMarked: /geo-block/i.test(attrs) || /geo-block/i.test(m[2] || "")
    });
  }
  return channels;
}

const GEO_HINTS = [
  "geo-block",
  "not available in your country",
  "blocked in your region",
  "geoblocked",
  "not available in your region",
  "outside",
  "proxy",
  "vpn"
];

export async function probeChannel(ch: TvChannel, timeoutMs = 9000): Promise<ProbeResult> {
  const ctrl = new AbortController();
  const timer = window.setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(ch.url, { signal: ctrl.signal, redirect: "follow" });
    if (!res.ok) {
      return { status: "dead", reason: `HTTP ${res.status}` };
    }
    const text = (await res.text()).slice(0, 8000).toLowerCase();
    if (!text.includes("#extm3u") && !text.includes("#ext-x-stream-inf")) {
      return { status: "dead", reason: "not a stream" };
    }
    if (ch.geoMarked || GEO_HINTS.some((k) => text.includes(k))) {
      return { status: "blocked", reason: "geo/region locked" };
    }
    return { status: "playable", reason: "playlist OK" };
  } catch (err: any) {
    // A failed fetch proves nothing: CORS-blocked or flaky networks throw
    // even for streams that play fine. Stay "untested" so working channels
    // are never auto-removed — real playback failure is the ground truth
    // (it marks dead + auto-advances). Only HTTP errors and bad bodies
    // above count as definitive.
    if (err?.name === "AbortError") return { status: "untested", reason: "timeout" };
    return { status: "untested", reason: "probe blocked" };
  } finally {
    window.clearTimeout(timer);
  }
}

// v2: v1 accumulated false "dead" marks from the old probe (any fetch
// throw counted as dead, hiding working channels). Fresh slate.
const STATUS_KEY = "aura_iptv_status_v2";
const STATUS_TTL = 7 * 24 * 60 * 60 * 1000;

export function loadStatuses(): Record<string, { s: ProbeStatus; at: number }> {
  try {
    const raw = localStorage.getItem(STATUS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, { s: ProbeStatus; at: number }>;
    const now = Date.now();
    for (const k of Object.keys(parsed)) {
      if (!parsed[k] || now - parsed[k].at > STATUS_TTL) delete parsed[k];
    }
    return parsed;
  } catch {
    return {};
  }
}

export function saveStatuses(map: Record<string, { s: ProbeStatus; at: number }>) {
  try {
    const keys = Object.keys(map);
    const trimmed: Record<string, { s: ProbeStatus; at: number }> =
      keys.length > 4000
        ? Object.fromEntries(keys.slice(-4000).map((k) => [k, map[k]]))
        : map;
    localStorage.setItem(STATUS_KEY, JSON.stringify(trimmed));
  } catch {}
}
