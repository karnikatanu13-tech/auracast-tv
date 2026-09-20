import { useEffect, useState } from "react";
import { ThemeProvider } from "./contexts/ThemeContext";
import Home from "./pages/Home";
import Next from "./pages/Next";
import TvSignIn from "./pages/TvSignIn";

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
    setTimeout(() => {
      window.history.pushState(null, "", "/next");
      setCurrentPath("/next");
      setIsSwipingToNext(false);
    }, 750);
  };

  const path = currentPath;
  const isStorage = path === "/storage" || path.endsWith("/storage");
  const isTvSignIn =
    path === "/next" ||
    path === "/next/" ||
    path === "/tv-signin" ||
    path === "/tv-signin/" ||
    path.endsWith("/next") ||
    path.endsWith("/tv-signin") ||
    path === "/screensaver" ||
    path === "/screensaver/" ||
    path.startsWith("/screensaver");

  if (isStorage) {
    return (
      <ThemeProvider defaultTheme="dark">
        <Next />
      </ThemeProvider>
    );
  }

  // Detect if running inside TV iframe overlay
  let isEmbedded = false;
  try {
    isEmbedded = window.self !== window.top;
  } catch {
    isEmbedded = true;
  }

  if (isTvSignIn) {
    return (
      <ThemeProvider defaultTheme="dark">
        {isEmbedded ? (
          <TvSignIn />
        ) : (
          <div style={{ position: "relative", width: "100vw", height: "100vh", overflow: "hidden", background: "#06090e" }}>
            {/* TV home screen mounted underneath so swiping up seamlessly reveals home.html */}
            <iframe
              src="/home.html"
              style={{
                position: "absolute",
                inset: 0,
                width: "100vw",
                height: "100vh",
                border: "none",
                zIndex: 1,
              }}
              title="Home"
            />
            <div style={{ position: "absolute", inset: 0, zIndex: 10 }}>
              <TvSignIn />
            </div>
          </div>
        )}
      </ThemeProvider>
    );
  }

  // Root splash view with swipe-up curtain transition into /next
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
