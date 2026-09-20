import { CloudSun, Wifi } from "lucide-react";
import { useEffect, useRef, useState } from "react";

const wallpapers = [
  "/manus-storage/aravind-sreekumar-nair-PrDG8d9_C_c-unsplash_f4a84302.jpg",
  "/manus-storage/pexels-danieljschwarz-34335198_49e99c7f.jpg",
  "/manus-storage/pexels-donaldtong94-55787_1f50dfca.jpg",
  "/manus-storage/pexels-friededia-30649280_9f46636f.jpg",
  "/manus-storage/pexels-itsjatindubey-30816806_319f014c.jpg",
  "/manus-storage/pexels-joshuaworoniecki-9713110_9c6c6c94.jpg",
  "/manus-storage/pexels-kienvirak-4826377_2e013aac.jpg",
  "/manus-storage/pexels-kienvirak-4932836_de7931d8.jpg",
  "/manus-storage/pexels-martin-magnemyr-2914907-5234041_36bd15a1.jpg",
  "/manus-storage/pexels-thomas-k-268383750-15347539_32052959.jpg",
];

const weatherDescriptions: Record<number, string> = {
  0: "Clear sky", 1: "Mainly clear", 2: "Partly cloudy", 3: "Overcast", 45: "Misty", 48: "Misty",
  51: "Light drizzle", 53: "Drizzle", 55: "Heavy drizzle", 61: "Light rain", 63: "Rain", 65: "Heavy rain",
  80: "Rain showers", 81: "Rain showers", 82: "Heavy showers", 95: "Thunderstorm", 96: "Stormy", 99: "Stormy",
};

function randomIndex(exclude: number) {
  let next = Math.floor(Math.random() * wallpapers.length);
  while (next === exclude && wallpapers.length > 1) next = Math.floor(Math.random() * wallpapers.length);
  return next;
}

function formatTime(date: Date) {
  return new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", hour: "numeric", minute: "2-digit" }).format(date);
}

function formatDate(date: Date) {
  return new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", weekday: "long", day: "numeric", month: "long" }).format(date);
}

export default function TvSignIn() {
  const [wallpaperIndex, setWallpaperIndex] = useState(() => Math.floor(Math.random() * wallpapers.length));
  const [incomingIndex, setIncomingIndex] = useState<number | null>(null);
  const wallpaperRef = useRef(wallpaperIndex);
  const incomingRef = useRef<number | null>(null);
  const [clock, setClock] = useState(() => new Date());
  const [weather, setWeather] = useState<{ temperature: number; code: number } | null>(null);

  useEffect(() => {
    const preloaders = wallpapers.map((source) => {
      const image = new Image();
      image.src = source;
      return image;
    });
    const slideshow = window.setInterval(() => {
      if (incomingRef.current !== null) return;
      const next = randomIndex(wallpaperRef.current);
      wallpaperRef.current = next;
      incomingRef.current = next;
      setIncomingIndex(next);
    }, 5000);
    return () => {
      window.clearInterval(slideshow);
      incomingRef.current = null;
      preloaders.forEach((image) => { image.onload = null; image.onerror = null; });
    };
  }, []);

  useEffect(() => {
    const interval = window.setInterval(() => setClock(new Date()), 1000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const loadWeather = async () => {
      try {
        const response = await fetch("https://api.open-meteo.com/v1/forecast?latitude=24.5362&longitude=81.3037&current=temperature_2m,weather_code&timezone=Asia%2FKolkata");
        if (!response.ok) throw new Error("Weather request failed");
        const data = await response.json() as { current?: { temperature_2m: number; weather_code: number } };
        if (!cancelled && data.current) setWeather({ temperature: data.current.temperature_2m, code: data.current.weather_code });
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

  const finishCrossfade = () => {
    if (incomingIndex === null) return;
    setWallpaperIndex(incomingIndex);
    incomingRef.current = null;
    setIncomingIndex(null);
  };

  return (
    <main className="tv-page ambient-page">
      <div className="tv-wallpaper tv-wallpaper-current" style={{ backgroundImage: `url("${wallpapers[wallpaperIndex]}")` }} aria-hidden="true" />
      {incomingIndex !== null && <div className="tv-wallpaper tv-wallpaper-incoming" onAnimationEnd={finishCrossfade} style={{ backgroundImage: `url("${wallpapers[incomingIndex]}")` }} aria-hidden="true" />}
      <div className="tv-vignette" aria-hidden="true" />
      <header className="tv-header">
        <div className="tv-brand"><span className="tv-brand-orb"><Wifi size={18} /></span><span>auracast</span></div>
        <div className="tv-status"><span className="tv-status-dot" /> Ready to cast</div>
      </header>
      <section className="ambient-info" aria-label="Rewa ambient information">
        <div className="ambient-weather"><CloudSun size={27} /><div><strong>{weather ? `${Math.round(weather.temperature)}°C` : "—"}</strong><span>{weather ? weatherDescriptions[weather.code] || "Current conditions" : "Rewa weather"}</span></div></div>
        <div className="ambient-place">Rewa, Madhya Pradesh</div>
        <div className="ambient-time">{formatTime(clock)}</div>
        <div className="ambient-date">{formatDate(clock)}</div>
        <div className="ambient-progress"><span style={{ width: `${((wallpaperIndex + 1) / wallpapers.length) * 100}%` }} /></div>
      </section>
    </main>
  );
}
