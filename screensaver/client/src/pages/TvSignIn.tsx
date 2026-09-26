import { CloudSun, Wifi } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

const localWallpapers: string[] = [
  "/downloads/wlpr/140806234934333.jpeg",
  "/downloads/wlpr/4644405861704843.jpeg",
  "/downloads/wlpr/49258189670221828.jpeg",
  "/downloads/wlpr/Blessings%20of%20Shree%20Krishna_.jpeg",
  "/downloads/wlpr/ChatGPT%20Image%20May%2031%2C%202026%20at%2002_00_54%20PM.png",
  "/downloads/wlpr/In%20a%20league%20of%20his%20own%E2%80%A6_he%20just%20walked%20away.jpeg",
  "/downloads/wlpr/This%20is%20my%20pupperoni_.jpeg",
  "/downloads/wlpr/aravind-sreekumar-nair-PrDG8d9_C_c-unsplash.jpg",
  "/downloads/wlpr/doug-walters-QQ9MzSs-o1I-unsplash.jpg",
  "/downloads/wlpr/javier-miranda-NOBHX-kLLvc-unsplash.jpg",
  "/downloads/wlpr/pexels-anna-lashchenko-2164006561-39371354.jpg",
  "/downloads/wlpr/pexels-danieljschwarz-34335198.jpg",
  "/downloads/wlpr/pexels-dibakar-roy-2432543-5673975.jpg",
  "/downloads/wlpr/pexels-donaldtong94-55787.jpg",
  "/downloads/wlpr/pexels-duy-h-ng-2163760546-39180684.jpg",
  "/downloads/wlpr/pexels-eclipse-chasers-716719984-36620445.jpg",
  "/downloads/wlpr/pexels-filipp-romanovski-297235844-39061302.jpg",
  "/downloads/wlpr/pexels-friededia-30649280.jpg",
  "/downloads/wlpr/pexels-givegita-15456701.jpg",
  "/downloads/wlpr/pexels-hakantahmaz-6015200.jpg",
  "/downloads/wlpr/pexels-herbert-reinecke-2163996347-39364123.jpg",
  "/downloads/wlpr/pexels-himeshmehtaa25-3519190.jpg",
  "/downloads/wlpr/pexels-imagenesclau-39420127.jpg",
  "/downloads/wlpr/pexels-iriser-1485015.jpg",
  "/downloads/wlpr/pexels-itsjatindubey-30816806.jpg",
  "/downloads/wlpr/pexels-javier-del-casar-154790595-38753315.jpg",
  "/downloads/wlpr/pexels-joshuaworoniecki-9713110.jpg",
  "/downloads/wlpr/pexels-jplenio-10781049.jpg",
  "/downloads/wlpr/pexels-jurgen-32247829-7016412.jpg",
  "/downloads/wlpr/pexels-kienvirak-4826377.jpg",
  "/downloads/wlpr/pexels-kienvirak-4932836.jpg",
  "/downloads/wlpr/pexels-kolkatarchobiwala-14097679.jpg",
  "/downloads/wlpr/pexels-kolkatarchobiwala-27364815.jpg",
  "/downloads/wlpr/pexels-lauripoldre-39583238.jpg",
  "/downloads/wlpr/pexels-lorenzo-castellino-61076802-39103165.jpg",
  "/downloads/wlpr/pexels-mahmutyilmaz-39015378.jpg",
  "/downloads/wlpr/pexels-martin-magnemyr-2914907-5234041.jpg",
  "/downloads/wlpr/pexels-muhammad-amdad-hossain-2163573768-39171173.jpg",
  "/downloads/wlpr/pexels-naitonotu-32581089.jpg",
  "/downloads/wlpr/pexels-nextvoyage-4061007.jpg",
  "/downloads/wlpr/pexels-niamul-hossain-2163733621-39180797.jpg",
  "/downloads/wlpr/pexels-njeromin-38166176.jpg",
  "/downloads/wlpr/pexels-phinley-sperrer-2163513679-38986913.jpg",
  "/downloads/wlpr/pexels-ravijha95-12112985.jpg",
  "/downloads/wlpr/pexels-sonika-agarwal-1264788-29761475.jpg",
  "/downloads/wlpr/pexels-thomas-k-268383750-15347539.jpg",
  "/downloads/wlpr/pexels-vincent-riverson-2163806384-39207267.jpg",
  "/downloads/wlpr/pexels-yizi-zeng-2163769773-39181034.jpg",
  "/downloads/wlpr/ryan-hutton-Jztmx9yqjBw-unsplash.jpg",
  "/downloads/wlpr/samuel-scrimshaw-KeUKM5N-e_g-unsplash.jpg",
  "/downloads/wlpr/shot-by-cerqueira-0o_GEzyargo-unsplash.jpg",
  "/downloads/wlpr/wolfgang-hasselmann-KhsmX_xEhss-unsplash.jpg"
];

