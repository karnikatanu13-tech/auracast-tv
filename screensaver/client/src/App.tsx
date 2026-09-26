import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { ThemeProvider } from "./contexts/ThemeContext";
import Cinema from "./pages/Cinema";
import Home from "./pages/Home";
import LiveTV from "./pages/LiveTV";
import Next from "./pages/Next";
import TVHome from "./pages/TVHome";
import TvSignIn from "./pages/TvSignIn";
import YouTubeSplash from "./pages/YouTubeSplash";
import YouTubeTV from "./pages/YouTubeTV";

// "/" (and its static alias) is the only splash entry. Every other known route
// is preserved as-is; anything unknown or deep-linked lands on the TV home, so
// the splash can never be reached as a dead end.
const SPLASH_ROUTE = "/";
const TV_HOME_ROUTE = "/next";
const SLIDESHOW_ROUTE = "/screensaver";
// "/" is intentionally absent: it is the splash, resolved before this lookup.
const KNOWN_ROUTES = new Set([
  "/storage",
  "/youtube",
  "/youtube-splash",
  "/livetv",
  "/cinema",
  TV_HOME_ROUTE,
  "/tv-signin",
  SLIDESHOW_ROUTE
]);

function resolveRoute(rawPath: string): string {
  const path = (rawPath || "").trim();
  if (path === SPLASH_ROUTE || path === "/index.html") return SPLASH_ROUTE;
  const normalized = path.replace(/\/+$/, "");
  // "" and all-slash paths ("//", "///") normalize to nothing usable. They are
  // unknown, not splash, so they must fall through to the TV home.
  if (!normalized) return TV_HOME_ROUTE;
  if (KNOWN_ROUTES.has(normalized)) return normalized;
  // /screensaver/* has always been the sign-in surface.
  if (normalized === SLIDESHOW_ROUTE || normalized.startsWith(`${SLIDESHOW_ROUTE}/`)) return SLIDESHOW_ROUTE;
  return TV_HOME_ROUTE;
}

function App() {
  const [currentPath, setCurrentPath] = useState(() => resolveRoute(window.location.pathname));
  const [isSwipingToNext, setIsSwipingToNext] = useState(false);
  const slideshowTimerRef = useRef<number | null>(null);
  const isSwipingToNextRef = useRef(false);

  // Drop leftover splash state before any destination renders, so a swipe-out
  // that is interrupted (Back, an in-app navigate) cannot leave the exiting
  // splash class behind on the page that replaces it.
  const clearSwipe = useCallback(() => {
    if (slideshowTimerRef.current !== null) {
      window.clearTimeout(slideshowTimerRef.current);
      slideshowTimerRef.current = null;
    }
    isSwipingToNextRef.current = false;
    setIsSwipingToNext(false);
  }, []);

  // Single entry point for every route change: popstate, the first-paint deep
  // link, and the splash swipe-out. Nothing navigates by reloading the document.
  const commitRoute = useCallback(
    (rawPath: string) => {
      clearSwipe();
      const resolved = resolveRoute(rawPath);
      // Canonicalize the address bar (replace, not push: no history growth).
      if (resolved !== rawPath) {
        window.history.replaceState(null, "", resolved);
      }
      setCurrentPath(resolved);
    },
    [clearSwipe]
  );

  useEffect(() => {
    const applyRoute = () => commitRoute(window.location.pathname);
    window.addEventListener("popstate", applyRoute);
    // Deep links are resolved on first paint, before anything renders.
    applyRoute();
    return () => {
      window.removeEventListener("popstate", applyRoute);
      if (slideshowTimerRef.current !== null) window.clearTimeout(slideshowTimerRef.current);
    };
  }, [commitRoute]);

  // Project flow: splash (/) -> ambient stage (/screensaver) -> hub (/next).
  // The splash hands off to the stage, never straight to /next, and the handoff
  // is a same-document push so fullscreen and playback survive.
  const goToSlideshow = () => {
    if (isSwipingToNextRef.current) return;
    isSwipingToNextRef.current = true;
    setIsSwipingToNext(true);
    slideshowTimerRef.current = window.setTimeout(() => {
      slideshowTimerRef.current = null;
      window.history.pushState(null, "", SLIDESHOW_ROUTE);
      commitRoute(SLIDESHOW_ROUTE);
    }, 750);
  };

  const frame = (page: ReactNode) => (
    <ThemeProvider defaultTheme="dark">
      <div className="tv-scale-frame">{page}</div>
    </ThemeProvider>
  );

  const path = currentPath;

  if (path === SPLASH_ROUTE) {
    return frame(
      <div className={`splash-stage${isSwipingToNext ? " is-exiting" : ""}`}>
        <Home onGoNext={goToSlideshow} />
      </div>
    );
  }

  switch (path) {
    case "/youtube-splash":
      return frame(<YouTubeSplash />);
    case "/livetv":
      return frame(<LiveTV />);
    case "/cinema":
      return frame(<Cinema />);
    case "/youtube":
      return frame(<YouTubeTV />);
    case "/storage":
      return frame(<Next />);
    case SLIDESHOW_ROUTE:
      return frame(<TvSignIn />);
    case "/tv-signin":
    case TV_HOME_ROUTE:
      return frame(<TVHome />);
    default:
      // resolveRoute() only yields a route handled above, but a path that ever
      // slipped through still gets the TV home — never the splash.
      return frame(<TVHome />);
  }
}

export default App;
