import { useEffect, useMemo, useRef, useState } from "react";
import { navigate } from "../lib/navigate";
import { YOUTUBE_API_KEY } from "../lib/ytApi";
import {
  ENG_PLAYLIST_URL,
  HIN_PLAYLIST_URL,
  ProbeStatus,
  TvChannel,
  TvLang,
  categoryOrder,
  loadStatuses,
  parseM3U,
  probeChannel,
  saveStatuses
} from "../lib/m3u";

// ---- Premium 24/7 streams: channel-based live embeds (never rotate,
// never die with a video ID) + verified Hindi/English only ----
interface PremiumChannel {
  name: string;
  caption: string;
  channelId: string;
  artId: string;
}
// Forever-live 24/7 streams across categories. Playback uses direct
// video IDs (the proven player path); resolved per click, cached 1h.
interface ForeverChannel {
  name: string;
  category: string;
  query: string;
  match: string;
}
const FOREVER_SEEDS: ForeverChannel[] = [
  { name: "Republic TV", category: "News", query: "Republic TV live", match: "Republic" },
  { name: "ABP News", category: "News", query: "ABP News live", match: "ABP" },
  { name: "Sansad TV", category: "News", query: "Sansad TV live", match: "Sansad" },
  { name: "Times Now", category: "News", query: "Times Now live", match: "Times Now" },
  { name: "Lofi Girl Radio", category: "Music", query: "Lofi Girl live", match: "Lofi" },
  { name: "Hare Krishna TV", category: "Spiritual", query: "Hare Krishna TV live", match: "Hare" },
  { name: "Super Why Kids", category: "Kids", query: "Super Why live stream", match: "WildBrain" }
];
const FOREVER_FALLBACK: Record<string, string> = {
  "Republic TV": "kGu0WE66mqc",
  "ABP News": "nyd-xznCpJc",
  "Sansad TV": "JO7CTaWAmGk",
  "Times Now": "HbyAY6I92UQ",
  "Lofi Girl Radio": "jfKfPfyJRdk",
  "Hare Krishna TV": "SXALgikY3NM",
  "Super Why Kids": "-Ss5bcx4_GI"
};
const FOREVER_CACHE_KEY = "aura_forever_live_v1";
const FOREVER_TTL = 60 * 60 * 1000;

async function resolveForeverLive(seed: ForeverChannel): Promise<string> {
  try {
    const cached = sessionStorage.getItem(FOREVER_CACHE_KEY);
    if (cached) {
      const parsed = JSON.parse(cached) as { at: number; map: Record<string, string> };
      if (parsed && Date.now() - parsed.at < FOREVER_TTL && parsed.map?.[seed.name]) {
        return parsed.map[seed.name];
      }
    }
  } catch {}
  let videoId = FOREVER_FALLBACK[seed.name] || "";
  try {
    const res = await fetch(
      `https://www.googleapis.com/youtube/v3/search?part=snippet&eventType=live&type=video&maxResults=5&q=${encodeURIComponent(seed.query)}&regionCode=IN&key=${YOUTUBE_API_KEY}`
    );
    if (res.ok) {
      const data = await res.json();
      const items = (data?.items || []).filter((i: any) => {
        const text = `${i.snippet?.title || ""} ${i.snippet?.channelTitle || ""} ${i.snippet?.description || ""}`;
        if (/[\u0400-\u04FF\u0600-\u06FF\u4E00-\u9FFF\u3040-\u309F\u30A0-\u30FF\uAC00-\uD7AF\u0E00-\u0E7F\u0980-\u09FF\u0A00-\u0AFF\u0B00-\u0D7F]/.test(text)) return false;
        if (/\b(en vivo|noticias|ao vivo|futebol|bolum|dizi)\b/i.test(text)) return false;
        return true;
      });
      const found =
        items.find((i: any) => (i.snippet?.channelTitle || "").toLowerCase().includes(seed.match.toLowerCase())) ||
        items[0];
      if (found?.id?.videoId) videoId = found.id.videoId;
    }
  } catch {}
  try {
    const prev = JSON.parse(sessionStorage.getItem(FOREVER_CACHE_KEY) || '{"map":{}}');
    prev.at = Date.now();
    prev.map = { ...(prev.map || {}), [seed.name]: videoId };
    sessionStorage.setItem(FOREVER_CACHE_KEY, JSON.stringify(prev));
  } catch {}
  return videoId;
}
const PREMIUM: PremiumChannel[] = [
  { name: "DD News", caption: "Public broadcaster · 24/7", channelId: "UCKwucPzHZ7zCUIf7If-Wo1g", artId: "qD6GkaU2lD0" },
  { name: "DD Bharati", caption: "Culture · 24/7", channelId: "UCIAnlTV3O9NYWMI-DwYZaWg", artId: "wpb77nl38HA" },
  { name: "Aaj Tak", caption: "Hindi news · 24/7", channelId: "UCt4t-jeY85JegMlZ-E5UWtA", artId: "Nq2wYlWFucg" },
  { name: "India TV", caption: "Hindi news · 24/7", channelId: "UCttspZesZIDEwwpVIgoZtWQ", artId: "YIkoXVyVOSI" },
  { name: "Zee News", caption: "Hindi news · 24/7", channelId: "UCIvaYmXn910QMdemBG3v1pQ", artId: "FkwtmaSJh3k" },
  { name: "WION", caption: "English world news · 24/7", channelId: "UC_gUM8rL-Lrg6O3adPW9K1g", artId: "vfszY1JYbMc" },
  { name: "CNN", caption: "Global headlines · 24/7", channelId: "UCupvZG-5ko_eiXAupbDfxWw", artId: "GotlA1KKWoo" }
];

