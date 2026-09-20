import { useEffect, useState } from "react";
import { ThemeProvider } from "./contexts/ThemeContext";
import Home from "./pages/Home";
import Next from "./pages/Next";
import TVHome from "./pages/TVHome";
import TvSignIn from "./pages/TvSignIn";
import YouTubeTV from "./pages/YouTubeTV";

function App() {
  const [currentPath, setCurrentPath] = useState(() => window.location.pathname);
  const [isSwipingToNext, setIsSwipingToNext] = useState(false);

  useEffect(() => {
    const onPopState = () => setCurrentPath(window.location.pathname);
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const goToNextPage = () => {
    if (isSwipingToNext) return;
    setIsSwipingToNext(true);
    window.setTimeout(() => {
      window.history.pushState(null, "", "/next");
      setCurrentPath("/next");
      setIsSwipingToNext(false);
    }, 750);
  };

  const path = currentPath;
  const isStorage = path === "/storage" || path.endsWith("/storage");
  const isYouTube = path === "/youtube" || path === "/youtube/" || path === "/yt" || path === "/yt/" || path.startsWith("/youtube") || path.startsWith("/yt");
  const isTvHome = path === "/next" || path === "/next/" || path === "/tv-signin" || path === "/tv-signin/";
  const isScreensaver = path === "/screensaver" || path === "/screensaver/" || path.startsWith("/screensaver/");

  if (isYouTube) return <ThemeProvider defaultTheme="dark"><YouTubeTV /></ThemeProvider>;
  if (isStorage) return <ThemeProvider defaultTheme="dark"><Next /></ThemeProvider>;
  if (isScreensaver) return <ThemeProvider defaultTheme="dark"><TvSignIn /></ThemeProvider>;
  if (isTvHome) return <ThemeProvider defaultTheme="dark"><TVHome /></ThemeProvider>;

  return (
    <ThemeProvider defaultTheme="dark">
      <div style={{ position: "relative", width: "100vw", height: "100vh", overflow: "hidden" }}>
        <TvSignIn />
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
          <Home onGoNext={goToNextPage} />
        </div>
      </div>
    </ThemeProvider>
  );
}

export default App;
