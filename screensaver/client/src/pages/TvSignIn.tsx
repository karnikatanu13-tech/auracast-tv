import { CloudSun, Wifi } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { navigate } from "../lib/navigate";

const localWallpapers: string[] = [
  "/wlpr/140806234934333.jpeg",
  "/wlpr/4644405861704843.jpeg",
  "/wlpr/49258189670221828.jpeg",
  "/wlpr/Blessings%20of%20Shree%20Krishna_.jpeg",
  "/wlpr/ChatGPT%20Image%20May%2031%2C%202026%20at%2002_00_54%20PM.png",
  "/wlpr/In%20a%20league%20of%20his%20own%E2%80%A6_he%20just%20walked%20away.jpeg",
  "/wlpr/This%20is%20my%20pupperoni_.jpeg",
  "/wlpr/aravind-sreekumar-nair-PrDG8d9_C_c-unsplash.jpg",
  "/wlpr/doug-walters-QQ9MzSs-o1I-unsplash.jpg",
  "/wlpr/javier-miranda-NOBHX-kLLvc-unsplash.jpg",
  "/wlpr/pexels-anna-lashchenko-2164006561-39371354.jpg",
  "/wlpr/pexels-danieljschwarz-34335198.jpg",
  "/wlpr/pexels-dibakar-roy-2432543-5673975.jpg",
  "/wlpr/pexels-donaldtong94-55787.jpg",
  "/wlpr/pexels-duy-h-ng-2163760546-39180684.jpg",
  "/wlpr/pexels-eclipse-chasers-716719984-36620445.jpg",
  "/wlpr/pexels-filipp-romanovski-297235844-39061302.jpg",
  "/wlpr/pexels-friededia-30649280.jpg",
  "/wlpr/pexels-givegita-15456701.jpg",
  "/wlpr/pexels-hakantahmaz-6015200.jpg",
  "/wlpr/pexels-herbert-reinecke-2163996347-39364123.jpg",
  "/wlpr/pexels-himeshmehtaa25-3519190.jpg",
  "/wlpr/pexels-imagenesclau-39420127.jpg",
  "/wlpr/pexels-iriser-1485015.jpg",
  "/wlpr/pexels-itsjatindubey-30816806.jpg",
  "/wlpr/pexels-javier-del-casar-154790595-38753315.jpg",
  "/wlpr/pexels-joshuaworoniecki-9713110.jpg",
  "/wlpr/pexels-jplenio-10781049.jpg",
  "/wlpr/pexels-jurgen-32247829-7016412.jpg",
  "/wlpr/pexels-kienvirak-4826377.jpg",
  "/wlpr/pexels-kienvirak-4932836.jpg",
  "/wlpr/pexels-kolkatarchobiwala-14097679.jpg",
  "/wlpr/pexels-kolkatarchobiwala-27364815.jpg",
  "/wlpr/pexels-lauripoldre-39583238.jpg",
  "/wlpr/pexels-lorenzo-castellino-61076802-39103165.jpg",
  "/wlpr/pexels-mahmutyilmaz-39015378.jpg",
  "/wlpr/pexels-martin-magnemyr-2914907-5234041.jpg",
  "/wlpr/pexels-muhammad-amdad-hossain-2163573768-39171173.jpg",
  "/wlpr/pexels-naitonotu-32581089.jpg",
  "/wlpr/pexels-nextvoyage-4061007.jpg",
  "/wlpr/pexels-niamul-hossain-2163733621-39180797.jpg",
  "/wlpr/pexels-njeromin-38166176.jpg",
  "/wlpr/pexels-phinley-sperrer-2163513679-38986913.jpg",
  "/wlpr/pexels-ravijha95-12112985.jpg",
  "/wlpr/pexels-sonika-agarwal-1264788-29761475.jpg",
  "/wlpr/pexels-thomas-k-268383750-15347539.jpg",
  "/wlpr/pexels-vincent-riverson-2163806384-39207267.jpg",
  "/wlpr/pexels-yizi-zeng-2163769773-39181034.jpg",
  "/wlpr/ryan-hutton-Jztmx9yqjBw-unsplash.jpg",
  "/wlpr/samuel-scrimshaw-KeUKM5N-e_g-unsplash.jpg",
  "/wlpr/shot-by-cerqueira-0o_GEzyargo-unsplash.jpg",
  "/wlpr/wolfgang-hasselmann-KhsmX_xEhss-unsplash.jpg"
];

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
  const [wallpapers, setWallpapers] = useState<string[]>(localWallpapers);
  const statsRef = useRef<Record<string, number>>(getStoredStats());

  // Randomized start on initial render: pickFairRandomPhoto guarantees random starting photo every visit
  const [layerA, setLayerA] = useState<string>(() =>
    pickFairRandomPhoto(localWallpapers, undefined, statsRef)
  );
  const [layerB, setLayerB] = useState<string>(() =>
    pickFairRandomPhoto(localWallpapers, layerA, statsRef)
  );
  const [activeLayer, setActiveLayer] = useState<"A" | "B">("A");

  const activeLayerRef = useRef<"A" | "B">(activeLayer);
  activeLayerRef.current = activeLayer;

  const currentPhotoRef = useRef<string>(layerA);
  currentPhotoRef.current = activeLayer === "A" ? layerA : layerB;

  const wallpapersRef = useRef<string[]>(wallpapers);
  wallpapersRef.current = wallpapers;

  const isTransitioningRef = useRef<boolean>(false);
  const [isSwipingUpExit, setIsSwipingUpExit] = useState(false);

  const [clock, setClock] = useState(() => new Date());
  const [weather, setWeather] = useState<{ temperature: number; code: number } | null>(null);

  // 1. Fetch dynamic wallpapers list from server
  useEffect(() => {
    fetch("/api/wallpapers")
      .then((r) => r.json())
      .then((data) => {
        if (data && Array.isArray(data.wallpapers) && data.wallpapers.length > 0) {
          setWallpapers(data.wallpapers);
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

  // 3. Glitch-Free Dual-Buffer Fade Crossfade Engine
  const transitionToNext = async () => {
    if (isTransitioningRef.current) return;
    isTransitioningRef.current = true;

    const currentSrc = currentPhotoRef.current;
    const nextSrc = pickFairRandomPhoto(wallpapersRef.current, currentSrc, statsRef);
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

    const currentLayer = activeLayerRef.current;
    if (currentLayer === "A") {
      setLayerB(nextSrc);
      requestAnimationFrame(() => {
        setActiveLayer("B");
        activeLayerRef.current = "B";
        currentPhotoRef.current = nextSrc;
        setTimeout(() => {
          isTransitioningRef.current = false;
        }, 1800);
      });
    } else {
      setLayerA(nextSrc);
      requestAnimationFrame(() => {
        setActiveLayer("A");
        activeLayerRef.current = "A";
        currentPhotoRef.current = nextSrc;
        setTimeout(() => {
          isTransitioningRef.current = false;
        }, 1800);
      });
    }
  };

  // 4. Auto-advance interval
  useEffect(() => {
    const interval = window.setInterval(transitionToNext, 6000);
    return () => window.clearInterval(interval);
  }, []);

  // 5. Click anywhere to continue to /next with smooth swipe-up exit animation
  const handleOpenHome = () => {
    if (isSwipingUpExit) return;
    setIsSwipingUpExit(true);

    // If running in TV iframe overlay, notify parent TV application
    try {
      if (window.parent && window.parent !== window) {
        window.parent.postMessage({ type: "close_screensaver" }, "*");
      }
    } catch {}

    // Allow the swipe-up transition to physically glide up before navigating.
    // SPA navigation (no reload) so fullscreen survives the move.
    setTimeout(() => {
      navigate("/next");
    }, 650);
  };

  // 5b. Slideshow stage auto-continues to /next after 15s untouched
  useEffect(() => {
    const timer = window.setTimeout(() => handleOpenHome(), 15000);
    return () => window.clearTimeout(timer);
  }, []);

  // Keyboard navigation (Enter / Space / Escape opens Home)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (["Space", "Enter", "Escape", "Backspace"].includes(e.code)) {
        e.preventDefault();
        handleOpenHome();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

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

  return (
    <main
      className={`tv-page ambient-page ${isSwipingUpExit ? "page-swiping-up" : ""}`}
      onClick={handleOpenHome}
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
            <Wifi size={3.6} />
          </span>
          <span>auracast</span>
        </div>
        <div className="tv-status">
          <span className="tv-status-dot" /> Ready to cast
        </div>
      </header>

      <section className="ambient-info" aria-label="Rewa ambient information">
        <div className="ambient-weather">
          <CloudSun size={5.4} />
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
        <div className="ambient-tap-hint">
          <svg width="2.4" height="2.4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
            <polyline points="9 22 9 12 15 12 15 22"/>
          </svg>
          <span>Tap anywhere to continue</span>
        </div>
      </section>
    </main>
  );
}
