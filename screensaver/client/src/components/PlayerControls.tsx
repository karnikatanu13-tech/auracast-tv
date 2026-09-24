import { useEffect, useRef, useState } from "react";
import type { SubTrack } from "../lib/subtitles";

// CloudStream-style player bar for <video> playback: play/pause, ±10s,
// seek with buffered display, volume, subtitles, speed, aspect ratio,
// quality menu, sleep timer, PiP, fullscreen. Parent owns visibility.

export interface QualityOption {
  label: string;
  url: string;
}

interface PlayerControlsProps {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  title: string;
  subtitle?: string;
  qualities: QualityOption[];
  qualityIndex: number;
  onQualityChange: (index: number) => void;
  onBack: () => void;
  onCloseMenus?: () => void;
  onCast?: () => void;
  subtitles?: SubTrack[];
  subIndex?: number;
  onSubIndex?: (index: number) => void;
  onUploadSub?: (file: File) => void;
  onUrlSub?: (url: string) => void;
}

const SPEEDS = [1, 1.25, 1.5, 2, 0.5];
const ASPECTS = [
  { id: "fit", label: "Fit", style: { objectFit: "contain" } as React.CSSProperties },
  { id: "fill", label: "Fill", style: { objectFit: "cover" } as React.CSSProperties },
  { id: "stretch", label: "Stretch", style: { objectFit: "fill" } as React.CSSProperties },
];
const SLEEP_MINUTES = [0, 15, 30, 60, 90];

