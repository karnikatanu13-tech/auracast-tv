// PROJECT RULE: every AuraCast page opens in fullscreen.
// Called once from main.tsx — covers /, /next, /youtube, /screensaver.
// Browsers only grant fullscreen after a user gesture, so try immediately
// (installed apps / TV WebViews) and arm one-time gesture listeners otherwise.
export function enforceFullscreen() {
  if (typeof document === "undefined" || typeof window === "undefined") return;

  const tryEnter = () => {
    try {
      if (document.fullscreenElement) return;
      const el = document.documentElement as HTMLElement & {
        webkitRequestFullscreen?: (opts?: object) => Promise<void> | void;
        msRequestFullscreen?: () => Promise<void> | void;
      };
      const req = el.requestFullscreen || el.webkitRequestFullscreen || el.msRequestFullscreen;
      if (typeof req === "function") {
        const p = req.call(el, { navigationUI: "hide" });
        if (p && typeof (p as Promise<void>).catch === "function") {
          (p as Promise<void>).catch(() => {});
        }
      }
    } catch {
      // Denied before first gesture — gesture listeners below retry.
    }
  };

  const onFirstGesture = () => {
    tryEnter();
    window.removeEventListener("pointerdown", onFirstGesture);
    window.removeEventListener("keydown", onFirstGesture);
    window.removeEventListener("touchend", onFirstGesture);
  };

  tryEnter();
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", tryEnter, { once: true });
  }
  window.addEventListener("pointerdown", onFirstGesture);
  window.addEventListener("keydown", onFirstGesture);
  window.addEventListener("touchend", onFirstGesture);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) tryEnter();
  });
}
