import { ArrowUpRight } from "lucide-react";
import { type CSSProperties, useEffect, useState } from "react";

const letters = ["p", "r", "a", "n", "a", "v"];

interface HomeProps {
  onGoNext?: () => void;
}

export default function Home({ onGoNext }: HomeProps) {
  const [complete, setComplete] = useState(false);

  const handleNext = () => {
    if (onGoNext) {
      onGoNext();
    } else {
      window.location.assign("/next");
    }
  };

  useEffect(() => {
    const revealTimer = window.setTimeout(() => setComplete(true), 3000);
    const redirectTimer = window.setTimeout(() => handleNext(), 3800);
    return () => {
      window.clearTimeout(revealTimer);
      window.clearTimeout(redirectTimer);
    };
  }, []);

  return (
    <main
      className={`splash-screen ${complete ? "is-complete" : ""}`}
      onClick={handleNext}
      style={{ cursor: "pointer", userSelect: "none" }}
    >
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
          <button
            className="enter-button"
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleNext();
            }}
          >
            <span>Enter</span>
            <ArrowUpRight size={15} />
          </button>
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
        <span>Click anywhere to swipe up</span>
      </div>
    </main>
  );
}
