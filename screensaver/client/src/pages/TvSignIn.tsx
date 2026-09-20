import { CloudSun, Wifi } from "lucide-react";
import { useEffect, useRef, useState } from "react";

const localWallpapers = [
  "/downloads/wlpr/140806234934333.jpeg",
  "/downloads/wlpr/4644405861704843.jpeg",
  "/downloads/wlpr/49258189670221828.jpeg",
  "/downloads/wlpr/aravind-sreekumar-nair-PrDG8d9_C_c-unsplash.jpg",
  "/downloads/wlpr/Blessings%20of%20Shree%20Krishna_.jpeg",
  "/downloads/wlpr/ChatGPT%20Image%20May%2031%2C%202026%20at%2002_00_54%20PM.png",
  "/downloads/wlpr/doug-walters-QQ9MzSs-o1I-unsplash.jpg",
  "/downloads/wlpr/In%20a%20league%20of%20his%20own%E2%80%A6_he%20just%20walked%20away.jpeg",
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
  "/downloads/wlpr/This%20is%20my%20pupperoni_.jpeg",
  "/downloads/wlpr/wolfgang-hasselmann-KhsmX_xEhss-unsplash.jpg"
];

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
  const [currentIndex, setCurrentIndex] = useState(() => Math.floor(Math.random() * localWallpapers.length));

  // Dual-buffer persistent layers: eliminate DOM re-mounting and background-image handover glitch
  const [layerA, setLayerA] = useState(localWallpapers[currentIndex]);
  const [layerB, setLayerB] = useState(localWallpapers[(currentIndex + 1) % localWallpapers.length]);
  const [activeLayer, setActiveLayer] = useState<"A" | "B">("A");

  const [clock, setClock] = useState(() => new Date());
  const [weather, setWeather] = useState<{ temperature: number; code: number } | null>(null);

  const activeLayerRef = useRef(activeLayer);
  activeLayerRef.current = activeLayer;

  const currentIndexRef = useRef(currentIndex);
  currentIndexRef.current = currentIndex;

  const wallpapersRef = useRef(wallpapers);
  wallpapersRef.current = wallpapers;

  const isTransitioningRef = useRef(false);

  // 1. Fetch dynamic wallpapers list if running alongside server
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

  // 2. Preload images
  useEffect(() => {
    wallpapers.forEach((src) => {
      const img = new Image();
      img.src = src;
    });
  }, [wallpapers]);

  // 3. Glitch-Free Dual-Buffer Slideshow Engine
  useEffect(() => {
    const transitionToNext = async () => {
      if (isTransitioningRef.current) return;
      isTransitioningRef.current = true;

      const list = wallpapersRef.current;
      if (list.length === 0) {
        isTransitioningRef.current = false;
        return;
      }

      let next = Math.floor(Math.random() * list.length);
      if (list.length > 1 && next === currentIndexRef.current) {
        next = (currentIndexRef.current + 1) % list.length;
      }
      const nextSrc = list[next];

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
        // Fallback continues gracefully
      }

      // Update hidden layer while opacity is 0, then smoothly flip activeLayer
      const currentLayer = activeLayerRef.current;
      if (currentLayer === "A") {
        setLayerB(nextSrc);
        requestAnimationFrame(() => {
          setActiveLayer("B");
          setCurrentIndex(next);
          setTimeout(() => {
            isTransitioningRef.current = false;
          }, 1800);
        });
      } else {
        setLayerA(nextSrc);
        requestAnimationFrame(() => {
          setActiveLayer("A");
          setCurrentIndex(next);
          setTimeout(() => {
            isTransitioningRef.current = false;
          }, 1800);
        });
      }
    };

    const interval = window.setInterval(transitionToNext, 6000);
    return () => window.clearInterval(interval);
  }, []);

  // 4. Live Clock (Rewa IST)
  useEffect(() => {
    const interval = window.setInterval(() => setClock(new Date()), 1000);
    return () => window.clearInterval(interval);
  }, []);

  // 5. Rewa Weather from Open-Meteo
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
    <main className="tv-page ambient-page">
      {/* Permanent Dual-Buffer Wallpaper Layers - 0ms glitch / 0 unmounts */}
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
        <div className="ambient-progress">
          <span
            style={{
              width: `${((currentIndex + 1) / wallpapers.length) * 100}%`,
            }}
          />
        </div>
      </section>
    </main>
  );
}
