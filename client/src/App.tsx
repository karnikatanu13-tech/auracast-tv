import { ThemeProvider } from "./contexts/ThemeContext";
import Home from "./pages/Home";
import Next from "./pages/Next";
import TVHome from "./pages/TVHome";
import YouTubeTV from "./pages/YouTubeTV";

function App() {
  const path = window.location.pathname;
  const isStorage = path === "/storage";
  const isTvSignIn = path === "/next" || path === "/tv-signin";
  const isYouTube = path === "/youtube";

  return (
    <ThemeProvider defaultTheme="dark">
      {isStorage ? <Next /> : isYouTube ? <YouTubeTV /> : isTvSignIn ? <TVHome /> : <Home />}
    </ThemeProvider>
  );
}

export default App;
