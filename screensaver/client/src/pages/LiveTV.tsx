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
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(0.9);
  const [playerError, setPlayerError] = useState("");
  const [probed, setProbed] = useState(0);
  const [premium] = useState<PremiumChannel[]>(PREMIUM);
  const [premiumId, setPremiumId] = useState<string>("");
  const [foreverId, setForeverId] = useState<string>("");
  const [foreverTitle, setForeverTitle] = useState<string>("");
  const [resolvingForever, setResolvingForever] = useState<string>("");

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const hlsRef = useRef<any>(null);
  const probeStopRef = useRef(false);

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

  const stepChannel = (dir: 1 | -1) => {
    if (channels.length === 0) return;
    const idx = Math.max(0, channels.findIndex((c) => c.id === currentId));
    const next = channels[(idx + dir + channels.length) % channels.length];
    if (next) playChannel(next);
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
      if (e.target instanceof HTMLInputElement) return;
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

  const q = search.trim().toLowerCase();
  const visible = q
    ? channels.filter(
        (c) => c.name.toLowerCase().includes(q) || c.category.toLowerCase().includes(q)
      )
    : null;

  const rails = categoryOrder()
    .map((cat) => ({ cat, items: channels.filter((c) => c.category === cat) }))
    .filter((r) => r.items.length > 0);

  const counts = {
    playable: 0,
    blocked: 0,
    dead: 0,
    untested: 0
  };
  for (const c of channels) {
    const s = statuses[c.id] || "untested";
    if (s === "checking") counts.untested += 1;
    else counts[s === "playable" ? "playable" : s === "blocked" ? "blocked" : s === "dead" ? "dead" : "untested"] += 1;
  }

  const renderCard = (ch: TvChannel) => {
    const st: ProbeStatus = statuses[ch.id] || "untested";
    const meta = STATUS_META[st];
    const reason = reasonsRef.current[ch.id];
    return (
      <button
        key={ch.id}
        type="button"
        onClick={() => playChannel(ch)}
        title={`${ch.name}${reason ? ` — ${reason}` : ""}`}
        className={`live-channel-card${ch.id === currentId ? " is-active" : ""}`}
      >
        <span className="live-channel-logo">
          {ch.logo ? (
            <img
              src={ch.logo}
              alt=""
              loading="lazy"
              style={{ width: 40, height: 40, objectFit: "contain" }}
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).style.display = "none";
              }}
            />
          ) : (
            (ch.name || "?")[0].toUpperCase()
          )}
        </span>
        <span className="live-channel-copy">
          <span className="live-channel-name">
            {ch.name}
          </span>
          <span className="live-channel-status">
            <i style={{ background: meta.color }} />
            {meta.label}
            {ch.geoMarked ? " · geo-flagged" : ""}
          </span>
        </span>
        <span className="live-channel-arrow">↗</span>
      </button>
    );
  };

  return (
    <main className="live-tv-page">
      <header className="live-tv-header">
        <div className="live-tv-brand-lockup">
        <button
          type="button"
          onClick={() => navigate("/next")}
          className="live-back-button"
        >
          <span>←</span> Hub
        </button>
        <div className="live-tv-title"><span className="live-tv-pulse" />Live TV</div>
        </div>
        <div className="live-tv-header-actions">
        <div className="live-language-switcher" aria-label="Language">
          {(["hin", "eng"] as TvLang[]).map((l) => (
            <button
              key={l}
              type="button"
              onClick={() => setLang(l)}
              className={lang === l ? "is-active" : ""}
            >
              {l === "hin" ? "हिंदी" : "English"}
            </button>
          ))}
        </div>
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search channels"
          className="live-search"
        />
        <div className="live-header-stats"><strong>{channels.length || "—"}</strong> channels <span /> <b>{counts.playable}</b> ready</div>
        </div>
      </header>

      <section className="live-tv-hero">
        <div>
          <p className="live-eyebrow">AURACAST / LIVE BROADCAST</p>
          <h1>What's on<br /><em>right now.</em></h1>
          <p className="live-hero-copy">Curated channels, always ready to watch. Pick a signal and settle in.</p>
        </div>
        <div className="live-hero-meta"><span className="live-hero-dot" />LIVE SIGNALS<br /><strong>{probed}/{channels.length || "—"}</strong> CHECKED</div>
      </section>

      {/* Premium 24/7 streams — hand-picked, always on top */}
      {premium.length > 0 && (
        <section className="live-rail live-premium-rail">
          <div className="live-section-heading"><div><span className="live-section-kicker gold">FEATURED</span><h2>Always-on news & culture</h2></div><span className="live-rail-hint">Swipe to explore&nbsp; →</span></div>
          <div className="live-feature-row">
          {premium.map((p) => (
            <button
              key={p.channelId}
              type="button"
              onClick={() => playPremium(p)}
              title={`${p.name} — ${p.caption}`}
              className={`live-feature-card${p.channelId === premiumId ? " is-active" : ""}`}
            >
              <div className="live-feature-art">
                <img src={`https://img.youtube.com/vi/${p.artId}/hqdefault.jpg`} alt={p.name} loading="lazy" />
                <span className="live-badge"><i />LIVE</span>
                <span className="live-feature-play">▶</span>
              </div>
              <div className="live-feature-copy"><strong>{p.name}</strong><span>{p.caption}</span></div>
            </button>
          ))}
          </div>
        </section>
      )}

      <div className="live-player-shell">
        <div className="live-player-topline"><span><i className="live-topline-dot" /> ON AIR</span><span>{premiumCurrent?.name || foreverTitle || current?.name || "Choose a channel to start watching"}</span></div>
      <div
        ref={stageRef}
        className="live-stage"
      >
        {premiumCurrent ? (
          <iframe
            key={premiumCurrent.channelId}
            src={`https://www.youtube.com/embed/live_stream?channel=${premiumCurrent.channelId}&autoplay=1&rel=0`}
            title={premiumCurrent.name}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
            allowFullScreen
          />
        ) : foreverId ? (
          <iframe
            key={foreverId}
            src={`https://www.youtube-nocookie.com/embed/${foreverId}?autoplay=1&rel=0&modestbranding=1`}
            title={foreverTitle || "Forever live"}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
            allowFullScreen
          />
        ) : (
          <video ref={videoRef} playsInline controls={false} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} />
        )}
        {!premiumCurrent && !foreverId && !current && !listLoading && <div className="live-player-empty"><span>▶</span><strong>Select a channel</strong><small>Your live signal will appear here</small></div>}
        {(foreverId || premiumCurrent || current) && <div className="live-player-overlay"><span className="live-badge"><i />LIVE</span><strong>{premiumCurrent?.name || foreverTitle || current?.name}</strong></div>}
        {playerError && <div className="live-error">{playerError}<button type="button" onClick={() => current && playChannel(current)}>Retry</button></div>}
      </div>
      <div className="live-controls">
        <button type="button" onClick={() => stepChannel(-1)} title="Previous channel">⏮</button>
        <button type="button" className="live-control-main" onClick={() => { const v = videoRef.current; if (!v) return; if (v.paused) v.play()?.then(() => setPlaying(true)).catch(() => {}); else { v.pause(); setPlaying(false); } }} title={playing ? "Pause" : "Play"}>{playing ? "⏸" : "▶"}</button>
        <button type="button" onClick={() => stepChannel(1)} title="Next channel">⏭</button>
        <span className="live-control-divider" />
        <button type="button" onClick={() => setMuted((m) => !m)} title={muted ? "Unmute" : "Mute"}>{muted ? "🔇" : "🔊"}</button>
        <input type="range" min={0} max={1} step={0.05} value={muted ? 0 : volume} onChange={(e) => { const vol = Number(e.target.value); setVolume(vol); setMuted(vol === 0); }} aria-label="Volume" />
        <span className="live-control-spacer" />
        <button type="button" onClick={() => current && playChannel(current)} title="Retry stream">↻</button>
        <button type="button" onClick={toggleFullscreen} title="Fullscreen">⛶</button>
      </div>
      </div>

      {/* Forever live 24/7 across categories — Hindi + English only */}
      <section className="live-rail live-forever-rail">
        <div className="live-section-heading"><div><span className="live-section-kicker green">24 / 7</span><h2>Forever live</h2></div><span className="live-rail-hint">No scheduled breaks</span></div>
        <div className="live-forever-row">
          {FOREVER_SEEDS.map((s) => (
            <button key={s.name} type="button" onClick={() => playForever(s)} title={`${s.name} — ${s.category} · Hindi/English 24/7`} className={`live-forever-card${foreverTitle === s.name && foreverId ? " is-active" : ""}`}>
              <span className="live-forever-icon">{s.name.slice(0, 1)}</span><span><b>{resolvingForever === s.name ? "Finding live…" : s.name}</b><small>{s.category} · Hindi / English</small></span><em>↗</em>
            </button>
          ))}
        </div>
      </section>

      {listLoading && <div className="live-loading"><span />Loading channel list…</div>}
      {listError && <div className="live-error-inline">{listError}</div>}

      {visible ? (
        <section className="live-rail live-channel-rail">
          <div className="live-section-heading"><div><span className="live-section-kicker">SEARCH RESULTS</span><h2>{visible.length} channels found</h2></div></div>
          <div className="live-channel-row">{visible.slice(0, 200).map(renderCard)}</div>
          {visible.length > 200 && <p className="live-muted">Showing first 200 — refine search.</p>}
        </section>
      ) : (
        rails.map((rail) => (
          <section key={rail.cat} className="live-rail live-channel-rail">
            <div className="live-section-heading"><div><span className="live-section-kicker">CHANNEL GUIDE</span><h2>{rail.cat} <small>{String(rail.items.length).padStart(2, "0")}</small></h2></div><span className="live-rail-hint">Browse channels&nbsp; →</span></div>
            <div className="live-channel-row">{rail.items.map(renderCard)}</div>
          </section>
        ))
      )}
      <footer className="live-tv-footer"><span>Signal health: <b><i /> {counts.playable} playable</b></span><span>Space play · M mute · F fullscreen · ←/→ channel</span><span>AURACAST TV / {lang === "hin" ? "HINDI" : "ENGLISH"}</span></footer>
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
