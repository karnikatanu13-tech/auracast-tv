import { ThemeProvider } from "./contexts/ThemeContext";
import Home from "./pages/Home";
import Next from "./pages/Next";
import TvSignIn from "./pages/TvSignIn";

function App() {
  const path = window.location.pathname;
  const isStorage = path === "/storage";
  const isTvSignIn = path === "/next" || path === "/tv-signin";

  return (
    <ThemeProvider defaultTheme="dark">
      {isStorage ? <Next /> : isTvSignIn ? <TvSignIn /> : <Home />}
    </ThemeProvider>
  );
}

export default App;
