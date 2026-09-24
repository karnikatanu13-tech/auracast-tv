import { useEffect, useRef, useState } from "react";
import { ThemeProvider } from "./contexts/ThemeContext";
import Cinema from "./pages/Cinema";
import Home from "./pages/Home";
import LiveTV from "./pages/LiveTV";
import Next from "./pages/Next";
import TVHome from "./pages/TVHome";
import TvSignIn from "./pages/TvSignIn";
import YouTubeSplash from "./pages/YouTubeSplash";
import YouTubeTV from "./pages/YouTubeTV";

function App() {
  const [currentPath, setCurrentPath] = useState(() => window.location.pathname);
  const [isSwipingToNext, setIsSwipingToNext] = useState(false);
  const slideshowTimerRef = useRef<number | null>(null);
  const isSwipingToNextRef = useRef(false);

  useEffect(() => {
    const onPopState = () => {
      if (slideshowTimerRef.current !== null) {
        window.clearTimeout(slideshowTimerRef.current);
        slideshowTimerRef.current = null;
      }
      isSwipingToNextRef.current = false;
      setIsSwipingToNext(false);
      setCurrentPath(window.location.pathname);
    };
    window.addEventListener("popstate", onPopState);
    return () => {
      window.removeEventListener("popstate", onPopState);
      if (slideshowTimerRef.current !== null) window.clearTimeout(slideshowTimerRef.current);
    };
  }, []);

  // Project flow: splash (/) -> slideshow (/screensaver) -> hub (/next).
  // The splash hands off to the slideshow stage, never straight to /next.
  const goToSlideshow = () => {
    if (isSwipingToNextRef.current) return;
    isSwipingToNextRef.current = true;
    setIsSwipingToNext(true);
    slideshowTimerRef.current = window.setTimeout(() => {
      slideshowTimerRef.current = null;
      window.history.pushState(null, "", "/screensaver");
      setCurrentPath("/screensaver");
      isSwipingToNextRef.current = false;
      setIsSwipingToNext(false);
    }, 750);
  };

  const path = currentPath;
  const isStorage = path === "/storage" || path.endsWith("/storage");
  const isYouTube = path === "/youtube" || path === "/youtube/";
  const isYouTubeSplash = path === "/youtube-splash" || path === "/youtube-splash/";
  const isLiveTv = path === "/livetv" || path === "/livetv/";
  const isCinema = path === "/cinema" || path === "/cinema/";
  const isTvHome = path === "/next" || path === "/next/" || path === "/tv-signin" || path === "/tv-signin/";
  const isScreensaver = path === "/screensaver" || path === "/screensaver/" || path.startsWith("/screensaver/");

  if (isYouTubeSplash) return <ThemeProvider defaultTheme="dark"><div className="tv-scale-frame"><YouTubeSplash /></div></ThemeProvider>;
  if (isLiveTv) return <ThemeProvider defaultTheme="dark"><div className="tv-scale-frame"><LiveTV /></div></ThemeProvider>;
  if (isCinema) return <ThemeProvider defaultTheme="dark"><div className="tv-scale-frame"><Cinema /></div></ThemeProvider>;
  if (isYouTube) return <ThemeProvider defaultTheme="dark"><div className="tv-scale-frame"><YouTubeTV /></div></ThemeProvider>;
  if (isStorage) return <ThemeProvider defaultTheme="dark"><div className="tv-scale-frame"><Next /></div></ThemeProvider>;
  if (isScreensaver) return <ThemeProvider defaultTheme="dark"><div className="tv-scale-frame"><TvSignIn /></div></ThemeProvider>;
  if (isTvHome) return <ThemeProvider defaultTheme="dark"><div className="tv-scale-frame"><TVHome /></div></ThemeProvider>;

  // Default route is the splash page (Home). The slideshow lives behind it
  // only as a swipe-out backdrop; the real stage is /screensaver.
  return (
    <ThemeProvider defaultTheme="dark">
      <div className="tv-scale-frame">
         <div style={{ position: "relative", width: "100%", height: "100%", overflow: "hidden", background: "#000" }}>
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
        </div>
      </div>
    </ThemeProvider>
  );
}

export default App;
