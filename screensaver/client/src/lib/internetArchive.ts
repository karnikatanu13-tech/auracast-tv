// Internet Archive provider: keyless, CORS-open movie search + direct
// file playback. Only public, freely-streamable items are used
// (feature_films / movie collections).

export interface IaItem {
  id: string;
  title: string;
  year: string;
  description: string;
  poster: string;
  downloads?: number;
}

export interface IaFile {
  name: string;
  url: string;
  label: string;
  height: number;
  size: number;
}

export function iaPoster(id: string): string {
  return `https://archive.org/services/img/${encodeURIComponent(id)}`;
}

interface IaDoc {
  identifier: string;
  title?: string | string[];
  year?: string | string[];
  description?: string | string[];
  downloads?: string | string[];
}

function first(v: string | string[] | undefined): string {
  if (Array.isArray(v)) return v[0] || "";
  return v || "";
}

function toItem(d: IaDoc): IaItem {
  const desc = first(d.description).replace(/<[^>]*>/g, "").slice(0, 600);
  return {
    id: d.identifier,
    title: first(d.title) || d.identifier,
    year: first(d.year),
    description: desc,
    poster: iaPoster(d.identifier),
    downloads: Number(first(d.downloads) || 0) || undefined,
  };
}

async function advancedSearch(query: string, rows: number, sort?: string): Promise<{ items: IaItem[]; total: number }> {
  const params = new URLSearchParams({
    q: query,
    "fl[]": "identifier,title,year,description,downloads",
    rows: String(rows),
    output: "json",
  });
  if (sort) params.set("sort[]", sort);
  const res = await fetch(`https://archive.org/advancedsearch.php?${params.toString()}`);
  if (!res.ok) throw new Error(`archive search HTTP ${res.status}`);
  const data = await res.json();
  const docs = (data?.response?.docs || []) as IaDoc[];
  return { items: docs.map(toItem), total: Number(data?.response?.numFound || 0) };
}

// Default shelves. Movies: most-downloaded feature films (classics,
// Chaplin, Hitchcock, noir). Series: classic TV (Get Smart, Green Acres…).
export function listPopularIa(rows = 36): Promise<{ items: IaItem[]; total: number }> {
  return advancedSearch("mediatype:movies AND collection:feature_films AND downloads:[200 TO *]", rows, "downloads desc");
}

export function listRecentIa(rows = 12): Promise<{ items: IaItem[]; total: number }> {
  return advancedSearch("mediatype:movies AND collection:feature_films AND downloads:[50 TO *]", rows, "addeddate desc");
}

export function searchIa(q: string, rows = 36): Promise<{ items: IaItem[]; total: number }> {
  const clean = q.trim().slice(0, 80);
  return advancedSearch(`mediatype:movies AND collection:feature_films AND (${clean})`, rows, "downloads desc");
}

export function listPopularSeries(rows = 36): Promise<{ items: IaItem[]; total: number }> {
  return advancedSearch("mediatype:movies AND collection:television AND downloads:[200 TO *]", rows, "downloads desc");
}

export function searchSeries(q: string, rows = 36): Promise<{ items: IaItem[]; total: number }> {
  const clean = q.trim().slice(0, 80);
  return advancedSearch(`mediatype:movies AND collection:television AND (${clean})`, rows, "downloads desc");
}

interface IaMetaFile {
  name: string;
  format?: string;
  size?: string;
  height?: string;
  length?: string;
}

const PLAYABLE = new Set(["h.264", "MPEG4", "Ogg Video", "WebM"]);

export async function getIaFiles(id: string): Promise<IaFile[]> {
  const res = await fetch(`https://archive.org/metadata/${encodeURIComponent(id)}`);
  if (!res.ok) throw new Error(`archive metadata HTTP ${res.status}`);
  const data = await res.json();
  const files = ((data?.files || []) as IaMetaFile[]).filter(
    (f) => f.name && PLAYABLE.has(f.format || "") && !/_meta\.sqlite$/.test(f.name)
  );
  const out: IaFile[] = files.map((f) => {
    const height = Number(f.height || 0) || 0;
    const short = f.name.split("/").pop() || f.name;
    return {
      name: f.name,
      url: `https://archive.org/download/${encodeURIComponent(id)}/${f.name.split("/").map(encodeURIComponent).join("/")}`,
      label: height > 0 ? `${height}p · ${short.slice(0, 28)}` : short.slice(0, 32),
      height,
      size: Number(f.size || 0) || 0,
    };
  });
  // Best first (CloudStream lists best first too). No de-dupe: series
  // items hold episodes/parts, every file must stay selectable.
  out.sort((a, b) => b.height - a.height || b.size - a.size);
  return out.slice(0, 12);
}

// Free-copy match across the WHOLE archive (not just feature_films):
// title similarity scoring, then metadata-verified playable files.
// Only items that can actually stream are returned.
export async function findFreeCopy(title: string, year: string): Promise<IaItem | null> {
  const q = `${title} ${year || ""}`.trim();
  const r = await advancedSearch(`mediatype:movies AND (${q})`, 10, "downloads desc");
  const words = title.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 3);
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const nq = norm(title);
  const scored = r.items
    .map((it) => {
      const t = norm(it.title);
      let score = 0;
      if (t === nq) score += 10;
      score += words.filter((w) => t.includes(w)).length * 2;
      if (year && it.year === year) score += 3;
      return { it, score };
    })
    .filter((s) => s.score >= 3)
    .sort((a, b) => b.score - a.score)
    .slice(0, 4);
  for (const { it } of scored) {
    try {
      if ((await getIaFiles(it.id)).length > 0) return it;
    } catch {}
  }
  return null;
}

export async function getIaDetails(id: string): Promise<IaItem> {
  const res = await fetch(`https://archive.org/metadata/${encodeURIComponent(id)}`);
  if (!res.ok) throw new Error(`archive metadata HTTP ${res.status}`);
  const data = await res.json();
  const meta = data?.metadata || {};
  const desc = String(meta.description || "").replace(/<[^>]*>/g, "").slice(0, 900);
  return {
    id,
    title: String(meta.title || id),
    year: String(meta.year || meta.date || "").slice(0, 4),
    description: desc,
    poster: iaPoster(id),
  };
}

// ---- Continue-watching store (CloudStream parity) ----
export interface ContinueEntry {
  id: string;
  title: string;
  poster: string;
  year: string;
  url: string;
  time: number;
  duration: number;
  at: number;
}

const CONTINUE_KEY = "auracast_cinema_continue";

export function loadContinueWatching(): ContinueEntry[] {
  try {
    const raw = localStorage.getItem(CONTINUE_KEY);
    const parsed = raw ? (JSON.parse(raw) as ContinueEntry[]) : [];
    return Array.isArray(parsed) ? parsed.filter((e) => e && e.url && e.duration > 60 && e.time > 10 && e.time < e.duration - 15) : [];
  } catch {
    return [];
  }
}

export function saveContinueEntry(entry: ContinueEntry) {
  try {
    const prev = loadContinueWatching().filter((e) => e.id !== entry.id);
    localStorage.setItem(CONTINUE_KEY, JSON.stringify([{ ...entry, at: Date.now() }, ...prev].slice(0, 20)));
  } catch {}
}

export function removeContinueEntry(id: string) {
  try {
    localStorage.setItem(
      CONTINUE_KEY,
      JSON.stringify(loadContinueWatching().filter((e) => e.id !== id))
    );
  } catch {}
}
