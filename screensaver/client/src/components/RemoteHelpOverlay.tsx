import { useCallback, useEffect, useMemo, useRef, useState } from "react";

export type RemoteActionId =
  | "up"
  | "down"
  | "left"
  | "right"
  | "ok"
  | "back"
  | "playPause"
  | "home"
  | "search"
  | "close";

export interface RemoteHelpOverlayProps {
  open?: boolean;
  onClose?: () => void;
  onAction?: (action: RemoteActionId, detail?: { service: string }) => void;
  services?: { id: string; label: string; hint?: string }[];
  defaultServiceId?: string;
  title?: string;
}

const BACK_KEYS = new Set([
  "Escape",
  "Esc",
  "BrowserBack",
  "GoBack",
  "TVBack",
  "Backspace",
]);

const PLAY_PAUSE_KEYS = new Set(["MediaPlayPause", "PlayPause"]);

const DEFAULT_SERVICES = [
  { id: "live", label: "Live TV", hint: "Channel 1" },
  { id: "guide", label: "Guide", hint: "Now / Next" },
  { id: "apps", label: "Apps", hint: "Installed" },
  { id: "recordings", label: "Recordings", hint: "DVR" },
  { id: "settings", label: "Settings", hint: "System" },
];

const DPAD = [
  { id: "up", col: 1, row: 0, glyph: "▲", label: "Up" },
  { id: "left", col: 0, row: 1, glyph: "◀", label: "Left" },
  { id: "ok", col: 1, row: 1, glyph: "OK", label: "OK / Select" },
  { id: "right", col: 2, row: 1, glyph: "▶", label: "Right" },
  { id: "down", col: 1, row: 2, glyph: "▼", label: "Down" },
];

const FUNCTIONS = [
  { id: "back", glyph: "‹", label: "Back", keys: "Esc" },
  { id: "playPause", glyph: "▶❙❙", label: "Play / Pause", keys: "P" },
  { id: "home", glyph: "⌂", label: "Home", keys: "H" },
  { id: "search", glyph: "⌕", label: "Search", keys: "S" },
  { id: "close", glyph: "✕", label: "Close help", keys: "Esc" },
];

type Zone = "dpad" | "functions" | "services";

function useRovingFocus(open: boolean) {
  const refs = useRef(new Map<string, HTMLButtonElement | null>());
  const [zone, setZone] = useState<Zone>("dpad");
  const [cursor, setCursor] = useState(0);
  const restoreRef = useRef<HTMLElement | null>(null);

  const register = useCallback(
    (id: string, el: HTMLButtonElement | null) => {
      if (el) refs.current.set(id, el);
      else refs.current.delete(id);
    },
    []
  );

  const focusCurrent = useCallback(() => {
    const el = refs.current.get(`${zone}:${cursor}`);
    el?.focus({ preventScroll: true });
  }, [zone, cursor]);

  useEffect(() => {
    if (!open) return;
    restoreRef.current = document.activeElement as HTMLElement | null;
    const t = window.setTimeout(() => {
      setZone("dpad");
      setCursor(0);
      focusCurrent();
    }, 0);
    return () => {
      window.clearTimeout(t);
      restoreRef.current?.focus?.({ preventScroll: true });
      restoreRef.current = null;
    };
  }, [open]);

  return { refs, register, zone, setZone, cursor, setCursor, focusCurrent };
}

