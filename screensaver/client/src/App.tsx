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

  return (
    <ThemeProvider defaultTheme="dark">
      <div className="tv-scale-frame">
        <div className={`splash-stage${isSwipingToNext ? " is-exiting" : ""}`}>
          <Home onGoNext={goToSlideshow} />
        </div>
      </div>
    </ThemeProvider>
  );
}

export default App;
