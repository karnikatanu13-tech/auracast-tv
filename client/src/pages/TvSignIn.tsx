import { CloudSun, Wifi } from "lucide-react";
import { useEffect, useRef, useState } from "react";

const localWallpapers = [
  "/downloads/wlpr/aravind-sreekumar-nair-PrDG8d9_C_c-unsplash.jpg",
  "/downloads/wlpr/doug-walters-QQ9MzSs-o1I-unsplash.jpg",
  "/downloads/wlpr/javier-miranda-NOBHX-kLLvc-unsplash.jpg",
  "/downloads/wlpr/pexels-danieljschwarz-34335198.jpg",
  "/downloads/wlpr/pexels-dibakar-roy-2432543-5673975.jpg",
  "/downloads/wlpr/pexels-donaldtong94-55787.jpg",
  "/downloads/wlpr/pexels-friededia-30649280.jpg",
  "/downloads/wlpr/pexels-givegita-15456701.jpg",
  "/downloads/wlpr/pexels-hakantahmaz-6015200.jpg",
  "/downloads/wlpr/pexels-himeshmehtaa25-3519190.jpg",
  "/downloads/wlpr/pexels-imagenesclau-39420127.jpg",
  "/downloads/wlpr/pexels-iriser-1485015.jpg",
  "/downloads/wlpr/pexels-itsjatindubey-30816806.jpg",
  "/downloads/wlpr/pexels-joshuaworoniecki-9713110.jpg",
  "/downloads/wlpr/pexels-jplenio-10781049.jpg",
  "/downloads/wlpr/pexels-jurgen-32247829-7016412.jpg",
  "/downloads/wlpr/pexels-kienvirak-4826377.jpg",
  "/downloads/wlpr/pexels-kienvirak-4932836.jpg",
  "/downloads/wlpr/pexels-kolkatarchobiwala-14097679.jpg",
  "/downloads/wlpr/pexels-kolkatarchobiwala-27364815.jpg",
  "/downloads/wlpr/pexels-lauripoldre-39583238.jpg",
  "/downloads/wlpr/pexels-martin-magnemyr-2914907-5234041.jpg",
  "/downloads/wlpr/pexels-nextvoyage-4061007.jpg",
  "/downloads/wlpr/pexels-ravijha95-12112985.jpg",
  "/downloads/wlpr/pexels-sonika-agarwal-1264788-29761475.jpg",
  "/downloads/wlpr/pexels-thomas-k-268383750-15347539.jpg",
  "/downloads/wlpr/ryan-hutton-Jztmx9yqjBw-unsplash.jpg",
  "/downloads/wlpr/samuel-scrimshaw-KeUKM5N-e_g-unsplash.jpg",
  "/downloads/wlpr/shot-by-cerqueira-0o_GEzyargo-unsplash.jpg",
  "/downloads/wlpr/wolfgang-hasselmann-KhsmX_xEhss-unsplash.jpg"
];