const famousTitleIds: string[] = [
  "tt0944947", "tt0903747", "tt0306414", "tt4574334", "tt0141842",
  "tt7366338", "tt3032476", "tt8111088", "tt14452776", "tt11280740",
  "tt0098936", "tt2699128", "tt5753856", "tt2442560", "tt7660850",
  "tt11198330", "tt3581920", "tt11126994", "tt2356777", "tt1190634",
  "tt2802850", "tt4158110", "tt5290382", "tt0979432", "tt0106179",
  "tt0098904", "tt5687612", "tt3230854", "tt2575988", "tt5348176",
  "tt10919420", "tt13406094", "tt2788316", "tt11016042", "tt13649112",
  "tt0904208", "tt7016936", "tt5574490", "tt2431438", "tt5580146"
];

const famousBanners: string[] = famousTitleIds.map(
  (id) => `https://images.metahub.space/background/medium/${id}/img`
);

const FAMOUS_BANNER_BATCH = 5;

/**
 * Membership test for the banner tier. The stage pool is tiered rather than a flat
 * list, so the source of a URL is decided by shape instead of by which array it
 * happened to be concatenated from: the 40 verified metahub banners are the stage,
 * and the local photos under /downloads are the fallback that only comes up when
 * no banner in the pool is usable.
 */
const BANNER_URL = /^https:\/\/images\.metahub\.space\/background\/medium\/tt\d+\/img$/;

function isBanner(src: string): boolean {
  return BANNER_URL.test(src);
}

function pickDistinctBanners(count: number, exclude: string[] = []): string[] {
  const excluded = new Set(exclude);
  const pool = famousBanners.filter((url) => !excluded.has(url));
  const candidates = (pool.length >= count ? pool : famousBanners.slice()).slice();
  const picks: string[] = [];
  while (picks.length < count && candidates.length > 0) {
    const index = Math.floor(Math.random() * candidates.length);
    picks.push(candidates.splice(index, 1)[0]);
  }
  return picks;
}

const STORAGE_KEY = "auracast_wlpr_stats_v2";

function getStoredStats(): Record<string, number> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveStoredStats(stats: Record<string, number>) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(stats));
  } catch {}
}

/**
 * Frequency-weighted fair randomizer:
 * Strictly prioritizes photos with the lowest appearance count,
 * picking randomly within the lowest tier and preventing back-to-back repeats.
 */