declare global {
  interface Window {
    Hls?: any;
  }
}

const STATUS_META: Record<ProbeStatus, { color: string; label: string }> = {
  untested: { color: "#8a8f98", label: "Untested" },
  checking: { color: "#6ea8ff", label: "Checking…" },
  playable: { color: "#35d07f", label: "Playable" },
  blocked: { color: "#ffb020", label: "Blocked" },
  dead: { color: "#ff525d", label: "Can't play" }
};

const LIST_CACHE_PREFIX = "aura_iptv_list_";

function readListCache(lang: TvLang): TvChannel[] | null {
  try {
    const raw = sessionStorage.getItem(LIST_CACHE_PREFIX + lang);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as TvChannel[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : null;
  } catch {
    return null;
  }
}

export default function LiveTV() {
  const [lang, setLang] = useState<TvLang>("hin");
  const [channels, setChannels] = useState<TvChannel[]>([]);
  const [listLoading, setListLoading] = useState(true);
  const [listError, setListError] = useState("");
  const [statuses, setStatuses] = useState<Record<string, ProbeStatus>>({});
  const reasonsRef = useRef<Record<string, string>>({});
  const [currentId, setCurrentId] = useState<string>("");
  const [search, setSearch] = useState("");
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(true);
  const [volume, setVolume] = useState(0.9);
  const [playerError, setPlayerError] = useState("");
  const [probed, setProbed] = useState(0);
  const [premium] = useState<PremiumChannel[]>(PREMIUM);
  const [premiumId, setPremiumId] = useState<string>("");
  const [foreverId, setForeverId] = useState<string>("");
  const [foreverTitle, setForeverTitle] = useState<string>("");
  const [resolvingForever, setResolvingForever] = useState<string>("");
  const [menuOpen, setMenuOpen] = useState(true);
  const [activeCategory, setActiveCategory] = useState<string>("");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [quality, setQuality] = useState<"auto" | "1080p" | "720p" | "480p">("auto");
  const [reducedMotion, setReducedMotion] = useState(false);
  const [highContrast, setHighContrast] = useState(false);
  const [largeText, setLargeText] = useState(false);
  const [categoryRevision, setCategoryRevision] = useState(0);
  const [favoriteIds, setFavoriteIds] = useState<string[]>(() => {
    try { return JSON.parse(localStorage.getItem("auracast_favourites") || "[]"); } catch { return []; }
  });

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const hlsRef = useRef<any>(null);
  const probeStopRef = useRef(false);
  const menuTimerRef = useRef<number | null>(null);

  const keepMenuOpen = () => {
    setMenuOpen(true);
    if (menuTimerRef.current) window.clearTimeout(menuTimerRef.current);
    menuTimerRef.current = window.setTimeout(() => setMenuOpen(false), 4000);
  };

  const toggleFavorite = (id: string) => {
    setFavoriteIds((prev) => {
      const next = prev.includes(id) ? prev.filter((value) => value !== id) : [...prev, id];
      try { localStorage.setItem("auracast_favourites", JSON.stringify(next)); } catch {}
      return next;
    });
  };

  const selectCategory = (category: string) => {
    setActiveCategory(category);
    setSearch("");
    setCategoryRevision((revision) => revision + 1);
    keepMenuOpen();
  };

  useEffect(() => {
    keepMenuOpen();
    return () => {
      if (menuTimerRef.current) window.clearTimeout(menuTimerRef.current);
    };
  }, []);

  const playPremium = (p: PremiumChannel) => {
    destroyPlayer();
    setCurrentId("");
    setForeverId("");
    setPlayerError("");
    setPremiumId(p.channelId);
  };

  // Forever-live: resolve the current live video, then play direct.
  const playForever = async (seed: ForeverChannel, force = false) => {
    if (!force) {
      try {
        const cached = sessionStorage.getItem(FOREVER_CACHE_KEY);
        if (cached) {
          const parsed = JSON.parse(cached) as { map?: Record<string, string> };
          const hit = parsed?.map?.[seed.name];
          if (hit) {
            destroyPlayer();
            setCurrentId("");
            setPremiumId("");
            setPlayerError("");
            setForeverTitle(seed.name);
            setForeverId(hit);
            return;
          }
        }
      } catch {}
    }
    setResolvingForever(seed.name);
    const videoId = await resolveForeverLive(seed);
    setResolvingForever("");
    if (!videoId) {
      setPlayerError(`${seed.name} is offline right now — try again later.`);
      return;
    }
    destroyPlayer();
    setCurrentId("");
    setPremiumId("");
    setPlayerError("");
    setForeverTitle(seed.name);
    setForeverId(videoId);
  };

  const stepPremium = (dir: 1 | -1) => {
    if (premium.length === 0) return;
    const idx = Math.max(0, premium.findIndex((p) => p.channelId === premiumId));
    const next = premium[(idx + dir + premium.length) % premium.length];
    if (next) playPremium(next);
  };

  const premiumCurrent = premium.find((p) => p.channelId === premiumId) || null;

  const current = useMemo(
    () => channels.find((c) => c.id === currentId) || null,
    [channels, currentId]
  );

  // ---- playlist load (Hindi primary, English secondary) ----
  useEffect(() => {
    let cancelled = false;
    probeStopRef.current = true;
    setListLoading(true);
    setListError("");
    setChannels([]);
    setCurrentId("");
    setPlayerError("");
    const cached = readListCache(lang);
    const stash = loadStatuses();
    const restored: Record<string, ProbeStatus> = {};
    for (const k of Object.keys(stash)) restored[k] = stash[k].s;
    if (!cancelled) setStatuses(restored);

    const finish = (list: TvChannel[]) => {
      if (cancelled) return;
      setChannels(list);
      setListLoading(false);
      if (list.length > 0) setCurrentId(list[0].id);
      try {
        sessionStorage.setItem(LIST_CACHE_PREFIX + lang, JSON.stringify(list));
      } catch {}
    };

    if (cached) {
      finish(cached);
      return () => {
        cancelled = true;
      };
    }
    fetch(lang === "hin" ? HIN_PLAYLIST_URL : ENG_PLAYLIST_URL)
      .then((r) => {
        if (!r.ok) throw new Error(`playlist HTTP ${r.status}`);
        return r.text();
      })
      .then((text) => finish(parseM3U(text, lang)))
      .catch(() => {
        if (!cancelled) {
          setListError("Could not fetch the channel list. Check connection and retry.");
          setListLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [lang]);

  // ---- background health prober (concurrency-limited, persisted) ----
  useEffect(() => {
    if (channels.length === 0) return;
    probeStopRef.current = false;
    let stopped = false;
    const queue = channels.filter((c) => {
      const s = statuses[c.id];
      return !s || s === "untested";
    });
    setProbed(channels.length - queue.length);

    const persist = () => {
      const stash = loadStatuses();
      setStatuses((prev) => {
        const merged = { ...prev };
        for (const k of Object.keys(merged)) {
          stash[k] = { s: merged[k], at: Date.now() };
        }
        saveStatuses(stash);
        return prev;
      });
    };

    const mark = (id: string, s: ProbeStatus, reason = "") => {
      if (reason) reasonsRef.current[id] = reason;
      setStatuses((prev) => ({ ...prev, [id]: s }));
      setProbed((p) => p + 1);
    };

    const workers = Array.from({ length: 5 }, async () => {
      while (!stopped && !probeStopRef.current) {
        const ch = queue.shift();
        if (!ch) break;
        mark(ch.id, "checking");
        try {
          const r = await probeChannel(ch);
          if (!stopped) mark(ch.id, r.status, r.reason);
        } catch {
          if (!stopped) mark(ch.id, "dead", "probe failed");
        }
      }
    });

    Promise.all(workers).then(() => {
      if (!stopped) persist();
    });
    const persistTimer = window.setInterval(persist, 15000);
    return () => {
      stopped = true;
      window.clearInterval(persistTimer);
      persist();
    };
  }, [channels]);

  // ---- playback ----
  const destroyPlayer = () => {
    try {
      hlsRef.current?.destroy();
    } catch {}
    hlsRef.current = null;
    const v = videoRef.current;
    if (v) {
      try {
        v.pause();
        v.removeAttribute("src");
        v.load();
      } catch {}
    }
  };

  useEffect(() => destroyPlayer, []);

  const markDead = (id: string, reason: string) => {
    reasonsRef.current[id] = reason;
    setStatuses((prev) => ({ ...prev, [id]: "dead" }));
  };

  const playChannel = (ch: TvChannel) => {
    const v = videoRef.current;
    if (!v) return;
    setCurrentId(ch.id);
    setPremiumId("");
    setForeverId("");
    setPlayerError("");
    setPlaying(false);
    destroyPlayer();

    const st = statuses[ch.id];
    if (st === "blocked") {
      setPlayerError(`Likely geo/region locked (${reasonsRef.current[ch.id] || "blocked source"})`);
    }

    const canNative =
      typeof v.canPlayType === "function" &&
      (v.canPlayType("application/vnd.apple.mpegurl") !== "" ||
        v.canPlayType("application/x-mpegURL") !== "");
    if (canNative) {
      v.src = ch.url;
      v.muted = muted;
      v.volume = volume;
      v.play()
        ?.then(() => setPlaying(true))
        .catch(() => {
          v.muted = true;
          setMuted(true);
          v.play()
            ?.then(() => setPlaying(true))
            .catch(() => setPlayerError("Tap play to start — autoplay was blocked."));
        });
      return;
    }

    const Hls = window.Hls;
    if (!Hls || !Hls.isSupported()) {
      setPlayerError("This browser can't play HLS here (hls.js missing).");
      markDead(ch.id, "no HLS support");
      return;
    }
    const hls = new Hls({ maxBufferLength: 30, manifestLoadingMaxRetry: 1, levelLoadingMaxRetry: 1 });
    hlsRef.current = hls;
    hls.on(Hls.Events.ERROR, (_e: any, data: any) => {
      if (!data || !data.fatal) return;
      if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
        try {
          hls.recoverMediaError();
          return;
        } catch {}
      }
      markDead(ch.id, data.details || "stream error");
      setPlayerError(`Can't play this channel (${data.details || "stream error"}). Try another.`);
      setPlaying(false);
    });
    hls.on(Hls.Events.MANIFEST_PARSED, () => {
      if (quality !== "auto") {
        const targetHeight = Number(quality.replace("p", ""));
        const matchingLevel = hls.levels
          .map((level: any, index: number) => ({ height: level.height || 0, index }))
          .sort((a: any, b: any) => Math.abs(a.height - targetHeight) - Math.abs(b.height - targetHeight))[0];
        if (matchingLevel) hls.currentLevel = matchingLevel.index;
      }
      v.muted = muted;
      v.volume = volume;
      v.play()
        ?.then(() => {
          setPlaying(true);
          setStatuses((prev) => (prev[ch.id] === "playable" ? prev : { ...prev, [ch.id]: "playable" }));
        })
        .catch(() => {
          v.muted = true;
          setMuted(true);
          v.play()
            ?.then(() => setPlaying(true))
            .catch(() => setPlayerError("Tap play to start — autoplay was blocked."));
        });
    });
    hls.loadSource(ch.url);
    hls.attachMedia(v);
  };

  useEffect(() => {
    if (current && videoRef.current && !premiumId && !foreverId && !playing) {
      playChannel(current);
    }
  }, [currentId, channels.length]);

  const stepChannel = (dir: 1 | -1) => {
    if (channels.length === 0) return;
    const idx = Math.max(0, channels.findIndex((c) => c.id === currentId));
    const next = channels[(idx + dir + channels.length) % channels.length];
    if (next) {
      selectCategory(next.category);
      playChannel(next);
    }
  };

  const toggleFullscreen = () => {
    const el = stageRef.current as any;
    if (!el) return;
    try {
      if (document.fullscreenElement) {
        document.exitFullscreen()?.catch?.(() => {});
      } else if (el.requestFullscreen) {
        el.requestFullscreen()?.catch?.(() => {});
      } else if (el.webkitRequestFullscreen) {
        el.webkitRequestFullscreen();
      }
    } catch {}
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) return;
      if (e.key === " ") {
        e.preventDefault();
        const v = videoRef.current;
        if (!v) return;
        if (v.paused) v.play()?.then(() => setPlaying(true)).catch(() => {});
        else {
          v.pause();
          setPlaying(false);
        }
      } else if (e.key === "m" || e.key === "M") {
        setMuted((m) => !m);
      } else if (e.key === "f" || e.key === "F") {
        toggleFullscreen();
      } else if (e.key === "ArrowRight") {
        stepChannel(1);
      } else if (e.key === "ArrowLeft") {
        stepChannel(-1);
      } else if (/^[0-9]$/.test(e.key) && channels.length > 0) {
        const shortcutIndex = e.key === "0" ? 9 : Number(e.key) - 1;
        const target = channels[shortcutIndex];
        if (target) {
          selectCategory(target.category);
          playChannel(target);
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  useEffect(() => {
    const v = videoRef.current;
    if (v) {
      v.muted = muted;
      v.volume = volume;
    }
  }, [muted, volume]);

  const rails = categoryOrder()
    .map((cat) => ({ cat, items: channels.filter((c) => c.category === cat) }))
    .filter((r) => r.items.length > 0);
  const favoriteChannels = channels.filter((channel) => favoriteIds.includes(channel.id));
  const selectedCategory = activeCategory || "Favourites";
  const selectedItems = selectedCategory === "Favourites"
    ? favoriteChannels
    : channels.filter((channel) => channel.category === selectedCategory);
  const q = search.trim().toLowerCase();
  const searchResults = q
    ? channels.filter((channel) => `${channel.name} ${channel.category} ${lang === "hin" ? "hindi" : "english"}`.toLowerCase().includes(q))
    : [];
  const counts = { playable: 0, blocked: 0, dead: 0, untested: 0 };
  for (const channel of channels) {
    const status = statuses[channel.id] || "untested";
    if (status === "checking") counts.untested += 1;
    else counts[status === "playable" ? "playable" : status === "blocked" ? "blocked" : status === "dead" ? "dead" : "untested"] += 1;
  }
  const iconFor = (category: string) => ({ News: "◉", Music: "♫", Kids: "✦", Sports: "◈", Movies: "▣", Spiritual: "✧" }[category] || "●");

  const renderCard = (channel: TvChannel) => {
    const status: ProbeStatus = statuses[channel.id] || "untested";
    const meta = STATUS_META[status];
    const isFavorite = favoriteIds.includes(channel.id);
    return (
      <div key={channel.id} className={`glass-channel-card${channel.id === currentId ? " is-active" : ""}`} role="button" tabIndex={0} onClick={() => { playChannel(channel); keepMenuOpen(); }} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); playChannel(channel); keepMenuOpen(); } }}>
        <span className="glass-channel-logo">{channel.logo ? <img src={channel.logo} alt="" loading="lazy" /> : (channel.name || "?")[0].toUpperCase()}</span>
        <span className="glass-channel-main"><b>{channel.name}</b><small>{channel.category} · {lang === "hin" ? "Hindi" : "English"}</small><em><i style={{ background: meta.color }} />{meta.label}</em></span>
        <span className="glass-channel-actions"><span>{channel.geoMarked ? "G" : "HD"}</span><button type="button" aria-label={isFavorite ? "Remove favourite" : "Add favourite"} onClick={(event) => { event.stopPropagation(); toggleFavorite(channel.id); }}>{isFavorite ? "★" : "☆"}</button></span>
      </div>
    );
  };

  return (
    <main className={`glass-tv-app${menuOpen ? " menu-is-open" : " menu-is-hidden"}${settingsOpen ? " settings-is-open" : ""}${reducedMotion ? " reduced-motion" : ""}${highContrast ? " high-contrast" : ""}${largeText ? " large-text" : ""}`} onMouseMove={keepMenuOpen} onTouchStart={keepMenuOpen}>
      <div className="glass-video-background" ref={stageRef}>
        {premiumCurrent ? (
          <iframe key={premiumCurrent.channelId} src={`https://www.youtube.com/embed/live_stream?channel=${premiumCurrent.channelId}&autoplay=1&mute=1&rel=0`} title={premiumCurrent.name} allow="autoplay; encrypted-media; fullscreen" allowFullScreen />
        ) : foreverId ? (
          <iframe key={foreverId} src={`https://www.youtube-nocookie.com/embed/${foreverId}?autoplay=1&mute=1&rel=0&modestbranding=1`} title={foreverTitle || "Live stream"} allow="autoplay; encrypted-media; fullscreen" allowFullScreen />
        ) : <video ref={videoRef} playsInline autoPlay muted={muted} controls={false} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} />}
        <div className="glass-video-shade" />
      </div>

      <header className="glass-top-nav">
        <button type="button" className="glass-round-button" onClick={() => navigate("/")} aria-label="Home">⌂</button>
        <div className="glass-wordmark">PRANAV <b>TV</b></div>
        <div className="glass-nav-spacer" />
        <span className="glass-clock">{new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
        <button type="button" className="glass-round-button" onClick={() => { setMuted((value) => !value); keepMenuOpen(); }} aria-label={muted ? "Unmute" : "Mute"}>{muted ? "🔇" : "🔊"}</button>
        <button type="button" className="glass-round-button" onClick={() => { setSettingsOpen((open) => !open); keepMenuOpen(); }} aria-label="Settings">⚙</button>
      </header>

      <aside className="glass-settings-drawer" aria-label="Settings" aria-hidden={!settingsOpen}>
        <div className="glass-settings-head"><div><span className="glass-overline">PLAYER SETTINGS</span><h2>Settings</h2></div><button type="button" className="glass-settings-close" onClick={() => setSettingsOpen(false)} aria-label="Close settings">×</button></div>
        <label className="glass-setting-row"><span><b>Stream quality</b><small>Choose the preferred HLS level</small></span><select value={quality} onChange={(event) => setQuality(event.target.value as typeof quality)}><option value="auto">Auto</option><option value="1080p">1080p</option><option value="720p">720p</option><option value="480p">480p</option></select></label>
        <button type="button" className="glass-setting-row glass-setting-toggle" onClick={() => setReducedMotion((value) => !value)}><span><b>Reduce motion</b><small>Use calmer category transitions</small></span><i className={reducedMotion ? "is-on" : ""} /></button>
        <button type="button" className="glass-setting-row glass-setting-toggle" onClick={() => setHighContrast((value) => !value)}><span><b>High contrast</b><small>Increase guide and card separation</small></span><i className={highContrast ? "is-on" : ""} /></button>
        <button type="button" className="glass-setting-row glass-setting-toggle" onClick={() => setLargeText((value) => !value)}><span><b>Larger text</b><small>Improve readability across the guide</small></span><i className={largeText ? "is-on" : ""} /></button>
        <p className="glass-settings-hint">Number keys <b>1–9</b> select channels 1–9. Press <b>0</b> for channel 10.</p>
      </aside>

      <aside className="glass-language-nav">
        <button type="button" className="glass-back-home" onClick={() => navigate("/")}>‹ <span>Home</span></button>
        <div className="glass-section-label">LANGUAGES</div>
        {(["hin", "eng"] as TvLang[]).map((language) => <button key={language} type="button" className={`glass-language-item${lang === language ? " is-active" : ""}`} onClick={() => { setLang(language); selectCategory("Favourites"); }}><span className="glass-language-icon">{language === "hin" ? "अ" : "A"}</span><span>{language === "hin" ? "Hindi" : "English"}</span><small>{language === "hin" ? "हिंदी" : "EN"}</small></button>)}
        <div className="glass-section-label category-label">CATEGORIES</div>
        <button type="button" className={`glass-category-item${selectedCategory === "Favourites" ? " is-active" : ""}`} onClick={() => selectCategory("Favourites")}><span>★</span><b>Favourites</b><small>{favoriteChannels.length}</small></button>
        {rails.map((rail) => <button key={rail.cat} type="button" className={`glass-category-item${selectedCategory === rail.cat ? " is-active" : ""}`} onClick={() => selectCategory(rail.cat)}><span>{iconFor(rail.cat)}</span><b>{rail.cat}</b><small>{rail.items.length}</small></button>)}
      </aside>

      <section className="glass-channel-drawer">
        <div className="glass-drawer-head"><div><span className="glass-overline">{q ? "UNIVERSAL SEARCH" : selectedCategory.toUpperCase()}</span><h1>{q ? `${searchResults.length} results` : selectedCategory}</h1></div><button type="button" className="glass-menu-toggle" onClick={() => { setMenuOpen((value) => !value); keepMenuOpen(); }}>{menuOpen ? "Hide" : "Menu"}</button></div>
        <div className="glass-universal-search"><span>⌕</span><input value={search} onChange={(event) => { setSearch(event.target.value); keepMenuOpen(); }} placeholder="Search every channel, language or category" /><kbd>⌘ K</kbd></div>
        <div key={`${selectedCategory}-${categoryRevision}`} className="glass-channel-list category-swap">
          {(q ? searchResults : selectedItems).slice(0, 10).map(renderCard)}
          {!q && selectedCategory === "Favourites" && favoriteChannels.length === 0 && <div className="glass-empty-state"><strong>Your favourites live here</strong><small>Tap ☆ on any channel to make it your default list.</small></div>}
          {!q && selectedItems.length > 10 && <div className="glass-list-note">Showing 10 of {selectedItems.length} · use next channel to continue</div>}
          {q && searchResults.length === 0 && <div className="glass-empty-state"><strong>No signal found</strong><small>Try a channel, language, or category name.</small></div>}
        </div>
      </section>

      <nav className="glass-channel-controls"><button type="button" onClick={() => { stepChannel(-1); keepMenuOpen(); }} aria-label="Previous channel">‹<small>PREV</small></button><button type="button" className="glass-play-button" onClick={() => { const video = videoRef.current; if (!video) return; if (video.paused) video.play()?.then(() => setPlaying(true)).catch(() => {}); else { video.pause(); setPlaying(false); } }} aria-label={playing ? "Pause" : "Play"}>{playing ? "Ⅱ" : "▶"}</button><button type="button" onClick={() => { stepChannel(1); keepMenuOpen(); }} aria-label="Next channel"><small>NEXT</small>›</button></nav>
      <div className="glass-footer-hint"><span>← / → <b>switch channel</b></span><span>Space <b>play / pause</b></span><span>{lang === "hin" ? "HINDI" : "ENGLISH"} · {channels.length} CHANNELS</span></div>
      {playerError && <div className="glass-player-error">{playerError}<button type="button" onClick={() => current && playChannel(current)}>Retry</button></div>}
      {listLoading && <div className="glass-loading">Loading {lang === "hin" ? "Hindi" : "English"} channels…</div>}
      {listError && <div className="glass-player-error">{listError}</div>}
    </main>
  );
}

function dotStyle(color: string): React.CSSProperties {
  return { width: 8, height: 8, borderRadius: "50%", background: color, display: "inline-block" };
}

const ctlBtn: React.CSSProperties = {
  background: "rgba(255,255,255,.1)",
  color: "#fff",
  border: "1px solid rgba(255,255,255,.2)",
  borderRadius: 8,
  padding: "7px 12px",
  cursor: "pointer",
  fontSize: 15
};
