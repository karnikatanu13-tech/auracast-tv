import { ArrowUpRight } from "lucide-react";
import { type CSSProperties, useCallback, useEffect, useRef, useState } from "react";

const letters = ["p", "r", "a", "n", "a", "v"];

interface HomeProps {
  onGoNext?: () => void;
}

export default function Home({ onGoNext }: HomeProps) {
  const [complete, setComplete] = useState(false);
  const isNavigatingRef = useRef(false);

  const handleNext = useCallback(() => {
    if (isNavigatingRef.current) return;
    isNavigatingRef.current = true;
    if (onGoNext) {
      onGoNext();
    } else {
      window.location.assign("/next");
    }
  }, [onGoNext]);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      handleNext();
    }
  };

  useEffect(() => {
    const revealTimer = window.setTimeout(() => setComplete(true), 3000);
    return () => window.clearTimeout(revealTimer);
  }, []);

  return (
    <main
      className={`splash-screen ${complete ? "is-complete" : ""}`}
      role="button"
      tabIndex={0}
      aria-label="Enter the pranav slideshow"
      aria-describedby="splash-exit-hint"
      onClick={handleNext}
      onKeyDown={handleKeyDown}
      style={{ cursor: "pointer", userSelect: "none" }}
    >
      <div className="splash-noise" style={{ position: "absolute" }} />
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
          <div className="enter-button" aria-hidden="true">
            <span>Enter</span>
            <ArrowUpRight size={15} />
          </div>
        </div>
      </section>
      <div
        style={{
          position: "absolute",
          bottom: "32px",
          left: "50%",
          transform: "translateX(-50%)",
          color: "rgba(255,255,255,0.45)",
          fontSize: "12px",
          letterSpacing: "0.12em",
          textTransform: "uppercase",
          display: "flex",
          alignItems: "center",
          gap: "8px",
          pointerEvents: "none",
        }}
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="18 15 12 9 6 15" />
        </svg>
        <span id="splash-exit-hint">Press Enter or tap anywhere to continue</span>
      </div>
    </main>
  );
}
