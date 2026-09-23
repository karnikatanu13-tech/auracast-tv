// Stremio Cinemeta catalog (mirrors CloudStream's browse/discover):
// every movie + series with posters, ratings, cast and trailer IDs.
// Keyless, CORS-open. Streams are NOT included (provider-side); trailers
// play quota-free via direct YouTube IDs, free copies via Archive match.

export interface CineMeta {
  id: string;
  type: "movie" | "series";
  name: string;
  poster: string;
  background: string;
  year: string;
  rating?: string;
  runtime?: string;
  genres?: string[];
  description?: string;
  cast?: string[];
  director?: string;
  trailerId?: string;
}

const BASE = "https://v3-cinemeta.strem.io";

function toMeta(type: "movie" | "series", m: any): CineMeta {
  const trailers = (m.trailers || m.trailerStreams || []) as { source?: string }[];
  return {
    id: String(m.id || m.imdb_id || ""),
    type,
    name: String(m.name || "Untitled"),
    poster: String(m.poster || ""),
    background: String(m.background || ""),
    year: String(m.year || m.releaseInfo || "").slice(0, 4),
    rating: m.imdbRating ? String(m.imdbRating) : undefined,
    runtime: m.runtime ? String(m.runtime) : undefined,
    genres: Array.isArray(m.genres) ? m.genres.slice(0, 4) : Array.isArray(m.genre) ? m.genre.slice(0, 4) : undefined,
    description: String(m.description || ""),
    cast: Array.isArray(m.cast) ? m.cast.map((c: any) => (typeof c === "string" ? c : c?.name || "")).filter(Boolean).slice(0, 8) : undefined,
    director: Array.isArray(m.director) ? m.director.join(", ") : typeof m.director === "string" ? m.director : undefined,
    trailerId: trailers.map((t) => t.source).find((s) => typeof s === "string" && s.length === 11),
  };
}

export async function catalog(
  type: "movie" | "series",
  opts: { genre?: string; skip?: number; search?: string } = {}
): Promise<CineMeta[]> {
  const extras: string[] = [];
  if (opts.skip) extras.push(`skip=${opts.skip}`);
  if (opts.genre) extras.push(`genre=${encodeURIComponent(opts.genre)}`);
  if (opts.search) extras.push(`search=${encodeURIComponent(opts.search.slice(0, 60))}`);
  const url = `${BASE}/catalog/${type}/top${extras.length ? `/${extras.join("&")}` : ""}.json`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`cinemeta HTTP ${res.status}`);
  const metas = ((await res.json())?.metas || []) as any[];
  return metas.filter((m) => m && (m.id || m.imdb_id)).map((m) => toMeta(type, m));
}

export async function getCineMeta(type: "movie" | "series", id: string): Promise<CineMeta> {
  const res = await fetch(`${BASE}/meta/${type}/${encodeURIComponent(id)}.json`);
  if (!res.ok) throw new Error(`cinemeta HTTP ${res.status}`);
  const meta = (await res.json())?.meta;
  if (!meta) throw new Error("no meta");
  return toMeta(type, meta);
}

export const CINE_GENRES = ["Action", "Comedy", "Drama", "Horror", "Romance", "Sci-Fi"];
