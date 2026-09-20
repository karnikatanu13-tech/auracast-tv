import { Bell, ChevronLeft, ChevronRight, CircleUserRound, Clock3, Home, Play, Plus, Search, Settings, Tv, UserRound, Wifi } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

const images = [
  "/manus-storage/aravind-sreekumar-nair-PrDG8d9_C_c-unsplash_f4a84302.jpg",
  "/manus-storage/pexels-danieljschwarz-34335198_49e99c7f.jpg",
  "/manus-storage/pexels-donaldtong94-55787_1f50dfca.jpg",
  "/manus-storage/pexels-friededia-30649280_9f46636f.jpg",
];

const rails = [
  { title: "Continue Watching", items: ["The Last Horizon", "Night Drive", "Wild Rewa", "The Long Way Home", "Open Water"] },
  { title: "Top picks for you", items: ["After the Rain", "Northbound", "Golden Hour", "Quiet Places", "The Wild Within"] },
  { title: "New this week", items: ["Signal Lost", "Between Worlds", "Field Notes", "The Far Shore", "Sunday Light"] },
];

const platforms = [
  { name: "Netflix", caption: "Originals & more", className: "platform-netflix" },
  { name: "prime video", caption: "Included with Prime", className: "platform-prime" },
  { name: "JioHotstar", caption: "Live · Sports · Stories", className: "platform-hotstar" },
  { name: "SONY LIV", caption: "Premium entertainment", className: "platform-sonyliv" },
  { name: "YouTube", caption: "Creators · Live · Music", className: "platform-youtube" },
];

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

  const selectHero = (next: number, cue = true) => {
    setHeroDirection(next >= selectedRef.current ? "right" : "left");
    selectedRef.current = next;
    setSelected(next);
    if (cue) playCue("hero");
  };

  useEffect(() => {
    const next = selected % images.length;
    if (next === heroImageIndex || incomingHeroRef.current === next) return;
    incomingHeroRef.current = next;
    setIncomingHeroIndex(next);
  }, [selected, heroImageIndex]);

  useEffect(() => {
    selectedRef.current = selected;
  }, [selected]);

  useEffect(() => {
    const rotation = window.setInterval(() => {
      const next = (selectedRef.current + 1) % 3;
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

  return (
    <main className="tv-home">
      <div className="tv-home-bg tv-home-bg-current" style={{ backgroundImage: `url("${images[heroImageIndex]}")` }} aria-hidden="true" />
      {incomingHeroIndex !== null && <div key={incomingHeroIndex} className={`tv-home-bg tv-home-bg-next tv-slide-${heroDirection}`} onAnimationEnd={() => { setHeroImageIndex(incomingHeroIndex); incomingHeroRef.current = null; setIncomingHeroIndex(null); }} style={{ backgroundImage: `url("${images[incomingHeroIndex]}")` }} aria-hidden="true" />}
      <div className="tv-home-shade" aria-hidden="true" />
      <header className="tv-nav">
        <div className="tv-nav-brand"><span className="tv-nav-orb"><Wifi size={17} /></span><b>auracast</b></div>
        <nav className="tv-nav-links" aria-label="Streaming navigation">
          {[{ label: "Home", icon: Home }, { label: "Live TV", icon: Tv }, { label: "Movies", icon: Play }, { label: "My List", icon: Plus }].map(({ label, icon: Icon }) => <button key={label} className={nav === label ? "is-active" : ""} type="button" onClick={() => { setNav(label); playCue("menu"); }}><Icon size={15} />{label}</button>)}
        </nav>
        <div className="tv-nav-actions">
          <button className={searchOpen ? "is-active" : ""} type="button" onClick={() => setSearchOpen((open) => !open)} aria-label="Search"><Search size={18} /></button>
          <button type="button" onClick={() => showNotice("Notifications are up to date")} aria-label="Notifications"><Bell size={18} /></button>
          <button className="tv-avatar" type="button" onClick={() => showNotice("Profile menu")} aria-label="Profile"><CircleUserRound size={20} /></button>
        </div>
      </header>
      {searchOpen && <div className="tv-search-popover"><Search size={16} /><input autoFocus placeholder="Search titles, genres, people" onKeyDown={(event) => { if (event.key === "Enter") showNotice(`Searching for ${event.currentTarget.value || "something great"}`); }} /></div>}
      <section className="tv-hero">
        <div key={selected} className={`tv-hero-copy tv-direction-${heroDirection}`}>
          <span className="tv-hero-kicker"><span className="tv-live-dot" /> Featured tonight</span>
          <h1>{selected === 0 ? "The Last\nHorizon" : selected === 1 ? "Night\nDrive" : "Open\nWater"}</h1>
          <div className="tv-meta"><span>16+</span><span>2026</span><span>2h 08m</span><span className="tv-meta-pill">Dolby Vision</span><span className="tv-stars">★★★★★</span></div>
          <p>{descriptions[selected % descriptions.length]}</p>
          <div className="tv-hero-actions"><button className="tv-primary" type="button" onClick={() => showNotice("Starting playback")}><Play size={16} fill="currentColor" /> Play now</button><button className="tv-secondary" type="button" onClick={() => showNotice("Added to My List")}><Plus size={17} /> My list</button></div>
        </div>
        <div className="tv-hero-cue"><span>Press</span><b>OK</b><span>to play</span><i /></div>
        <div className="tv-hero-dots">{[0, 1, 2].map((dot) => <button key={dot} type="button" className={selected % 3 === dot ? "is-active" : ""} onClick={() => selectHero(dot)} aria-label={`Featured title ${dot + 1}`} />)}</div>
      </section>
      <section className="tv-platforms" aria-label="Streaming services">
        <div className="tv-platforms-head"><div><span className="tv-section-overline">Your services</span><h2>Watch from anywhere</h2></div><span className="tv-platforms-hint">Select a service</span></div>
        <div className="tv-platform-grid">{platforms.map((platform) => <button key={platform.name} type="button" className={`tv-platform-tile ${platform.className}`} onClick={() => { showNotice(`${platform.name} selected`); playCue("menu"); }}><span className={`tv-platform-logo ${platform.className}-logo`} aria-label={`${platform.name} logo`}>{platform.className === "platform-netflix" ? "N" : platform.className === "platform-prime" ? "prime" : platform.className === "platform-hotstar" ? "✦" : platform.className === "platform-sonyliv" ? "S" : "▶"}</span><span className="tv-platform-mark">{platform.name}</span><span className="tv-platform-caption">{platform.caption}</span><span className="tv-platform-arrow">↗</span></button>)}</div>
      </section>
      <section className="tv-rails">
        {rails.map((rail, railIndex) => <div className="tv-rail" key={rail.title}>
          <div className="tv-rail-head"><h2>{rail.title}</h2><div><span>{railIndex === 0 ? "Keep watching" : "View all"}</span><ChevronRight size={16} /></div></div>
          <div className="tv-card-row">
            {rail.items.map((title, cardIndex) => { const imageIndex = (railIndex * 3 + cardIndex + 1) % images.length; return <button key={title} className={`tv-content-card ${selected === imageIndex ? "is-selected" : ""}`} type="button" onClick={() => selectHero(imageIndex)}><div className="tv-card-image" style={{ backgroundImage: `url("${images[imageIndex]}")` }}><span className="tv-card-play"><Play size={14} fill="currentColor" /></span>{railIndex === 0 && <span className="tv-card-progress"><i style={{ width: `${35 + cardIndex * 9}%` }} /></span>}</div><strong>{title}</strong><span>{railIndex === 0 ? `${42 + cardIndex * 7}m left` : "New · 4K UHD"}</span></button>; })}
          </div>
        </div>)}
      </section>
      <footer className="tv-home-footer"><span><Wifi size={13} /> Living Room TV</span><span><Clock3 size={13} /> {now}</span><span><Settings size={13} /> Settings</span></footer>
      {notice && <div className="tv-toast"><CheckMark />{notice}</div>}
    </main>
  );
}

function CheckMark() {
  return <span className="tv-toast-check">✓</span>;
}
