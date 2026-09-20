// SPA navigation for screensaver routes (/, /next, /youtube, /screensaver...).
// Unlike location.assign, this does NOT reload the document — so fullscreen,
// playback state and memory survive in-app moves. Use ONLY for same-app
// routes; cross-app jumps (classic TV apps) still need a full load.
export function navigate(path: string) {
  if (typeof window === "undefined") return;
  if (window.location.pathname === path) return;
  window.history.pushState(null, "", path);
  window.dispatchEvent(new PopStateEvent("popstate"));
}
