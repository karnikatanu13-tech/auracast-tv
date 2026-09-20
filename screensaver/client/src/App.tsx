import { ThemeProvider } from "./contexts/ThemeContext";
import Home from "./pages/Home";
import Next from "./pages/Next";
import TvSignIn from "./pages/TvSignIn";

function App() {
  const path = window.location.pathname;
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

  return (
    <ThemeProvider defaultTheme="dark">
      {isStorage ? <Next /> : isTvSignIn ? <TvSignIn /> : <Home />}
    </ThemeProvider>
  );
}

export default App;