function pickFairRandomPhoto(
  available: string[],
  currentSrc?: string,
  statsRef?: React.MutableRefObject<Record<string, number>>
): string {
  if (!available || available.length === 0) return "";
  if (available.length === 1) return available[0];

  const stats = statsRef ? statsRef.current : getStoredStats();

  // Find minimum appearance count among available photos
  let minCount = Infinity;
  for (const p of available) {
    const count = stats[p] || 0;
    if (count < minCount) minCount = count;
  }

  // Filter candidates in minimum count tier, excluding currently displayed photo
  let candidates = available.filter(
    (p) => (stats[p] || 0) === minCount && p !== currentSrc
  );

  // If candidate is empty (e.g. only currentSrc has minCount), check next tier
  if (candidates.length === 0) {
    let nextMin = Infinity;
    for (const p of available) {
      if (p === currentSrc) continue;
      const count = stats[p] || 0;
      if (count < nextMin) nextMin = count;
    }
    candidates = available.filter(
      (p) => (stats[p] || 0) === nextMin && p !== currentSrc
    );
  }

  if (candidates.length === 0) {
    candidates = available.filter((p) => p !== currentSrc);
  }
  if (candidates.length === 0) candidates = available;

  // Pick completely random image from least-seen tier
  const picked = candidates[Math.floor(Math.random() * candidates.length)];

  // Increment appearance count and persist
  stats[picked] = (stats[picked] || 0) + 1;
  if (statsRef) statsRef.current = stats;
  saveStoredStats(stats);

  return picked;
}

/**
 * Picks the next stage image from the tiered pool.
 *
 * The banner tier is tried first and on its own, so the fair randomizer never sees
 * the local photos while any banner is available. That is what makes the local
 * images a fallback rather than the default: previously the merged pool was passed
 * straight through, and with 52 local photos against a 5-banner batch roughly nine
 * frames in ten were local. The whole pool is only used once the banner tier is
 * empty or every banner in it is the one already on screen.
 */
function pickStagePhoto(
  pool: string[],
  currentSrc?: string,
  statsRef?: React.MutableRefObject<Record<string, number>>
): string {
  const banner = pickFairRandomPhoto(
    pool.filter(isBanner),
    currentSrc,
    statsRef
  );
  return banner || pickFairRandomPhoto(pool, currentSrc, statsRef);
}

const weatherDescriptions: Record<number, string> = {
  0: "Clear sky", 1: "Mainly clear", 2: "Partly cloudy", 3: "Overcast", 45: "Misty", 48: "Misty",
  51: "Light drizzle", 53: "Drizzle", 55: "Heavy drizzle", 61: "Light rain", 63: "Rain", 65: "Heavy rain",
  80: "Rain showers", 81: "Rain showers", 82: "Heavy showers", 95: "Thunderstorm", 96: "Stormy", 99: "Stormy",
};

function formatTime(date: Date) {
  return new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", hour: "numeric", minute: "2-digit" }).format(date);
}

function formatDate(date: Date) {
  return new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", weekday: "long", day: "numeric", month: "long" }).format(date);
}

