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
        style={{
          display: "flex",
          alignItems: "center",
          gap: 10,
          minWidth: 250,
          maxWidth: 250,
          padding: "10px 12px",
          borderRadius: 10,
          border: ch.id === currentId ? "2px solid #fff" : "1px solid rgba(255,255,255,.14)",
          background: ch.id === currentId ? "rgba(255,255,255,.1)" : "rgba(255,255,255,.04)",
          color: "#fff",
          cursor: "pointer",
          textAlign: "left"
        }}
      >
        <span
          style={{
            width: 44,
            height: 44,
            borderRadius: 8,
            flexShrink: 0,
            display: "grid",
            placeItems: "center",
            background: "rgba(255,255,255,.08)",
            fontWeight: 800,
            overflow: "hidden"
          }}
        >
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
        <span style={{ minWidth: 0, flex: 1 }}>
          <span style={{ display: "block", fontSize: 13, fontWeight: 650, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
            {ch.name}
          </span>
          <span style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 4, fontSize: 11, color: "rgba(255,255,255,.6)" }}>
            <i
              style={{
                width: 8,
                height: 8,
                borderRadius: "50%",
                background: meta.color,
                                display: "inline-block"
              }}
            />
            {meta.label}
            {ch.geoMarked ? " · geo-flagged" : ""}
          </span>
        </span>
      </button>
    );
  };

  return (
    <main style={{ minHeight: "100vh", background: "#08090d", color: "#fff", padding: "20px clamp(12px, 4vw, 48px) 40px" }}>
      <header style={{ display: "flex", alignItems: "center", gap: 16, flexWrap: "wrap", marginBottom: 16 }}>
        <button
          type="button"
          onClick={() => navigate("/next")}
          style={{ background: "rgba(255,255,255,.08)", color: "#fff", border: "1px solid rgba(255,255,255,.2)", borderRadius: 8, padding: "8px 14px", cursor: "pointer" }}
        >
          ← Hub
        </button>
        <h1 style={{ fontSize: 22, margin: 0 }}>Live TV</h1>
        <div style={{ display: "flex", gap: 8 }}>
          {(["hin", "eng"] as TvLang[]).map((l) => (
            <button
              key={l}
              type="button"
              onClick={() => setLang(l)}
              style={{
                background: lang === l ? "#fff" : "rgba(255,255,255,.08)",
                color: lang === l ? "#000" : "#fff",
                border: "1px solid rgba(255,255,255,.2)",
                borderRadius: 8,
                padding: "8px 14px",
                cursor: "pointer",
                fontWeight: 700
              }}
            >
              {l === "hin" ? "हिंदी" : "English"}
            </button>
          ))}
        </div>
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search channels…"
          style={{ flex: "1 1 220px", maxWidth: 340, background: "rgba(255,255,255,.07)", color: "#fff", border: "1px solid rgba(255,255,255,.2)", borderRadius: 8, padding: "9px 12px" }}
        />
        <span style={{ fontSize: 12, color: "rgba(255,255,255,.6)" }}>
          {channels.length} channels · <i style={{ ...dotStyle(STATUS_META.playable.color) }} /> {counts.playable} ·{" "}
          <i style={{ ...dotStyle(STATUS_META.blocked.color) }} /> {counts.blocked} ·{" "}
          <i style={{ ...dotStyle(STATUS_META.dead.color) }} /> {counts.dead} · probed {probed}/{channels.length}
        </span>
      </header>

      {/* Premium 24/7 streams — hand-picked, always on top */}
      {premium.length > 0 && (
        <section style={{ marginBottom: 6 }}>
          <h2 style={{ fontSize: 16 }}>
            <span style={{ background: "linear-gradient(90deg,#f5c86e,#e8933c)", color: "#1a1206", borderRadius: 5, padding: "2px 8px", fontSize: 12, fontWeight: 800, letterSpacing: 1, marginRight: 8 }}>PREMIUM</span>
            Always-on news & culture
          </h2>
          <div style={{ display: "flex", gap: 10, overflowX: "auto", padding: "6px 2px 14px" }}>
            {premium.map((p) => (
              <button
                key={p.channelId}
                type="button"
                onClick={() => playPremium(p)}
                title={`${p.name} — ${p.caption}`}
                style={{
                  minWidth: 220,
                  maxWidth: 220,
                  padding: 0,
                  borderRadius: 10,
                  overflow: "hidden",
                  border: p.channelId === premiumId ? "2px solid #f5c86e" : "1px solid rgba(245,200,110,.35)",
                  background: "rgba(245,200,110,.06)",
                  color: "#fff",
                  cursor: "pointer",
                  textAlign: "left"
                }}
              >
                <div style={{ position: "relative" }}>
                  <img
                    src={`https://img.youtube.com/vi/${p.artId}/hqdefault.jpg`}
                    alt={p.name}
                    loading="lazy"
                    style={{ width: "100%", aspectRatio: "16/9", objectFit: "cover", display: "block" }}
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).style.display = "none";
                    }}
                  />
                  <span style={{ position: "absolute", top: 6, left: 6, background: "#e62117", borderRadius: 4, padding: "2px 6px", fontSize: 10, fontWeight: 800 }}>LIVE</span>
                </div>
                <div style={{ padding: "8px 10px" }}>
                  <div style={{ fontSize: 13, fontWeight: 700 }}>{p.name}</div>
                  <div style={{ fontSize: 11, color: "rgba(255,255,255,.6)", marginTop: 2 }}>{p.caption}</div>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Forever live 24/7 across categories — Hindi + English only */}
      <section style={{ marginBottom: 6 }}>
        <h2 style={{ fontSize: 16 }}>
          <span style={{ background: "#35d07f", color: "#06130c", borderRadius: 5, padding: "2px 8px", fontSize: 12, fontWeight: 800, letterSpacing: 1, marginRight: 8 }}>24/7</span>
          Forever live
        </h2>
        <div style={{ display: "flex", gap: 10, overflowX: "auto", padding: "6px 2px 14px" }}>
          {FOREVER_SEEDS.map((s) => (
            <button
              key={s.name}
              type="button"
              onClick={() => playForever(s)}
              title={`${s.name} — ${s.category} · Hindi/English 24/7`}
              style={{
                minWidth: 200,
                maxWidth: 200,
                padding: "10px 12px",
                borderRadius: 10,
                border: foreverTitle === s.name && foreverId ? "2px solid #35d07f" : "1px solid rgba(53,208,127,.35)",
                background: "rgba(53,208,127,.06)",
                color: "#fff",
                cursor: "pointer",
                textAlign: "left"
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span style={{ background: "#e62117", borderRadius: 4, padding: "2px 6px", fontSize: 10, fontWeight: 800 }}>LIVE</span>
                <span style={{ fontSize: 11, color: "rgba(255,255,255,.6)" }}>{s.category}</span>
              </div>
              <div style={{ fontSize: 14, fontWeight: 700, marginTop: 6 }}>
                {resolvingForever === s.name ? "Finding live…" : s.name}
              </div>
              <div style={{ fontSize: 11, color: "rgba(255,255,255,.6)", marginTop: 2 }}>Hindi/English · 24/7</div>
            </button>
          ))}
        </div>
      </section>

      <div
        ref={stageRef}
        style={{ position: "relative", borderRadius: 14, overflow: "hidden", background: "#000", border: "1px solid rgba(255,255,255,.14)" }}
      >
        {premiumCurrent ? (
          <iframe
            key={premiumCurrent.channelId}
            src={`https://www.youtube.com/embed/live_stream?channel=${premiumCurrent.channelId}&autoplay=1&rel=0`}
            title={premiumCurrent.name}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
            allowFullScreen
            style={{ width: "100%", aspectRatio: "16/9", maxHeight: "56vh", border: "none", display: "block", background: "#000" }}
          />
        ) : foreverId ? (
          <iframe
            key={foreverId}
            src={`https://www.youtube-nocookie.com/embed/${foreverId}?autoplay=1&rel=0&modestbranding=1`}
            title={foreverTitle || "Forever live"}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
            allowFullScreen
            style={{ width: "100%", aspectRatio: "16/9", maxHeight: "56vh", border: "none", display: "block", background: "#000" }}
          />
        ) : (
        <video
          ref={videoRef}
          playsInline
          controls={false}
          style={{ width: "100%", maxHeight: "56vh", aspectRatio: "16/9", background: "#000", display: "block" }}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
        />
        )}
        {foreverId && !premiumCurrent && (
          <div style={{ position: "absolute", top: 12, left: 12, display: "flex", gap: 8, alignItems: "center" }}>
            <span style={{ background: "#e62117", borderRadius: 4, padding: "3px 8px", fontSize: 11, fontWeight: 800, letterSpacing: 1 }}>LIVE</span>
            <span style={{ background: "rgba(0,0,0,.6)", borderRadius: 4, padding: "3px 8px", fontSize: 12 }}>{foreverTitle}</span>
            <button type="button" onClick={() => { setForeverId(""); }} style={ctlBtn} title="Back to channels">✕</button>
          </div>
        )}
        {premiumCurrent && (
          <div style={{ position: "absolute", top: 12, left: 12, display: "flex", gap: 8, alignItems: "center" }}>
            <span style={{ background: "#e62117", borderRadius: 4, padding: "3px 8px", fontSize: 11, fontWeight: 800, letterSpacing: 1 }}>LIVE</span>
            <span style={{ background: "linear-gradient(90deg,#f5c86e,#e8933c)", color: "#1a1206", borderRadius: 4, padding: "3px 8px", fontSize: 11, fontWeight: 800 }}>{premiumCurrent.name}</span>
            <button type="button" onClick={() => stepPremium(-1)} style={ctlBtn} title="Previous premium">⏮</button>
            <button type="button" onClick={() => stepPremium(1)} style={ctlBtn} title="Next premium">⏭</button>
            <button type="button" onClick={() => { setPremiumId(""); }} style={ctlBtn} title="Back to channels">✕</button>
          </div>
        )}
        {current && (
          <div style={{ position: "absolute", top: 12, left: 12, display: "flex", gap: 8, alignItems: "center" }}>
            <span style={{ background: "#e62117", borderRadius: 4, padding: "3px 8px", fontSize: 11, fontWeight: 800, letterSpacing: 1 }}>LIVE</span>
            <span style={{ background: "rgba(0,0,0,.6)", borderRadius: 4, padding: "3px 8px", fontSize: 12 }}>{current.name}</span>
          </div>
        )}
        {playerError && (
          <div style={{ position: "absolute", left: 12, right: 12, bottom: 64, background: "rgba(20,0,0,.85)", border: "1px solid rgba(255,60,60,.5)", borderRadius: 8, padding: "10px 14px", fontSize: 13 }}>
            {playerError}{" "}
            <button type="button" onClick={() => current && playChannel(current)} style={{ marginLeft: 8, background: "#fff", color: "#000", border: 0, borderRadius: 6, padding: "4px 10px", cursor: "pointer", fontWeight: 700 }}>
              Retry
            </button>
          </div>
        )}
        <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 14px", background: "rgba(10,10,12,.92)", flexWrap: "wrap" }}>
          <button type="button" onClick={() => stepChannel(-1)} style={ctlBtn} title="Previous channel">⏮</button>
          <button
            type="button"
            onClick={() => {
              const v = videoRef.current;
              if (!v) return;
              if (v.paused) v.play()?.then(() => setPlaying(true)).catch(() => {});
              else {
                v.pause();
                setPlaying(false);
              }
            }}
            style={ctlBtn}
            title={playing ? "Pause" : "Play"}
          >
            {playing ? "⏸" : "▶"}
          </button>
          <button type="button" onClick={() => stepChannel(1)} style={ctlBtn} title="Next channel">⏭</button>
          <button type="button" onClick={() => setMuted((m) => !m)} style={ctlBtn} title={muted ? "Unmute" : "Mute"}>
            {muted ? "🔇" : "🔊"}
          </button>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={muted ? 0 : volume}
            onChange={(e) => {
              const vol = Number(e.target.value);
              setVolume(vol);
              setMuted(vol === 0);
            }}
            style={{ width: 110 }}
            aria-label="Volume"
          />
          <span style={{ flex: 1 }} />
          <button type="button" onClick={() => current && playChannel(current)} style={ctlBtn} title="Retry stream">↻</button>
          <button type="button" onClick={toggleFullscreen} style={ctlBtn} title="Fullscreen">⛶</button>
        </div>
      </div>

      {listLoading && <p style={{ color: "rgba(255,255,255,.6)" }}>Loading channel list…</p>}
      {listError && <p style={{ color: "#ff8080" }}>{listError}</p>}

      {visible ? (
        <section style={{ marginTop: 18 }}>
          <h2 style={{ fontSize: 16 }}>Results ({visible.length})</h2>
          <div style={{ display: "flex", gap: 10, overflowX: "auto", padding: "6px 2px 14px" }}>
            {visible.slice(0, 200).map(renderCard)}
          </div>
          {visible.length > 200 && <p style={{ color: "rgba(255,255,255,.5)", fontSize: 12 }}>Showing first 200 — refine search.</p>}
        </section>
      ) : (
        rails.map((rail) => (
          <section key={rail.cat} style={{ marginTop: 18 }}>
            <h2 style={{ fontSize: 16 }}>
              {rail.cat} <span style={{ color: "rgba(255,255,255,.45)", fontSize: 12 }}>({rail.items.length})</span>
            </h2>
            <div style={{ display: "flex", gap: 10, overflowX: "auto", padding: "6px 2px 14px" }}>
              {rail.items.map(renderCard)}
            </div>
          </section>
        ))
      )}
      <footer style={{ marginTop: 20, fontSize: 12, color: "rgba(255,255,255,.5)", display: "flex", gap: 14, flexWrap: "wrap" }}>
        <span><i style={{ ...dotStyle("#35d07f") }} /> Playable</span>
        <span><i style={{ ...dotStyle("#ffb020") }} /> Blocked (geo/region)</span>
        <span><i style={{ ...dotStyle("#ff525d") }} /> Can't play here</span>
        <span><i style={{ ...dotStyle("#8a8f98") }} /> Untested</span>
        <span>Keys: Space play · M mute · F fullscreen · ←/→ channel</span>
      </footer>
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