function shuffleArray<T>(array: T[]): T[] {
  const arr = [...array];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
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

  // Randomized non-repeating loop sequence: guarantees no duplicate photo in the whole cycle
  const [playlist, setPlaylist] = useState<string[]>(() => shuffleArray(localWallpapers));
  const [playlistIndex, setPlaylistIndex] = useState<number>(0);

  const playlistRef = useRef<string[]>(playlist);
  playlistRef.current = playlist;

  const playlistIndexRef = useRef<number>(playlistIndex);
  playlistIndexRef.current = playlistIndex;

  const wallpapersRef = useRef(wallpapers);
  wallpapersRef.current = wallpapers;

  // Dual-buffer persistent layers with smooth fade crossfade
  const [layerA, setLayerA] = useState(playlist[0] || localWallpapers[0]);
  const [layerB, setLayerB] = useState(playlist[1 % playlist.length] || localWallpapers[1]);
  const [activeLayer, setActiveLayer] = useState<"A" | "B">("A");

  const activeLayerRef = useRef(activeLayer);
  activeLayerRef.current = activeLayer;

  const isTransitioningRef = useRef(false);

  const [clock, setClock] = useState(() => new Date());
  const [weather, setWeather] = useState<{ temperature: number; code: number } | null>(null);

  // 1. Fetch dynamic wallpapers list if running alongside server
  useEffect(() => {
    fetch("/api/wallpapers")
      .then((r) => r.json())
      .then((data) => {
        if (data && Array.isArray(data.wallpapers) && data.wallpapers.length > 0) {
          setWallpapers(data.wallpapers);
          const shuffled = shuffleArray(data.wallpapers);
          setPlaylist(shuffled);
          setPlaylistIndex(0);
          setLayerA(shuffled[0]);
          setLayerB(shuffled[1 % shuffled.length]);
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

  // 3. Selection function: strictly non-repeating across the entire loop sequence
  const getNextWallpaper = (): string => {
    const queue = playlistRef.current;
    if (!queue || queue.length === 0) return "";
    if (queue.length === 1) return queue[0];

    let nextIdx = playlistIndexRef.current + 1;
    if (nextIdx >= queue.length) {
      // Whole sequence completed without repeating any photo!
      // Generate new randomized loop sequence
      const lastPhoto = queue[queue.length - 1];
      const newQueue = shuffleArray(wallpapersRef.current);
      // Ensure the first photo of the new cycle is not the same as the last photo of the previous cycle
      if (newQueue[0] === lastPhoto && newQueue.length > 1) {
        [newQueue[0], newQueue[1]] = [newQueue[1], newQueue[0]];
      }
      setPlaylist(newQueue);
      playlistRef.current = newQueue;
      nextIdx = 0;
    }

    setPlaylistIndex(nextIdx);
    playlistIndexRef.current = nextIdx;
    return playlistRef.current[nextIdx];
  };

  // 4. Glitch-free dual-buffer smooth fade transition engine
  const transitionToNext = async () => {
    if (isTransitioningRef.current) return;
    isTransitioningRef.current = true;

    const nextSrc = getNextWallpaper();
    if (!nextSrc) {
      isTransitioningRef.current = false;
      return;
    }

    // Preload & decode in memory BEFORE changing visible layer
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

    // Update hidden layer while opacity is 0, then smoothly flip activeLayer
    const currentActive = activeLayerRef.current;
    if (currentActive === "A") {
      setLayerB(nextSrc);
      requestAnimationFrame(() => {
        setActiveLayer("B");
        activeLayerRef.current = "B";
        setTimeout(() => {
          isTransitioningRef.current = false;
        }, 1800);
      });
    } else {
      setLayerA(nextSrc);
      requestAnimationFrame(() => {
        setActiveLayer("A");
        activeLayerRef.current = "A";
        setTimeout(() => {
          isTransitioningRef.current = false;
        }, 1800);
      });
    }
  };

  // Auto-advance loop timer
  useEffect(() => {
    const interval = window.setInterval(transitionToNext, 6000);
    return () => window.clearInterval(interval);
  }, []);

  const [isSwipingUpExit, setIsSwipingUpExit] = useState(false);

  // Click anywhere to open home.html with a smooth swipe-up animation
  const handleOpenHome = () => {
    if (isSwipingUpExit) return;
    setIsSwipingUpExit(true);

    // If running in TV iframe overlay, notify TV application
    try {
      if (window.parent && window.parent !== window) {
        window.parent.postMessage({ type: "close_screensaver" }, "*");
      }
    } catch {}

    // Allow swipe-up animation to play smoothly before navigating
    setTimeout(() => {
      window.location.assign("/home.html");
    }, 650);
  };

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

  // 5. Live Clock (Rewa IST)
  useEffect(() => {
    const interval = window.setInterval(() => setClock(new Date()), 1000);
    return () => window.clearInterval(interval);
  }, []);

  // 6. Rewa Weather from Open-Meteo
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
          title={`Photo ${playlistIndex + 1} of ${playlist.length} in non-repeating cycle`}
        >
          <span
            style={{
              width: `${((playlistIndex + 1) / (playlist.length || 1)) * 100}%`,
            }}
          />
        </div>
        <div className="ambient-tap-hint">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
            <polyline points="9 22 9 12 15 12 15 22"/>
          </svg>
          <span>Click anywhere to open Home</span>
        </div>
      </section>
    </main>
  );
}
