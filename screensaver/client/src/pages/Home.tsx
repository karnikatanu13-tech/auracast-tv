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
    const revealTimer = window.setTimeout(() => setComplete(true), 1200);
    const autoExitTimer = window.setTimeout(handleNext, 2000);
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
    </main>
  );
}