export default function TvSignIn() {
  const statsRef = useRef<Record<string, number>>(getStoredStats());

  // The startup batch is drawn synchronously, before the first paint, so the very
  // first frames the stage shows are already banners. The previous code seeded both
  // layers from the local photos and only appended a banner batch after its preload
  // resolved, which meant the metahub banners were never part of the initial stage
  // pool at all — every visit opened on a local wallpaper.
  const [startupBanners] = useState<string[]>(() =>
    pickDistinctBanners(FAMOUS_BANNER_BATCH)
  );

  // Banner tier first, local photos behind it as the fallback tier.
  const [wallpapers, setWallpapers] = useState<string[]>(() => [
    ...startupBanners,
    ...localWallpapers
  ]);

  // Both layers come off the banner tier, so the crossfade never has to cover a
  // local-to-banner swap on the opening frame. They stay distinct so the fade is a
  // real transition rather than a hold on one image.
  const [layerA, setLayerA] = useState<string>(
    () => startupBanners[0] ?? pickStagePhoto(localWallpapers, undefined, statsRef)
  );
  const [layerB, setLayerB] = useState<string>(
    () => startupBanners[1] ?? pickStagePhoto(localWallpapers, layerA, statsRef)
  );
  const [activeLayer, setActiveLayer] = useState<"A" | "B">("A");

  const activeLayerRef = useRef<"A" | "B">(activeLayer);
  activeLayerRef.current = activeLayer;

  const currentPhotoRef = useRef<string>(layerA);
  currentPhotoRef.current = activeLayer === "A" ? layerA : layerB;

  const wallpapersRef = useRef<string[]>(wallpapers);
  wallpapersRef.current = wallpapers;

  const startupBannersRef = useRef<string[]>(startupBanners);

  // Seeded with the startup batch so the /api/wallpapers merge below cannot evict
  // the banners the opening frames are already showing.
  const famousActiveRef = useRef<Set<string>>(new Set(startupBanners));

  const isTransitioningRef = useRef<boolean>(false);
  const slideshowTimerRef = useRef<number | null>(null);
  const transitionTimerRef = useRef<number | null>(null);
  const transitionFrameRef = useRef<number | null>(null);
  const exitTimerRef = useRef<number | null>(null);
  const isExitingRef = useRef(false);
  const [isSwipingUpExit, setIsSwipingUpExit] = useState(false);

  const [clock, setClock] = useState(() => new Date());
  const [weather, setWeather] = useState<{ temperature: number; code: number } | null>(null);

  // 1. Fetch dynamic wallpapers list from server
  useEffect(() => {
    fetch("/api/wallpapers")
      .then((r) => r.json())
      .then((data) => {
        if (data && Array.isArray(data.wallpapers) && data.wallpapers.length > 0) {
          const active = Array.from(famousActiveRef.current);
          setWallpapers([...data.wallpapers.filter((w: string) => !famousActiveRef.current.has(w)), ...active]);
        }
      })
      .catch(() => {});
  }, []);

  // 2. Preload images in background
  useEffect(() => {
    wallpapers.forEach((src) => {
      const img = new Image();
      img.src = src;
    });
  }, [wallpapers]);

  // 2b. Famous-title banner pool: preload a distinct batch invisibly, then rotate
  useEffect(() => {
    let cancelled = false;
    let rotationTimer: number | null = null;

    const applyBatch = (batches: string[][]) => {
      const loaded = Array.from(new Set(batches.flat()));
      if (loaded.length === 0) return;
      famousActiveRef.current = new Set(loaded);
      setWallpapers((prev) => [
        ...prev.filter((w) => !famousBanners.includes(w)),
        ...loaded
      ]);
    };

    const preloadBatch = (urls: string[]) =>
      new Promise<string[]>((resolve) => {
        const results: string[] = [];
        let remaining = urls.length;
        if (remaining === 0) {
          resolve(results);
          return;
        }
        const done = (ok: boolean, url: string) => {
          if (ok) results.push(url);
          remaining -= 1;
          if (remaining === 0) resolve(results);
        };
        urls.forEach((url) => {
          const img = new Image();
          const finish = (ok: boolean) => {
            img.onload = null;
            img.onerror = null;
            done(ok, url);
          };
          img.onload = () => finish(true);
          img.onerror = () => finish(false);
          img.src = url;
        });
      });

    const cycle = async (previous: string[]) => {
      const picks = pickDistinctBanners(FAMOUS_BANNER_BATCH, previous);
      const loaded = await preloadBatch(picks);
      if (cancelled) return previous;
      if (loaded.length === 0) return previous;
      applyBatch([loaded]);
      return loaded;
    };

    // The opening batch is already on screen, so this first pass verifies those
    // same five rather than swapping in a fresh, unverified set: rotation only
    // starts once the frames the stage opened with are known to decode. Each later
    // pass draws a distinct five that excludes the live batch, so consecutive
    // batches never repeat a banner.
    preloadBatch(startupBannersRef.current).then((loaded) => {
      if (cancelled) return;

      // Every banner in the startup batch failed. Drop the banner tier so the
      // local photos become the stage rather than leaving the stage on dead URLs,
      // and repaint both buffers now: waiting for the next rotation would hold a
      // blank ambient screen for a full slideshow interval.
      if (loaded.length === 0) {
        famousActiveRef.current = new Set();
        const locals = wallpapersRef.current.filter((w) => !isBanner(w));
        setWallpapers(locals);
        if (locals.length === 0) return;
        const fallbackA = pickStagePhoto(locals, undefined, statsRef);
        setLayerA(fallbackA);
        setLayerB(pickStagePhoto(locals, fallbackA, statsRef));
        return;
      }

      applyBatch([loaded]);
      let active: string[] = loaded;
      rotationTimer = window.setInterval(() => {
        cycle(active).then((next) => {
          if (!cancelled) active = next;
        });
      }, 45000);
    });

    return () => {
      cancelled = true;
      if (rotationTimer !== null) window.clearInterval(rotationTimer);
    };
  }, []);

  // 3. Glitch-Free Dual-Buffer Fade Crossfade Engine
  const transitionToNext = async () => {
    if (isTransitioningRef.current) return;
    isTransitioningRef.current = true;

    const currentSrc = currentPhotoRef.current;
    const nextSrc = pickStagePhoto(wallpapersRef.current, currentSrc, statsRef);
    if (!nextSrc) {
      isTransitioningRef.current = false;
      return;
    }

    // Preload & decode in memory BEFORE swapping layer
    const preloadImg = new Image();
    preloadImg.src = nextSrc;
    try {
      if (preloadImg.decode) {
        await preloadImg.decode();
      } else {
        await new Promise((resolve) => {
          preloadImg.onload = resolve;
          preloadImg.onerror = resolve;
        });
      }
    } catch {
      // Graceful fallback
    }

    if (isExitingRef.current) return;

    const currentLayer = activeLayerRef.current;
    if (currentLayer === "A") {
      setLayerB(nextSrc);
    } else {
      setLayerA(nextSrc);
    }

    transitionFrameRef.current = window.requestAnimationFrame(() => {
      transitionFrameRef.current = null;
      const nextLayer = currentLayer === "A" ? "B" : "A";
      setActiveLayer(nextLayer);
      activeLayerRef.current = nextLayer;
      currentPhotoRef.current = nextSrc;
      transitionTimerRef.current = window.setTimeout(() => {
        transitionTimerRef.current = null;
        isTransitioningRef.current = false;
      }, 1800);
    });
  };

  // 4. Auto-advance interval
  useEffect(() => {
    slideshowTimerRef.current = window.setInterval(transitionToNext, 6000);
    return () => {
      if (slideshowTimerRef.current !== null) {
        window.clearInterval(slideshowTimerRef.current);
        slideshowTimerRef.current = null;
      }
    };
  }, []);

  // 5. Click anywhere to continue to /next with smooth swipe-up exit animation
  const handleOpenHome = useCallback(() => {
    if (isExitingRef.current) return;
    isExitingRef.current = true;
    if (exitTimerRef.current !== null) {
      window.clearTimeout(exitTimerRef.current);
      exitTimerRef.current = null;
    }
    if (slideshowTimerRef.current !== null) {
      window.clearInterval(slideshowTimerRef.current);
      slideshowTimerRef.current = null;
    }
    if (transitionTimerRef.current !== null) {
      window.clearTimeout(transitionTimerRef.current);
      transitionTimerRef.current = null;
    }
    if (transitionFrameRef.current !== null) {
      window.cancelAnimationFrame(transitionFrameRef.current);
      transitionFrameRef.current = null;
    }
    setIsSwipingUpExit(true);

    // If running in TV iframe overlay, notify parent TV application
    try {
      if (window.parent && window.parent !== window) {
        window.parent.postMessage({ type: "close_screensaver" }, "*");
      }
    } catch {}

    // Allow the swipe-up transition to physically glide up before navigating.
    // SPA navigation (no reload) so fullscreen survives the move.
    exitTimerRef.current = window.setTimeout(() => {
      exitTimerRef.current = null;
      window.history.replaceState(null, "", "/next");
      window.dispatchEvent(new PopStateEvent("popstate"));
    }, 650);
  }, []);

  useEffect(() => {
    return () => {
      isExitingRef.current = true;
      if (exitTimerRef.current !== null) window.clearTimeout(exitTimerRef.current);
      if (transitionTimerRef.current !== null) window.clearTimeout(transitionTimerRef.current);
      if (transitionFrameRef.current !== null) window.cancelAnimationFrame(transitionFrameRef.current);
    };
  }, []);

  // Keyboard navigation (Enter / Space / Escape opens Home)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (["Escape", "Backspace"].includes(e.code)) {
        e.preventDefault();
        handleOpenHome();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleOpenHome]);

  // 6. Live Clock (Rewa IST)
  useEffect(() => {
    const interval = window.setInterval(() => setClock(new Date()), 1000);
    return () => window.clearInterval(interval);
  }, []);

  // 7. Rewa Weather from Open-Meteo
  useEffect(() => {
    let cancelled = false;
    const loadWeather = async () => {
      try {
        const response = await fetch(
          "https://api.open-meteo.com/v1/forecast?latitude=24.5362&longitude=81.3037&current=temperature_2m,weather_code&timezone=Asia%2FKolkata"
        );
        if (!response.ok) throw new Error("Weather request failed");
        const data = (await response.json()) as {
          current?: { temperature_2m: number; weather_code: number };
        };
        if (!cancelled && data.current) {
          setWeather({
            temperature: data.current.temperature_2m,
            code: data.current.weather_code,
          });
        }
      } catch {
        if (!cancelled) setWeather(null);
      }
    };
    loadWeather();
    const interval = window.setInterval(loadWeather, 10 * 60 * 1000);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, []);

  // Progress metrics: how many unique photos have appeared
  const stats = statsRef.current;
  const uniqueSeenCount = wallpapers.filter((p) => (stats[p] || 0) > 0).length;

  return (
    <main
      className={`tv-page ambient-page ${isSwipingUpExit ? "page-swiping-up" : ""}`}
      role="button"
      tabIndex={0}
      aria-label="Continue to Auracast"
      onClick={handleOpenHome}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          handleOpenHome();
        }
      }}
      style={{ cursor: "pointer" }}
    >
      {/* Permanent Dual-Buffer Wallpaper Layers with Glitch-Free Fade Transition */}
      <div
        className={`tv-wallpaper ${activeLayer === "A" ? "is-active" : "is-inactive"}`}
        style={{ backgroundImage: `url("${layerA}")` }}
        aria-hidden="true"
      />
      <div
        className={`tv-wallpaper ${activeLayer === "B" ? "is-active" : "is-inactive"}`}
        style={{ backgroundImage: `url("${layerB}")` }}
        aria-hidden="true"
      />

      <div className="tv-vignette" aria-hidden="true" />

      <header className="tv-header">
        <div className="tv-brand">
          <span className="tv-brand-orb">
            <Wifi size={18} />
          </span>
          <span>auracast</span>
        </div>
        <div className="tv-status">
          <span className="tv-status-dot" /> Ready to cast
        </div>
      </header>

      <section className="ambient-info" aria-label="Rewa ambient information">
        <div className="ambient-weather">
          <CloudSun size={27} />
          <div>
            <strong>{weather ? `${Math.round(weather.temperature)}°C` : "—"}</strong>
            <span>
              {weather
                ? weatherDescriptions[weather.code] || "Current conditions"
                : "Rewa weather"}
            </span>
          </div>
        </div>
        <div className="ambient-place">Rewa, Madhya Pradesh</div>
        <div className="ambient-time">{formatTime(clock)}</div>
        <div className="ambient-date">{formatDate(clock)}</div>
        <div
          className="ambient-progress"
          title={`${uniqueSeenCount} of ${wallpapers.length} wallpapers discovered`}
        >
          <span
            style={{
              width: `${(uniqueSeenCount / (wallpapers.length || 1)) * 100}%`,
            }}
          />
        </div>
        <div className="ambient-tap-hint">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
            <polyline points="9 22 9 12 15 12 15 22"/>
          </svg>
          <span>Tap, press Enter, or press Escape to exit · {uniqueSeenCount}/{wallpapers.length} discovered</span>
        </div>
      </section>
    </main>
  );
}
