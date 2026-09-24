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
    const autoExitTimer = window.setTimeout(handleNext, 5000);
    return () => {
      window.clearTimeout(revealTimer);
      window.clearTimeout(autoExitTimer);
    };
  }, [handleNext]);

  return (
    <main
      className={`splash-screen ${complete ? "is-complete" : ""}`}
      role="button"
      tabIndex={0}
      aria-label="Pranav splash screen"
      aria-describedby="splash-exit-hint"
      onClick={handleNext}
      onKeyDown={handleKeyDown}
      style={{ position: "absolute", inset: 0, width: "100%", height: "100%", minHeight: 0, cursor: "pointer", userSelect: "none" }}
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
          <div className="splash-prompt" aria-hidden="true">
            Tap anywhere to continue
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
        <span id="splash-exit-hint">Tap anywhere to continue</span>
      </div>
    </main>
  );
}
