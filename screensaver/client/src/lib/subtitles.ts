// Subtitle engine (mirrors CloudStream's PlayerSubtitleHelper /
// ui/subtitles): external .srt/.vtt upload or URL, SRT→VTT conversion
// (browsers only render VTT tracks), applied via <track> elements.

export interface SubTrack {
  label: string;
  url: string;
}

function srtToVtt(text: string): string {
  const body = text
    .replace(/^\uFEFF/, "")
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .replace(/(\d{2}:\d{2}:\d{2}),(\d{3})/g, "$1.$2");
  return body.startsWith("WEBVTT") ? body : `WEBVTT\n\n${body}`;
}

export async function subFileToTrack(file: File): Promise<SubTrack> {
  const text = await file.text();
  const lower = file.name.toLowerCase();
  const vtt = lower.endsWith(".srt") ? srtToVtt(text) : text;
  const blob = new Blob([vtt], { type: "text/vtt" });
  return { label: file.name.replace(/\.[^.]+$/, ""), url: URL.createObjectURL(blob) };
}

export async function subUrlToTrack(url: string): Promise<SubTrack> {
  const clean = url.trim();
  const label = decodeURIComponent(clean.split("/").pop()?.split("?")[0] || "Subtitles");
  // Remote .srt needs CORS to convert — try, else hand the URL to the
  // player as-is (works if already VTT or same-origin).
  if (/\.srt(\?|$)/i.test(clean)) {
    try {
      const res = await fetch(clean);
      if (!res.ok) throw new Error();
      const blob = new Blob([srtToVtt(await res.text())], { type: "text/vtt" });
      return { label: label.replace(/\.srt$/i, ""), url: URL.createObjectURL(blob) };
    } catch {
      return { label, url: clean };
    }
  }
  return { label, url: clean };
}

// Watched library (CloudStream ui/library parity for finished titles).
export interface WatchedEntry {
  id: string;
  title: string;
  poster: string;
  year: string;
  at: number;
}

const WATCHED_KEY = "auracast_cinema_watched";

export function loadWatched(): WatchedEntry[] {
  try {
    const raw = localStorage.getItem(WATCHED_KEY);
    const parsed = raw ? (JSON.parse(raw) as WatchedEntry[]) : [];
    return Array.isArray(parsed) ? parsed.filter((e) => e && e.id) : [];
  } catch {
    return [];
  }
}

export function saveWatched(entry: Omit<WatchedEntry, "at">) {
  try {
    const prev = loadWatched().filter((e) => e.id !== entry.id);
    localStorage.setItem(WATCHED_KEY, JSON.stringify([{ ...entry, at: Date.now() }, ...prev].slice(0, 40)));
  } catch {}
}

export function removeWatched(id: string) {
  try {
    localStorage.setItem(WATCHED_KEY, JSON.stringify(loadWatched().filter((e) => e.id !== id)));
  } catch {}
}

// Search history chips.
const HISTORY_KEY = "auracast_cinema_history";

export function loadSearchHistory(): string[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    const parsed = raw ? (JSON.parse(raw) as string[]) : [];
    return Array.isArray(parsed) ? parsed.filter((q) => typeof q === "string") : [];
  } catch {
    return [];
  }
}

export function saveSearchHistory(q: string) {
  const clean = q.trim().slice(0, 60);
  if (!clean) return;
  try {
    const prev = loadSearchHistory().filter((x) => x.toLowerCase() !== clean.toLowerCase());
    localStorage.setItem(HISTORY_KEY, JSON.stringify([clean, ...prev].slice(0, 8)));
  } catch {}
}
