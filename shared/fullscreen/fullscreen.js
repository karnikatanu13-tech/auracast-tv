/**
 * PROJECT RULE: every AuraCast page opens in fullscreen.
 *
 * Import + call `enforceFullscreen()` once from each page entry
 * (apps/tv, apps/controller, apps/youtube, screensaver client).
 *
 * Browsers only grant fullscreen after a user gesture, so this tries
 * immediately (works in installed apps / TV WebViews) and otherwise arms
 * one-time listeners that enter fullscreen on the first interaction.
 * It also re-enters when the tab becomes visible again.
 */

export function enforceFullscreen() {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;

  const tryEnter = () => {
    try {
      if (document.fullscreenElement) return;
      const el = document.documentElement;
      const req =
        el.requestFullscreen ||
        el.webkitRequestFullscreen ||
        el.msRequestFullscreen;
      if (typeof req === 'function') {
        const p = req.call(el, { navigationUI: 'hide' });
        if (p && typeof p.catch === 'function') p.catch(() => {});
      }
    } catch {
      // Fullscreen denied (no gesture yet) — gesture listeners below retry.
    }
  };

  const onFirstGesture = () => {
    tryEnter();
    window.removeEventListener('pointerdown', onFirstGesture);
    window.removeEventListener('keydown', onFirstGesture);
    window.removeEventListener('touchend', onFirstGesture);
  };

  tryEnter();
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', tryEnter, { once: true });
  }
  window.addEventListener('pointerdown', onFirstGesture);
  window.addEventListener('keydown', onFirstGesture);
  window.addEventListener('touchend', onFirstGesture);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) tryEnter();
  });
}
