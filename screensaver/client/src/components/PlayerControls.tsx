import { memo, useEffect, useRef, useState } from "react";
import { usePersistFn } from "@/hooks/usePersistFn";
import type { SubTrack } from "../lib/subtitles";

// CloudStream-style player bar for <video> playback: play/pause, ±10s,
// seek with buffered display, volume, subtitles, speed, aspect ratio,
// quality menu, sleep timer, PiP, fullscreen. Parent owns visibility.

export interface QualityOption {
  label: string;
  url: string;
}

type AudioTrackLike = {
  label?: string;
  language?: string;
  enabled?: boolean;
};

type AudioTrackListLike = {
  length: number;
  [index: number]: AudioTrackLike;
};

type VideoWithAudioTracks = HTMLVideoElement & { audioTracks?: AudioTrackListLike };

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
  subSize?: "s" | "m" | "l";
  onSubSize?: (size: "s" | "m" | "l") => void;
}

interface AudioTrackInfo {
  label: string;
  language: string;
  active: boolean;
}

type MenuId = "none" | "quality" | "sleep" | "subs" | "audio";

interface ElState {
  time: number;
  duration: number;
  buffered: number;
  playing: boolean;
  volume: number;
  muted: boolean;
}

const SUB_SIZES: ("s" | "m" | "l")[] = ["s", "m", "l"];

const SPEEDS = [1, 1.25, 1.5, 2, 0.5];
const ASPECTS = [
  { id: "fit", label: "Fit", style: { objectFit: "contain" } as React.CSSProperties },
  { id: "fill", label: "Fill", style: { objectFit: "cover" } as React.CSSProperties },
  { id: "stretch", label: "Stretch", style: { objectFit: "fill" } as React.CSSProperties },
];
const SLEEP_MINUTES = [0, 15, 30, 60, 90];

const NO_SUBS: SubTrack[] = [];
const NO_AUDIO: AudioTrackInfo[] = [];
const EL_START: ElState = { time: 0, duration: 0, buffered: 0, playing: false, volume: 1, muted: false };

// The parent unmounts this bar seconds after it closes, so the sleep deadline
// lives out here: one pending one-shot, re-armed on the next mount.
const sleep = { endAt: 0, idx: 0, timer: null as number | null };

function stopSleepTimer() {
  if (sleep.timer !== null) window.clearTimeout(sleep.timer);
  sleep.timer = null;
}

function resetSleep() {
  stopSleepTimer();
  sleep.endAt = 0;
  sleep.idx = 0;
}

