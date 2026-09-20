import { useEffect, useState } from "react";
import { ThemeProvider } from "./contexts/ThemeContext";
import { enforceFullscreen } from "./lib/fullscreen";
import Home from "./pages/Home";
import Next from "./pages/Next";
import TVHome from "./pages/TVHome";
import TvSignIn from "./pages/TvSignIn";
import YouTubeSplash from "./pages/YouTubeSplash";
import YouTubeTV from "./pages/YouTubeTV";

// One-tap way back to fullscreen on any route. Shows only while windowed
// (e.g. after a cross-app full reload, which always exits fullscreen).
function FullscreenButton() {
  const [isFs, setIsFs] = useState<boolean>(
    () => typeof document !== "undefined" && !!document.fullscreenElement
  );
  useEffect(() => {
    const onChange = () => setIsFs(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);
  if (isFs) return null;
  return (
    <button
      type="button"
      aria-label="Enter fullscreen"
      onClick={() => enforceFullscreen()}
      style={{
        position: "fixed", right: 18, bottom: 18, zIndex: 99999,
        width: 52, height: 52, borderRadius: "50%",
        border: "1px solid rgba(255,255,255,.25)",
        background: "rgba(0,0,0,.55)", color: "#fff",
        fontSize: 22, cursor: "pointer"
      }}
    >
      ⛶
    </button>
  );
}

function App() {
  const [currentPath, setCurrentPath] = useState(() => window.location.pathname);
  const [isSwipingToNext, setIsSwipingToNext] = useState(false);

  useEffect(() => {
    const onPopState = () => setCurrentPath(window.location.pathname);
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  // Project flow: splash (/) -> slideshow (/screensaver) -> hub (/next).
  // The splash hands off to the slideshow stage, never straight to /next.
  const goToSlideshow = () => {
    if (isSwipingToNext) return;
    setIsSwipingToNext(true);
    window.setTimeout(() => {
      window.history.pushState(null, "", "/screensaver");
      setCurrentPath("/screensaver");
      setIsSwipingToNext(false);
    }, 750);
  };

  const path = currentPath;
  const isStorage = path === "/storage" || path.endsWith("/storage");
  const isYouTube = path === "/youtube" || path === "/youtube/";
  const isYouTubeSplash = path === "/youtube-splash" || path === "/youtube-splash/";
  const isTvHome = path === "/next" || path === "/next/" || path === "/tv-signin" || path === "/tv-signin/";
  const isScreensaver = path === "/screensaver" || path === "/screensaver/" || path.startsWith("/screensaver/");

  if (isYouTubeSplash) return <ThemeProvider defaultTheme="dark"><YouTubeSplash /><FullscreenButton /></ThemeProvider>;
  if (isYouTube) return <ThemeProvider defaultTheme="dark"><YouTubeTV /><FullscreenButton /></ThemeProvider>;
  if (isStorage) return <ThemeProvider defaultTheme="dark"><Next /><FullscreenButton /></ThemeProvider>;
  if (isScreensaver) return <ThemeProvider defaultTheme="dark"><TvSignIn /><FullscreenButton /></ThemeProvider>;
  if (isTvHome) return <ThemeProvider defaultTheme="dark"><TVHome /><FullscreenButton /></ThemeProvider>;

  // Default route is the splash page (Home). The slideshow lives behind it
  // only as a swipe-out backdrop; the real stage is /screensaver.
  return (
    <ThemeProvider defaultTheme="dark">
      <div style={{ position: "relative", width: "100vw", height: "100vh", overflow: "hidden", background: "#000" }}>
        <div
          style={{
            position: "absolute",
            inset: 0,
            zIndex: 50,
            transition: "transform 750ms cubic-bezier(0.16, 1, 0.3, 1), opacity 750ms cubic-bezier(0.16, 1, 0.3, 1)",
            transform: isSwipingToNext ? "translate3d(0, -100%, 0)" : "translate3d(0, 0, 0)",
            opacity: isSwipingToNext ? 0.95 : 1,
            pointerEvents: isSwipingToNext ? "none" : "auto",
          }}
        >
          <Home onGoNext={goToSlideshow} />
        </div>
        <FullscreenButton />
      </div>
    </ThemeProvider>
  );
}

export default App;
