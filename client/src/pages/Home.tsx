import { ArrowUpRight } from "lucide-react";
import { type CSSProperties, useEffect, useState } from "react";

const letters = ["p", "r", "a", "n", "a", "v"];

export default function Home() {
  const [complete, setComplete] = useState(false);

  useEffect(() => {
    const revealTimer = window.setTimeout(() => setComplete(true), 3000);
    const redirectTimer = window.setTimeout(() => window.location.assign("/next"), 3000);
    return () => {
      window.clearTimeout(revealTimer);
      window.clearTimeout(redirectTimer);
    };
  }, []);

  return (
    <main className={`splash-screen ${complete ? "is-complete" : ""}`}>
      <div className="splash-noise" />
      <div className="splash-grid" />
      <section className="splash-center" aria-label="pranav splash screen">
        <div className="signal-ring ring-back" />
        <div className="signal-ring ring-front" />
        <div className="signal-core"><span /></div>
        <div className="wordmark-wrap">
          <h1 aria-label="pranav">
            {letters.map((letter, index) => (
              <span className="letter" style={{ "--letter-index": index } as CSSProperties} key={`${letter}-${index}`}>
                {letter}
              </span>
            ))}
            <span className="title-dot">.</span>
          </h1>
          <button className="enter-button" type="button" onClick={() => window.location.assign("/next")}>
            <span>Enter</span>
            <ArrowUpRight size={15} />
          </button>
        </div>
      </section>
    </main>
  );
}