function fmt(sec: number): string {
  if (!isFinite(sec) || sec < 0) return "0:00";
  const s = Math.floor(sec % 60);
  const m = Math.floor((sec / 60) % 60);
  const h = Math.floor(sec / 3600);
  const pad = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

// Sections are memoised so a 500ms time poll only re-renders the seek row.
const TopBar = memo(function TopBar({ title, subtitle, sleepLeft, onBack }: { title: string; subtitle?: string; sleepLeft: string; onBack: () => void }) {
  return (
    <div className="cs-controls-top">
      <button type="button" className="cs-btn" onClick={onBack} aria-label="Back to title details">‹</button>
      <div className="cs-title">
        <b>{title}</b>
        {subtitle && <small>{subtitle}</small>}
      </div>
      {sleepLeft && <span className="cs-sleep-left">⏾ {sleepLeft}</span>}
    </div>
  );
});

const MidControls = memo(function MidControls({ playing, onToggle, onSkip }: { playing: boolean; onToggle: () => void; onSkip: (delta: number) => void }) {
  return (
    <div className="cs-controls-mid">
      <button type="button" className="cs-big" onClick={() => onSkip(-10)} aria-label="Back 10 seconds">↺<small>10</small></button>
      <button type="button" className="cs-play" onClick={onToggle} aria-label={playing ? "Pause" : "Play"}>{playing ? "Ⅱ" : "▶"}</button>
      <button type="button" className="cs-big" onClick={() => onSkip(10)} aria-label="Forward 10 seconds">↻<small>10</small></button>
    </div>
  );
});

// A drag in flight owns the value, so a poll landing mid-gesture cannot
// yank the thumb back to the polled time.
const SeekRow = memo(function SeekRow({ time, duration, buffered, onSeek }: { time: number; duration: number; buffered: number; onSeek: (sec: number) => void }) {
  const [scrub, setScrub] = useState<number | null>(null);

  useEffect(() => {
    if (scrub === null) return;
    const end = () => setScrub(null);
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
    return () => {
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
    };
  }, [scrub]);

  const shown = scrub ?? time;
  const progress = duration > 0 ? (shown / duration) * 100 : 0;
  const bufferedPct = duration > 0 ? Math.min(100, (buffered / duration) * 100) : 0;

  return (
    <div className="cs-seek-row">
      <span>{fmt(shown)}</span>
      <div className="cs-seek">
        <div className="cs-seek-buffered" style={{ width: `${bufferedPct}%` }} />
        <div className="cs-seek-played" style={{ width: `${progress}%` }} />
        <input
          type="range"
          min={0}
          max={Math.max(1, Math.floor(duration))}
          value={Math.floor(shown)}
          onPointerDown={() => setScrub((prev) => (prev === null ? Math.floor(time) : prev))}
          onChange={(e) => { const next = Number(e.target.value); setScrub(next); onSeek(next); }}
          aria-label="Seek"
          style={{ height: 32, cursor: "pointer" }}
        />
      </div>
      <span>{fmt(duration)}</span>
    </div>
  );
});

const SleepChip = memo(function SleepChip({ idx, left, open, onToggleMenu, onPick }: { idx: number; left: string; open: boolean; onToggleMenu: (id: MenuId) => void; onPick: (idx: number) => void }) {
  return (
    <div className="cs-menu-wrap">
      <button type="button" className={`cs-chip${idx > 0 ? " is-on" : ""}`} onClick={() => onToggleMenu("sleep")} aria-label={`Sleep timer${left ? `, ${left} remaining` : ", off"}`} aria-expanded={open} aria-haspopup="menu">⏾{idx > 0 ? ` ${SLEEP_MINUTES[idx]}m` : ""}</button>
      {open && (
        <div className="cs-menu" role="menu" aria-label="Sleep timer choices">
          {SLEEP_MINUTES.map((m, i) => (
            <button key={m} type="button" className={i === idx ? "is-active" : ""} onClick={() => onPick(i)}>{m === 0 ? "Off" : `${m} min`}</button>
          ))}
        </div>
      )}
    </div>
  );
});

interface ActionsProps {
  volume: number;
  muted: boolean;
  onVolume: (value: number) => void;
  onToggleMute: () => void;
  speedIdx: number;
  onCycleSpeed: () => void;
  menu: MenuId;
  onToggleMenu: (id: MenuId) => void;
  closeMenu: () => void;
  subIndex: number;
  subtitles: SubTrack[];
  pickSub: (index: number) => void;
  canUploadSub: boolean;
  requestUpload: () => void;
  canUrlSub: boolean;
  addUrlSub: (url: string) => void;
  subSize: "s" | "m" | "l";
  canCycleSize: boolean;
  cycleSubSize: () => void;
  audioSupported: boolean;
  audioTracks: AudioTrackInfo[];
  pickAudio: (index: number) => void;
  aspectIdx: number;
  onCycleAspect: () => void;
  qualities: QualityOption[];
  qualityIndex: number;
  pickQuality: (index: number) => void;
  sleepIdx: number;
  sleepLeft: string;
  pickSleep: (index: number) => void;
  canCast: boolean;
  startCast: () => void;
  onPip: () => void;
  onFullscreen: () => void;
}

const Actions = memo(function Actions({
  volume, muted, onVolume, onToggleMute, speedIdx, onCycleSpeed, menu, onToggleMenu, closeMenu,
  subIndex, subtitles, pickSub, canUploadSub, requestUpload, canUrlSub, addUrlSub, subSize,
  canCycleSize, cycleSubSize, audioSupported, audioTracks, pickAudio, aspectIdx, onCycleAspect,
  qualities, qualityIndex, pickQuality, sleepIdx, sleepLeft, pickSleep, canCast, startCast, onPip, onFullscreen,
}: ActionsProps) {
  const activeAudio = audioTracks.find((t) => t.active);
  const audioBusy = !audioSupported || audioTracks.length < 2;
  const activeSub = subIndex >= 0 ? subtitles[subIndex] : undefined;

  return (
    <div className="cs-actions">
      <button type="button" className="cs-chip" onClick={onToggleMute} aria-label={muted ? "Unmute" : "Mute"}>{muted || volume === 0 ? "🔇" : "🔊"}</button>
      <input
        type="range" min={0} max={100} value={Math.round((muted ? 0 : volume) * 100)}
        onChange={(e) => onVolume(Number(e.target.value))}
        aria-label="Volume" className="cs-vol"
        style={{ height: 32, cursor: "pointer" }}
      />
      <button type="button" className="cs-chip" onClick={onCycleSpeed} aria-label={`Playback speed ${SPEEDS[speedIdx]} times`}>{SPEEDS[speedIdx]}×</button>
      <div className="cs-menu-wrap">
        <button type="button" className={`cs-chip${subIndex >= 0 ? " is-on" : ""}`} onClick={() => onToggleMenu("subs")} aria-label={`Subtitles: ${activeSub ? activeSub.label : "off"}`} aria-expanded={menu === "subs"} aria-haspopup="menu">CC{subIndex >= 0 && activeSub ? ` · ${activeSub.label.slice(0, 8)}` : ""}</button>
        {menu === "subs" && (
          <div className="cs-menu" role="menu" aria-label="Subtitle choices">
            <button type="button" className={subIndex < 0 ? "is-active" : ""} onClick={() => pickSub(-1)}>Off</button>
            {subtitles.map((s, i) => (
              <button key={s.url + i} type="button" className={i === subIndex ? "is-active" : ""} onClick={() => pickSub(i)}>{s.label}</button>
            ))}
            {canUploadSub && <button type="button" onClick={requestUpload}>⬆ Upload .srt/.vtt</button>}
            {canUrlSub && (
              <button
                type="button"
                onClick={() => {
                  const u = window.prompt("Subtitle URL (.srt or .vtt):", "https://");
                  if (u && u.startsWith("http")) addUrlSub(u);
                  closeMenu();
                }}
              >
                🔗 From URL…
              </button>
            )}
          </div>
        )}
      </div>
      {canCycleSize && (
        <button
          type="button"
          className="cs-chip"
          onClick={cycleSubSize}
          aria-label={`Caption text size: ${subSize === "s" ? "small" : subSize === "m" ? "medium" : "large"}. Change caption size`}
        >
          A<sub>{subSize.toUpperCase()}</sub>
        </button>
      )}
      <div className="cs-menu-wrap">
        <button
          type="button"
          className="cs-chip"
          disabled={audioBusy}
          onClick={() => onToggleMenu("audio")}
          aria-label={
            audioSupported
              ? `Audio language: ${activeAudio ? activeAudio.label : "unknown"}. Change audio track`
              : "Audio language selection unavailable for this player"
          }
          aria-expanded={menu === "audio"}
          aria-haspopup="menu"
          title={audioSupported ? "Audio track" : "This browser exposes no audio tracks for this file"}
        >
          {audioSupported ? `AUD${activeAudio ? ` · ${activeAudio.label.slice(0, 8)}` : ""}` : "AUD n/a"}
        </button>
        {menu === "audio" && (
          <div className="cs-menu" role="menu" aria-label="Audio track choices">
            {audioTracks.length === 0 ? (
              <button type="button" disabled aria-label="No selectable audio tracks">No other audio tracks</button>
            ) : (
              audioTracks.map((t, i) => (
                <button
                  key={t.label + i}
                  type="button"
                  className={t.active ? "is-active" : ""}
                  onClick={() => pickAudio(i)}
                >
                  {t.label}
                  {t.language ? ` (${t.language})` : ""}
                </button>
              ))
            )}
          </div>
        )}
      </div>
      <button type="button" className="cs-chip" onClick={onCycleAspect} aria-label={`Video display: ${ASPECTS[aspectIdx].label}. Change aspect ratio`}>{ASPECTS[aspectIdx].label}</button>
      {qualities.length > 1 && (
        <div className="cs-menu-wrap">
          <button type="button" className="cs-chip" onClick={() => onToggleMenu("quality")} aria-label={`Video quality: ${qualities[qualityIndex]?.label || "unknown"}. Change quality`} aria-expanded={menu === "quality"} aria-haspopup="menu">{qualities[qualityIndex]?.label || "Quality"}</button>
          {menu === "quality" && (
            <div className="cs-menu" role="menu" aria-label="Video quality choices">
              {qualities.map((q, i) => (
                <button key={q.label + i} type="button" className={i === qualityIndex ? "is-active" : ""} onClick={() => pickQuality(i)}>{q.label}</button>
              ))}
            </div>
          )}
        </div>
      )}
      <SleepChip idx={sleepIdx} left={sleepLeft} open={menu === "sleep"} onToggleMenu={onToggleMenu} onPick={pickSleep} />
      {canCast && <button type="button" className="cs-chip" onClick={startCast} aria-label="Cast">📺</button>}
      <button type="button" className="cs-chip" onClick={onPip} aria-label="Picture in picture">⧉</button>
      <button type="button" className="cs-chip" onClick={onFullscreen} aria-label="Fullscreen">⛶</button>
    </div>
  );
});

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
  subtitles = NO_SUBS,
  subIndex = -1,
  onSubIndex,
  onUploadSub,
  onUrlSub,
  subSize = "m",
  onSubSize,
}: PlayerControlsProps) {
  const [el, setEl] = useState<ElState>(EL_START);
  const [speedIdx, setSpeedIdx] = useState(0);
  const [aspectIdx, setAspectIdx] = useState(0);
  const [sleepIdx, setSleepIdx] = useState(sleep.idx);
  const [sleepLeft, setSleepLeft] = useState("");
  const [menu, setMenu] = useState<MenuId>("none");
  const [audioTracks, setAudioTracks] = useState<AudioTrackInfo[]>(NO_AUDIO);
  const [audioSupported, setAudioSupported] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const mountedRef = useRef(true);
  const audioSrcRef = useRef("");
  const sawAudioRef = useRef(false);

  // Stable identities: inline props from the parent never re-render sections.
  const stop = usePersistFn((e: React.MouseEvent) => { e.stopPropagation(); });
  const goBack = usePersistFn(() => { onBack(); });

  const onFilePicked = usePersistFn((e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) onUploadSub?.(f);
    e.target.value = "";
    if (mountedRef.current) setMenu("none");
  });

  const toggle = usePersistFn(() => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) v.play()?.catch(() => {});
    else v.pause();
    onCloseMenus?.();
  });

  const seekBy = usePersistFn((delta: number) => {
    const v = videoRef.current;
    if (!v || !isFinite(v.duration)) return;
    v.currentTime = Math.min(Math.max(0, (v.currentTime || 0) + delta), v.duration || 0);
    onCloseMenus?.();
  });

  const seekTo = usePersistFn((sec: number) => {
    const v = videoRef.current;
    if (!v || !isFinite(v.duration)) return;
    v.currentTime = sec;
  });

  const cycleSpeed = usePersistFn(() => {
    const next = (speedIdx + 1) % SPEEDS.length;
    setSpeedIdx(next);
    try {
      if (videoRef.current) videoRef.current.playbackRate = SPEEDS[next];
    } catch {}
  });

  const cycleAspect = usePersistFn(() => {
    const next = (aspectIdx + 1) % ASPECTS.length;
    setAspectIdx(next);
    try {
      const v = videoRef.current;
      if (v) Object.assign(v.style, ASPECTS[next].style);
    } catch {}
  });

  const cycleSubSize = usePersistFn(() => {
    if (!onSubSize) return;
    onSubSize(SUB_SIZES[(SUB_SIZES.indexOf(subSize) + 1) % SUB_SIZES.length]);
    onCloseMenus?.();
  });

  // Volume and mute write through to the element, then mirror the result
  // locally so the slider and icon track the remote instead of the poll.
  const applyVolume = usePersistFn((value: number) => {
    const v = videoRef.current;
    if (!v) return;
    try {
      v.volume = value;
      v.muted = false;
    } catch {}
    if (mountedRef.current) setEl((prev) => (prev.muted || prev.volume === v.volume ? prev : { ...prev, volume: v.volume, muted: false }));
  });

  const toggleMute = usePersistFn(() => {
    const v = videoRef.current;
    if (!v) return;
    try {
      v.muted = !v.muted;
    } catch {}
    if (mountedRef.current) setEl((prev) => (prev.muted === v.muted ? prev : { ...prev, muted: v.muted }));
  });

  const toggleFullscreen = usePersistFn(() => {
    try {
      if (document.fullscreenElement) document.exitFullscreen()?.catch?.(() => {});
      else document.documentElement.requestFullscreen()?.catch?.(() => {});
    } catch {}
  });

  const togglePip = usePersistFn(async () => {
    try {
      const v = videoRef.current as any;
      if (!v) return;
      if (document.pictureInPictureElement) await document.exitPictureInPicture();
      else if (v.requestPictureInPicture) await v.requestPictureInPicture();
    } catch {}
  });

  const toggleMenu = usePersistFn((id: MenuId) => { setMenu((cur) => (cur === id ? "none" : id)); });
  const closeMenu = usePersistFn(() => { setMenu("none"); });
  const pickSub = usePersistFn((index: number) => { onSubIndex?.(index); setMenu("none"); });
  const pickQuality = usePersistFn((index: number) => { onQualityChange(index); setMenu("none"); });
  const requestUpload = usePersistFn(() => { fileRef.current?.click(); });
  const addUrlSub = usePersistFn((url: string) => { onUrlSub?.(url); });
  const startCast = usePersistFn(() => { onCast?.(); });

  const fireSleep = usePersistFn(() => {
    try {
      videoRef.current?.pause();
    } catch {}
    resetSleep();
    if (!mountedRef.current) return;
    setSleepIdx(0);
    setSleepLeft("");
  });

  const armSleep = usePersistFn((idx: number) => {
    stopSleepTimer();
    const mins = SLEEP_MINUTES[idx] ?? 0;
    if (mins <= 0) {
      resetSleep();
      if (mountedRef.current) {
        setSleepIdx(0);
        setSleepLeft("");
      }
      return;
    }
    sleep.endAt = Date.now() + mins * 60 * 1000;
    sleep.idx = idx;
    sleep.timer = window.setTimeout(fireSleep, sleep.endAt - Date.now());
    if (mountedRef.current) {
      setSleepIdx(idx);
      setSleepLeft(fmt(mins * 60));
    }
  });

  const pickSleep = usePersistFn((idx: number) => {
    armSleep(idx);
    setMenu("none");
  });

  const pickAudio = usePersistFn((index: number) => {
    const v = videoRef.current as VideoWithAudioTracks | null;
    const list = v?.audioTracks;
    if (list) {
      try {
        for (let i = 0; i < list.length; i++) list[i].enabled = i === index;
        setAudioTracks((prev) => prev.map((t, i) => ({ ...t, active: i === index })));
      } catch {}
    }
    setMenu("none");
    onCloseMenus?.();
  });

  // Adopt state left behind by a previous bar session, re-arm a sleep
  // deadline picked earlier, and mark the bar dead so no late callback can
  // touch unmounted state.
  useEffect(() => {
    mountedRef.current = true;
    const v = videoRef.current;
    if (v) {
      const rate = SPEEDS.indexOf(v.playbackRate);
      if (rate > 0) setSpeedIdx(rate);
      const fit = ASPECTS.findIndex((a) => a.style.objectFit === v.style.objectFit);
      if (fit > 0) setAspectIdx(fit);
    }
    if (sleep.endAt > Date.now()) armSleep(sleep.idx);
    return () => {
      mountedRef.current = false;
    };
  }, [videoRef]);

  // Poll element state (cheap, survives src swaps).
  useEffect(() => {
    const tick = () => {
      const v = videoRef.current;
      if (!v) return;
      let end = 0;
      try {
        const b = v.buffered;
        end = b.length > 0 ? b.end(b.length - 1) : 0;
      } catch {}
      // One state write, and only when something actually moved.
      setEl((prev) => {
        const time = v.currentTime || 0;
        const duration = v.duration || 0;
        const playing = !v.paused && !v.ended;
        const volume = v.volume ?? 1;
        const muted = !!v.muted;
        if (prev.time === time && prev.duration === duration && prev.buffered === end && prev.playing === playing && prev.volume === volume && prev.muted === muted) return prev;
        return { time, duration, buffered: end, playing, volume, muted };
      });
      // Native in-band audio tracks (Firefox only; guarded elsewhere).
      const src = v.currentSrc || v.getAttribute("src") || "";
      if (src !== audioSrcRef.current) {
        audioSrcRef.current = src;
        sawAudioRef.current = false;
        setAudioSupported(false);
        setAudioTracks(NO_AUDIO);
      }
      const list = (v as VideoWithAudioTracks).audioTracks;
      if (list && typeof list.length === "number") {
        if (!sawAudioRef.current) {
          sawAudioRef.current = true;
          setAudioSupported(true);
        }
        const next: AudioTrackInfo[] = [];
        for (let i = 0; i < list.length; i++) {
          const t = list[i];
          next.push({ label: t.label || t.language || `Track ${i + 1}`, language: t.language || "", active: !!t.enabled });
        }
        setAudioTracks((prev) => (prev.length === next.length && prev.every((p, i) => p.label === next[i].label && p.active === next[i].active) ? prev : next));
      } else if (!sawAudioRef.current) {
        setAudioTracks(NO_AUDIO);
      }
    };
    tick();
    const t = window.setInterval(tick, 500);
    return () => window.clearInterval(t);
  }, [videoRef]);

  // Sleep timer countdown label.
  useEffect(() => {
    if (!sleep.endAt) {
      setSleepLeft("");
      return;
    }
    const update = () => {
      const left = sleep.endAt - Date.now();
      if (left <= 0) {
        setSleepLeft("");
        return;
      }
      setSleepLeft(fmt(left / 1000));
    };
    update();
    const t = window.setInterval(update, 1000);
    return () => window.clearInterval(t);
  }, [sleepIdx]);

  return (
    <div
      className="cs-controls"
      role="toolbar"
      aria-label={`Playback controls for ${title}`}
      style={{ position: "absolute", inset: 0, boxSizing: "border-box", overflow: "visible" }}
      onClick={stop}
    >
      <input ref={fileRef} type="file" accept=".srt,.vtt,.sub" hidden onChange={onFilePicked} />
      <TopBar title={title} subtitle={subtitle} sleepLeft={sleepLeft} onBack={goBack} />
      <MidControls playing={el.playing} onToggle={toggle} onSkip={seekBy} />
      <div className="cs-controls-bottom">
        <SeekRow time={el.time} duration={el.duration} buffered={el.buffered} onSeek={seekTo} />
        <Actions
          volume={el.volume}
          muted={el.muted}
          onVolume={applyVolume}
          onToggleMute={toggleMute}
          speedIdx={speedIdx}
          onCycleSpeed={cycleSpeed}
          menu={menu}
          onToggleMenu={toggleMenu}
          closeMenu={closeMenu}
          subIndex={subIndex}
          subtitles={subtitles}
          pickSub={pickSub}
          canUploadSub={!!onUploadSub}
          requestUpload={requestUpload}
          canUrlSub={!!onUrlSub}
          addUrlSub={addUrlSub}
          subSize={subSize}
          canCycleSize={!!onSubSize}
          cycleSubSize={cycleSubSize}
          audioSupported={audioSupported}
          audioTracks={audioTracks}
          pickAudio={pickAudio}
          aspectIdx={aspectIdx}
          onCycleAspect={cycleAspect}
          qualities={qualities}
          qualityIndex={qualityIndex}
          pickQuality={pickQuality}
          sleepIdx={sleepIdx}
          sleepLeft={sleepLeft}
          pickSleep={pickSleep}
          canCast={!!onCast}
          startCast={startCast}
          onPip={togglePip}
          onFullscreen={toggleFullscreen}
        />
      </div>
    </div>
  );
}