function fmt(sec: number): string {
  if (!isFinite(sec) || sec < 0) return "0:00";
  const s = Math.floor(sec % 60);
  const m = Math.floor((sec / 60) % 60);
  const h = Math.floor(sec / 3600);
  const pad = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

export default function PlayerControls({
  videoRef,
  title,
  subtitle,
  qualities,
  qualityIndex,
  onQualityChange,
  onBack,
  onCloseMenus,
  onCast,
  subtitles = [],
  subIndex = -1,
  onSubIndex,
  onUploadSub,
  onUrlSub,
}: PlayerControlsProps) {
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [buffered, setBuffered] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [speedIdx, setSpeedIdx] = useState(0);
  const [aspectIdx, setAspectIdx] = useState(0);
  const [sleepIdx, setSleepIdx] = useState(0);
  const [menu, setMenu] = useState<"none" | "quality" | "sleep" | "subs">("none");
  const [sleepLeft, setSleepLeft] = useState("");
  const sleepTimerRef = useRef<number | null>(null);
  const sleepEndRef = useRef(0);

  // Poll element state (cheap, survives src swaps).
  useEffect(() => {
    const tick = () => {
      const v = videoRef.current;
      if (!v) return;
      setTime(v.currentTime || 0);
      setDuration(v.duration || 0);
      setPlaying(!v.paused && !v.ended);
      setVolume(v.volume ?? 1);
      setMuted(v.muted);
      try {
        const b = v.buffered;
        if (b.length > 0) setBuffered(b.end(b.length - 1));
      } catch {}
    };
    tick();
    const t = window.setInterval(tick, 500);
    return () => window.clearInterval(t);
  }, [videoRef]);

  // Sleep timer countdown label.
  useEffect(() => {
    if (!sleepEndRef.current) {
      setSleepLeft("");
      return;
    }
    const t = window.setInterval(() => {
      const left = Math.max(0, sleepEndRef.current - Date.now());
      if (left <= 0) {
        window.clearInterval(t);
        setSleepLeft("");
        return;
      }
      setSleepLeft(fmt(left / 1000));
    }, 1000);
    return () => window.clearInterval(t);
  }, [sleepIdx]);

  useEffect(
    () => () => {
      if (sleepTimerRef.current) window.clearTimeout(sleepTimerRef.current);
    },
    []
  );

  const applySleep = (idx: number) => {
    setSleepIdx(idx);
    setMenu("none");
    if (sleepTimerRef.current) window.clearTimeout(sleepTimerRef.current);
    const mins = SLEEP_MINUTES[idx];
    if (mins <= 0) {
      sleepEndRef.current = 0;
      setSleepLeft("");
      return;
    }
    sleepEndRef.current = Date.now() + mins * 60 * 1000;
    sleepTimerRef.current = window.setTimeout(() => {
      try {
        videoRef.current?.pause();
      } catch {}
      sleepEndRef.current = 0;
      setSleepIdx(0);
      setSleepLeft("");
    }, mins * 60 * 1000);
  };

  const toggle = () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) v.play()?.catch(() => {});
    else v.pause();
    onCloseMenus?.();
  };

  const seekBy = (delta: number) => {
    const v = videoRef.current;
    if (!v || !isFinite(v.duration)) return;
    v.currentTime = Math.min(Math.max(0, (v.currentTime || 0) + delta), v.duration || 0);
    onCloseMenus?.();
  };

  const cycleSpeed = () => {
    const next = (speedIdx + 1) % SPEEDS.length;
    setSpeedIdx(next);
    try {
      if (videoRef.current) videoRef.current.playbackRate = SPEEDS[next];
    } catch {}
  };

  const cycleAspect = () => {
    const next = (aspectIdx + 1) % ASPECTS.length;
    setAspectIdx(next);
    try {
      const v = videoRef.current;
      if (v) Object.assign(v.style, ASPECTS[next].style);
    } catch {}
  };

  const toggleMute = () => {
    const v = videoRef.current;
    if (!v) return;
    try {
      v.muted = !v.muted;
      setMuted(v.muted);
    } catch {}
  };

  const toggleFullscreen = () => {
    try {
      if (document.fullscreenElement) document.exitFullscreen()?.catch?.(() => {});
      else document.documentElement.requestFullscreen()?.catch?.(() => {});
    } catch {}
  };

  const togglePip = async () => {
    try {
      const v = videoRef.current as any;
      if (!v) return;
      if (document.pictureInPictureElement) await document.exitPictureInPicture();
      else if (v.requestPictureInPicture) await v.requestPictureInPicture();
    } catch {}
  };

  const progress = duration > 0 ? (time / duration) * 100 : 0;
  const bufferedPct = duration > 0 ? Math.min(100, (buffered / duration) * 100) : 0;

  return (
    <div
      className="cs-controls"
      role="toolbar"
      aria-label={`Playback controls for ${title}`}
      style={{ position: "absolute", inset: 0, boxSizing: "border-box", overflow: "visible" }}
      onClick={(e) => e.stopPropagation()}
    >
      <input ref={fileRef} type="file" accept=".srt,.vtt,.sub" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) onUploadSub?.(f); e.target.value = ""; setMenu("none"); }} />
      <div className="cs-controls-top">
        <button type="button" className="cs-btn" onClick={onBack} aria-label="Back to title details">‹</button>
        <div className="cs-title">
          <b>{title}</b>
          {subtitle && <small>{subtitle}</small>}
        </div>
        {sleepLeft && <span className="cs-sleep-left">⏾ {sleepLeft}</span>}
      </div>

      <div className="cs-controls-mid">
        <button type="button" className="cs-big" onClick={() => seekBy(-10)} aria-label="Back 10 seconds">↺<small>10</small></button>
        <button type="button" className="cs-play" onClick={toggle} aria-label={playing ? "Pause" : "Play"}>{playing ? "Ⅱ" : "▶"}</button>
        <button type="button" className="cs-big" onClick={() => seekBy(10)} aria-label="Forward 10 seconds">↻<small>10</small></button>
      </div>

      <div className="cs-controls-bottom">
        <div className="cs-seek-row">
          <span>{fmt(time)}</span>
          <div className="cs-seek">
            <div className="cs-seek-buffered" style={{ width: `${bufferedPct}%` }} />
            <div className="cs-seek-played" style={{ width: `${progress}%` }} />
            <input
              type="range"
              min={0}
              max={Math.max(1, Math.floor(duration))}
              value={Math.floor(time)}
              onChange={(e) => {
                const v = videoRef.current;
                if (v && isFinite(v.duration)) v.currentTime = Number(e.target.value);
              }}
              aria-label="Seek"
              style={{ height: 32, cursor: "pointer" }}
            />
          </div>
          <span>{fmt(duration)}</span>
        </div>
        <div className="cs-actions">
          <button type="button" className="cs-chip" onClick={toggleMute} aria-label={muted ? "Unmute" : "Mute"}>{muted || volume === 0 ? "🔇" : "🔊"}</button>
          <input
            type="range" min={0} max={100} value={Math.round((muted ? 0 : volume) * 100)}
            onChange={(e) => {
              const v = videoRef.current;
              if (!v) return;
              try {
                v.volume = Number(e.target.value) / 100;
                v.muted = false;
              } catch {}
            }}
            aria-label="Volume" className="cs-vol"
            style={{ height: 32, cursor: "pointer" }}
          />
          <button type="button" className="cs-chip" onClick={cycleSpeed} aria-label={`Playback speed ${SPEEDS[speedIdx]} times`}>{SPEEDS[speedIdx]}×</button>
          <div className="cs-menu-wrap">
            <button type="button" className={`cs-chip${subIndex >= 0 ? " is-on" : ""}`} onClick={() => setMenu(menu === "subs" ? "none" : "subs")} aria-label={`Subtitles: ${subIndex >= 0 && subtitles[subIndex] ? subtitles[subIndex].label : "off"}`} aria-expanded={menu === "subs"} aria-haspopup="menu">CC{subIndex >= 0 && subtitles[subIndex] ? ` · ${subtitles[subIndex].label.slice(0, 8)}` : ""}</button>
            {menu === "subs" && (
              <div className="cs-menu" role="menu" aria-label="Subtitle choices">
                <button type="button" className={subIndex < 0 ? "is-active" : ""} onClick={() => { onSubIndex?.(-1); setMenu("none"); }}>Off</button>
                {subtitles.map((s, i) => (
                  <button key={s.url + i} type="button" className={i === subIndex ? "is-active" : ""} onClick={() => { onSubIndex?.(i); setMenu("none"); }}>{s.label}</button>
                ))}
                {onUploadSub && <button type="button" onClick={() => fileRef.current?.click()}>⬆ Upload .srt/.vtt</button>}
                {onUrlSub && (
                  <button
                    type="button"
                    onClick={() => {
                      const u = window.prompt("Subtitle URL (.srt or .vtt):", "https://");
                      if (u && u.startsWith("http")) onUrlSub(u);
                      setMenu("none");
                    }}
                  >
                    🔗 From URL…
                  </button>
                )}
              </div>
            )}
          </div>
          <button type="button" className="cs-chip" onClick={cycleAspect} aria-label={`Video display: ${ASPECTS[aspectIdx].label}. Change aspect ratio`}>{ASPECTS[aspectIdx].label}</button>
          {qualities.length > 1 && (
            <div className="cs-menu-wrap">
              <button type="button" className="cs-chip" onClick={() => setMenu(menu === "quality" ? "none" : "quality")} aria-label={`Video quality: ${qualities[qualityIndex]?.label || "unknown"}. Change quality`} aria-expanded={menu === "quality"} aria-haspopup="menu">{qualities[qualityIndex]?.label || "Quality"}</button>
              {menu === "quality" && (
                <div className="cs-menu" role="menu" aria-label="Video quality choices">
                  {qualities.map((q, i) => (
                    <button key={q.label + i} type="button" className={i === qualityIndex ? "is-active" : ""} onClick={() => { onQualityChange(i); setMenu("none"); }}>{q.label}</button>
                  ))}
                </div>
              )}
            </div>
          )}
          <div className="cs-menu-wrap">
            <button type="button" className={`cs-chip${sleepIdx > 0 ? " is-on" : ""}`} onClick={() => setMenu(menu === "sleep" ? "none" : "sleep")} aria-label={`Sleep timer${sleepLeft ? `, ${sleepLeft} remaining` : ", off"}`} aria-expanded={menu === "sleep"} aria-haspopup="menu">⏾{sleepIdx > 0 ? ` ${SLEEP_MINUTES[sleepIdx]}m` : ""}</button>
            {menu === "sleep" && (
              <div className="cs-menu" role="menu" aria-label="Sleep timer choices">
                {SLEEP_MINUTES.map((m, i) => (
                  <button key={m} type="button" className={i === sleepIdx ? "is-active" : ""} onClick={() => applySleep(i)}>{m === 0 ? "Off" : `${m} min`}</button>
                ))}
              </div>
            )}
          </div>
          {onCast && <button type="button" className="cs-chip" onClick={onCast} aria-label="Cast">📺</button>}
          <button type="button" className="cs-chip" onClick={togglePip} aria-label="Picture in picture">⧉</button>
          <button type="button" className="cs-chip" onClick={toggleFullscreen} aria-label="Fullscreen">⛶</button>
        </div>
      </div>
    </div>
  );
}
