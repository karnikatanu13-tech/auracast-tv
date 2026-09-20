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

/**
 * One-tap way back to fullscreen, for pages reached via full reload
 * (cross-app jumps always exit fullscreen — browsers require a gesture
 * to re-enter). The button only shows while windowed; it hides itself
 * in fullscreen so TV UIs stay clean.
 */
export function mountFullscreenButton() {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;
  if (document.getElementById('aura-fs-btn')) return;

  const btn = document.createElement('button');
  btn.id = 'aura-fs-btn';
  btn.type = 'button';
  btn.setAttribute('aria-label', 'Enter fullscreen');
  btn.textContent = '⛶';
  btn.style.cssText = [
    'position:fixed', 'right:18px', 'bottom:18px', 'z-index:99999',
    'width:52px', 'height:52px', 'border-radius:50%',
    'border:1px solid rgba(255,255,255,.25)',
    'background:rgba(0,0,0,.55)', 'color:#fff', 'font-size:22px',
    'cursor:pointer', 'display:none'
  ].join(';');

  const sync = () => {
    btn.style.display = document.fullscreenElement ? 'none' : 'block';
  };

  btn.addEventListener('click', () => {
    enforceFullscreen();
    window.setTimeout(sync, 300);
  });
  document.addEventListener('fullscreenchange', sync);
  document.addEventListener('DOMContentLoaded', sync, { once: true });
  (document.body || document.documentElement).appendChild(btn);
  sync();
}