export default function RemoteHelpOverlay({
  open = true,
  onClose,
  onAction,
  services,
  defaultServiceId,
  title = "Remote control",
}: RemoteHelpOverlayProps) {
  const list = useMemo(
    () => (services && services.length ? services : DEFAULT_SERVICES),
    [services]
  );
  const [activeService, setActiveService] = useState(defaultServiceId ?? list[0].id);
  const { refs, register, zone, setZone, cursor, setCursor, focusCurrent } =
    useRovingFocus(open);

  const move = useCallback(
    (delta: number, length: number) => {
      setCursor((c) => (length ? (c + delta + length) % length : 0));
    },
    []
  );

  const emit = useCallback(
    (action: RemoteActionId, service?: string) => {
      onAction?.(action, service ? { service } : undefined);
    },
    [onAction]
  );

  const close = useCallback(() => onClose?.(), [onClose]);

  const press = useCallback(
    (action: RemoteActionId, serviceId?: string) => {
      if (action === "close" || action === "back") {
        emit("back", serviceId);
        close();
        return;
      }
      if (action === "ok" && serviceId) {
        setActiveService(serviceId);
        emit("ok", serviceId);
        return;
      }
      emit(action, serviceId);
    },
    [close, emit]
  );

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (BACK_KEYS.has(e.key)) {
        e.preventDefault();
        e.stopPropagation();
        press("close");
        return;
      }
      if (PLAY_PAUSE_KEYS.has(e.key)) {
        e.preventDefault();
        emit("playPause");
        return;
      }
      const k = e.key;
      if (k === "ArrowUp" || k === "ArrowDown" || k === "ArrowLeft" || k === "ArrowRight") {
        e.preventDefault();
        if (zone === "dpad") {
          const key =
            k === "ArrowUp" ? "up" : k === "ArrowDown" ? "down" : k === "ArrowLeft" ? "left" : "right";
          press(key);
          return;
        }
        const len = zone === "functions" ? FUNCTIONS.length : list.length;
        if (k === "ArrowRight") move(1, len);
        if (k === "ArrowLeft") move(-1, len);
        if (k === "ArrowDown") {
          setZone(zone === "functions" ? "services" : "functions");
          setCursor(0);
        }
        if (k === "ArrowUp") {
          setZone(zone === "services" ? "functions" : "dpad");
          setCursor(0);
        }
        return;
      }
      if (k === "Enter" || k === " ") {
        const el = document.activeElement as HTMLElement | null;
        if (el?.tagName === "BUTTON") return;
        e.preventDefault();
        if (zone === "dpad") press("ok");
        else if (zone === "functions") press(FUNCTIONS[cursor].id as RemoteActionId);
        else press("ok", list[cursor].id);
        return;
      }
      if (k === "h" || k === "H") return press("home");
      if (k === "s" || k === "S") return press("search");
      if (k === "p" || k === "P") return emit("playPause");
      if (k === "?") {
        e.preventDefault();
        press("close");
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [emit, list, move, open, press, zone, cursor]);

  useEffect(() => {
    if (open) focusCurrent();
  }, [open, cursor, zone, focusCurrent]);

  if (!open) return null;

  return (
    <div className="rmt-overlay" role="presentation" onClick={close}>
      <div
        className="rmt-panel"
        role="dialog"
        aria-modal="true"
        aria-label={`${title} shortcuts`}
        onClick={(e) => e.stopPropagation()}
      >
        <header className="rmt-head">
          <h2 className="rmt-title">{title}</h2>
          <button
            type="button"
            className="rmt-chip rmt-close"
            onClick={() => press("close")}
            aria-label="Close remote help"
          >
            ✕ Close
          </button>
        </header>

        <div className="rmt-body">
          <section className="rmt-section" aria-label="Directional pad">
            <div className="rmt-dpad" role="group">
              {DPAD.map((b, i) => (
                <button
                  key={b.id}
                  type="button"
                  ref={(el) => register(`dpad:${i}`, el)}
                  className={`rmt-dpad-key rmt-dpad-${b.id}`}
                  tabIndex={zone === "dpad" && cursor === i ? 0 : -1}
                  aria-label={b.label}
                  onFocus={() => {
                    setZone("dpad");
                    setCursor(i);
                  }}
                  onClick={() => press(b.id as RemoteActionId)}
                >
                  {b.glyph}
                </button>
              ))}
            </div>
            <ul className="rmt-legend">
              <li>▲▼◀▶ move focus</li>
              <li>OK opens the focused item</li>
            </ul>
          </section>

          <section className="rmt-section" aria-label="Essential buttons">
            <ul className="rmt-row">
              {FUNCTIONS.map((f, i) => (
                <li key={f.id}>
                  <button
                    type="button"
                    ref={(el) => register(`functions:${i}`, el)}
                    className="rmt-key"
                    tabIndex={zone === "functions" && cursor === i ? 0 : -1}
                    aria-label={`${f.label}, shortcut ${f.keys}`}
                    onFocus={() => {
                      setZone("functions");
                      setCursor(i);
                    }}
                    onClick={() => press(f.id as RemoteActionId)}
                  >
                    <span className="rmt-key-glyph" aria-hidden="true">
                      {f.glyph}
                    </span>
                    <span className="rmt-key-label">{f.label}</span>
                    <span className="rmt-key-keys">{f.keys}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>

          <section className="rmt-section" aria-label="Service shortcuts">
            <h3 className="rmt-subhead">Service shortcuts</h3>
            <ul className="rmt-row rmt-row-services">
              {list.map((s, i) => (
                <li key={s.id}>
                  <button
                    type="button"
                    ref={(el) => register(`services:${i}`, el)}
                    className={`rmt-service rmt-service-${i % 5}${
                      activeService === s.id ? " is-active" : ""
                    }`}
                    tabIndex={zone === "services" && cursor === i ? 0 : -1}
                    aria-pressed={activeService === s.id}
                    aria-label={`${s.label}${s.hint ? `, ${s.hint}` : ""}`}
                    onFocus={() => {
                      setZone("services");
                      setCursor(i);
                    }}
                    onClick={() => press("ok", s.id)}
                  >
                    {s.label}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <footer className="rmt-foot">
          <span className="rmt-hint">Press Back or Esc to close</span>
        </footer>
      </div>
    </div>
  );
}
