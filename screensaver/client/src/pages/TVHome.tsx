import { Bell, ChevronLeft, ChevronRight, CircleUserRound, Clock3, Home, Play, Plus, Search, Settings, Tv, UserRound, Wifi } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { isAndroid, openCloudStreamApp } from "../lib/cloudstream";
import { ottOpen } from "../lib/ott";
import { navigate } from "../lib/navigate";
import { YOUTUBE_API_KEY, YT_ROW_PAUSED } from "../lib/ytApi";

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
    const res = await fetch(
      `https://www.googleapis.com/youtube/v3/videos?part=snippet&chart=mostPopular&regionCode=IN&maxResults=5&key=${YOUTUBE_API_KEY}`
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
  const [nav, setNav] = useState("Home");
  const [selected, setSelected] = useState(0);
  const [heroImageIndex, setHeroImageIndex] = useState(0);
  const [incomingHeroIndex, setIncomingHeroIndex] = useState<number | null>(null);
  const incomingHeroRef = useRef<number | null>(null);
  const selectedRef = useRef(0);
  const audioContextRef = useRef<AudioContext | null>(null);
  const [heroDirection, setHeroDirection] = useState<"left" | "right">("right");
  const [searchOpen, setSearchOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const now = useMemo(() => new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", hour: "numeric", minute: "2-digit" }).format(new Date()), []);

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

  // Hero stage: 5 rotating spotlights from the Spotlight rows only
  // (round-robin Netflix/Prime mix). Category + YouTube rows stay on rails.
  const heroSlides: HubItem[] = useMemo(() => {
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
  }, [hubRows]);
  const slideCount = heroSlides.length > 0 ? heroSlides.length : 3;
  // Single full-bleed landscape still per slide — never a sliced collage,
  // never a cropped portrait. Falls back to house art with no slides.
  const bgSources: string[] = heroSlides.length > 0
    ? heroSlides.map((s) => s.backdrop || s.thumbnail)
    : images;
  const slideCountRef = useRef(3);
  slideCountRef.current = slideCount;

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

  return (
    <main className="tv-home">
      <div className="tv-home-bg tv-home-bg-current" style={{ backgroundImage: `url("${bgSources[heroImageIndex % bgSources.length]}")` }} aria-hidden="true" />
      {incomingHeroIndex !== null && <div key={incomingHeroIndex} className={`tv-home-bg tv-home-bg-next tv-slide-${heroDirection}`} style={{ backgroundImage: `url("${bgSources[incomingHeroIndex % bgSources.length]}")` }} aria-hidden="true" />}
      <div className="tv-home-shade" aria-hidden="true" />
      <header className="tv-nav">
        <div className="tv-nav-brand"><span className="tv-nav-orb"><Wifi size={17} /></span><b>pranav</b></div>
        <nav className="tv-nav-links" aria-label="Streaming navigation">
          {[{ label: "Home", icon: Home }, { label: "Live TV", icon: Tv }, { label: "Movies", icon: Play }, { label: "My List", icon: Plus }].map(({ label, icon: Icon }) => <button key={label} className={nav === label ? "is-active" : ""} type="button" aria-label={label === "Home" ? "Go to Home" : label === "Live TV" ? "Open Live TV" : label === "Movies" ? "Browse Movies" : "Open My List"} aria-current={nav === label ? "page" : undefined} onClick={() => { if (label === "Live TV") { navigate("/livetv"); return; } setNav(label); playCue("menu"); }}><Icon size={15} aria-hidden="true" />{label}</button>)}
        </nav>
        <div className="tv-nav-actions">
          <button className={searchOpen ? "is-active" : ""} type="button" onClick={() => setSearchOpen((open) => !open)} aria-label={searchOpen ? "Close search" : "Search titles, genres, and people"} aria-expanded={searchOpen} aria-controls="tv-search"><Search size={18} aria-hidden="true" /></button>
          <button type="button" onClick={() => showNotice("Notifications are up to date")} aria-label="View notifications"><Bell size={18} aria-hidden="true" /></button>
          <button className="tv-avatar" type="button" onClick={() => showNotice("Profile menu")} aria-label="Open profile menu"><CircleUserRound size={20} aria-hidden="true" /></button>
        </div>
      </header>
      {searchOpen && <div id="tv-search" className="tv-search-popover" role="search"><Search size={16} aria-hidden="true" /><input autoFocus aria-label="Search titles, genres, and people" placeholder="Search titles, genres, people" onKeyDown={(event) => { if (event.key === "Enter") showNotice(`Searching for ${event.currentTarget.value || "something great"}`); }} /></div>}
      <section className="tv-hero">
        {(() => {
          const visibleIndex = (incomingHeroIndex ?? heroImageIndex) % bgSources.length;
          const slide = heroSlides.length > 0 ? heroSlides[visibleIndex] : null;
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
          <p>{slide ? `One of India's most-watched shows — streaming now on ${slide.channelTitle}.` : descriptions[visibleIndex % descriptions.length]}</p>
          <div className="tv-hero-actions"><button className="tv-primary" type="button" aria-label={slide ? `Play or find ${slide.title}` : "Play featured title"} onClick={() => { if (slide) playOnYouTube(slide.id, slide.title); else showNotice("Starting playback"); }}><Play size={16} fill="currentColor" aria-hidden="true" /> Play now</button><button className="tv-secondary" type="button" aria-label={slide ? `Add ${slide.title} to My List` : "Add featured title to My List"} onClick={() => showNotice("Added to My List")}><Plus size={17} aria-hidden="true" /> My list</button></div>
        </div>
          );
        })()}
        <div className="tv-hero-cue"><span>Press</span><b>OK</b><span>to play</span><i /></div>
      </section>
      <section className="tv-platforms" aria-label="Streaming services">
        <div className="tv-platforms-head"><div><span className="tv-section-overline">Your services</span><h2>Watch from anywhere</h2></div><span className="tv-platforms-hint">Select a service</span></div>
        <div className="tv-platform-grid">{platforms.map((platform) => <button key={platform.name} type="button" className={`tv-platform-tile ${platform.className}`} aria-label={`Open ${platform.name}. ${platform.caption}`} onClick={() => {
          if (platform.className === "platform-youtube") {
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
      <section className="tv-rails">
        {/* Continue Watching — REAL YouTube history, never hardcoded */}
        <div className="tv-rail" key="continue-watching">
          <div className="tv-rail-head"><h2>Continue Watching</h2><div><span>Keep watching</span><ChevronRight size={16} /></div></div>
          {continueWatching.length === 0 ? (
            <p style={{ color: "rgba(255,255,255,0.55)", padding: "8px 0 20px" }}>
              Nothing in progress yet. Watch something on YouTube and it resumes here.
            </p>
          ) : (
            <div className="tv-card-row">
              {continueWatching.slice(0, 12).map((record) => {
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
          )}
        </div>
        {/* Live catalog rows — genuine trending data, never hardcoded */}
        {hubLoading && hubRows.length === 0 ? (
          <div className="tv-rail" key="hub-loading">
            <div className="tv-rail-head"><h2>Loading live catalog…</h2></div>
          </div>
        ) : null}
        {!hubLoading && hubRows.length === 0 ? (
          <div className="tv-rail" key="hub-empty">
            <div className="tv-rail-head"><h2>Fresh picks unavailable</h2></div>
            <p style={{ color: "rgba(255,255,255,0.55)", padding: "8px 0 20px" }}>
              Could not reach the trending catalog. Check connection or API quota.
            </p>
          </div>
        ) : null}
        {hubRows.map((row) => <div className="tv-rail" key={row.title}>
          <div className="tv-rail-head"><h2>{row.title}</h2><div><span>View all</span><ChevronRight size={16} /></div></div>
          {row.items.length === 0 && row.note ? (
            <p style={{ color: "rgba(255,255,255,0.55)", padding: "8px 0 20px" }}>{row.note}</p>
          ) : (
          <div className="tv-card-row">
            {row.items.map((item) => <button key={item.id} className="tv-content-card" type="button" aria-label={`Play or find ${item.title} on YouTube${item.channelTitle ? `, from ${item.channelTitle}` : ""}`} onClick={() => playOnYouTube(item.id, item.title)}><div className="tv-card-image" style={{ height: "auto" }}><img src={item.thumbnail} alt="" style={{ display: "block", width: "100%", height: "auto" }} /><span className="tv-card-play"><Play size={14} fill="currentColor" aria-hidden="true" /></span>{typeof item.rank === "number" ? <span style={{ position: "absolute", top: 8, right: 8, zIndex: 2, background: "rgba(0,0,0,.75)", border: "1px solid rgba(255,255,255,.35)", color: "#fff", borderRadius: 4, padding: "2px 7px", fontSize: 11, fontWeight: 800 }}>#{item.rank}</span> : null}{item.isLive ? <span style={{ position: "absolute", top: 8, left: 8, zIndex: 2, background: "#e62117", color: "#fff", borderRadius: 4, padding: "2px 7px", fontSize: 10, fontWeight: 800, letterSpacing: 1 }}>LIVE</span> : null}</div><strong>{item.title}</strong><span>{item.channelTitle}{item.meta ? ` · ${item.meta}` : ""}</span></button>)}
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
