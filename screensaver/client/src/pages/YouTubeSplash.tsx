import { useEffect, useRef, useState, type CSSProperties } from "react";
import { navigate } from "../lib/navigate";

// Branded interstitial between /next and /youtube: a beat of YouTube
// identity before the feed. Auto-continues with a swipe-up page
// transition; tap to skip instantly. SPA navigation throughout,
// so fullscreen is never dropped.
export default function YouTubeSplash() {
  const doneRef = useRef(false);
  const [leaving, setLeaving] = useState(false);

  const go = () => {
    if (doneRef.current) return;
    doneRef.current = true;
    setLeaving(true); // swipe-up page transition
    window.setTimeout(() => navigate("/youtube"), 480);
  };

  useEffect(() => {
    const timer = window.setTimeout(go, 2200);
    window.addEventListener("pointerdown", go);
    window.addEventListener("keydown", go);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("pointerdown", go);
      window.removeEventListener("keydown", go);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <main
      className="yt-splash"
      onClick={go}
      style={{
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 18,
        background: "#0b0b0d",
        color: "#fff",
        cursor: "pointer",
        userSelect: "none",
        transition: "transform 480ms cubic-bezier(0.16, 1, 0.3, 1), opacity 480ms cubic-bezier(0.16, 1, 0.3, 1)",
        transform: leaving ? "translate3d(0, -100%, 0)" : "translate3d(0, 0, 0)",
        opacity: leaving ? 0.92 : 1
      }}
      aria-label="Opening YouTube"
    >
      <div className="yt-splash-rise" style={{ display: "flex", alignItems: "center", gap: 14 }}>
        <span
          style={{
            display: "grid",
            placeItems: "center",
            width: 76,
            height: 54,
            borderRadius: 14,
            background: "#ff0033"
          }}
        >
          <svg width="26" height="26" viewBox="0 0 24 24" fill="#fff">
            <polygon points="6 3 20 12 6 21 6 3" />
          </svg>
        </span>
        <span style={{ fontSize: 44, fontWeight: 800, letterSpacing: -1 }}>YouTube</span>
      </div>
      {/* Credit in the default splash's signature style: staggered
          blur-rise letters with a soft red glow pulse on the wrapper */}
      <div
        className="yt-credit-glow"
        aria-label="by Pranav"
        style={{ fontSize: 24, fontWeight: 700, letterSpacing: 8, color: "rgba(255,255,255,.85)" }}
      >
        {"BY PRANAV".split("").map((ch, i) => (
          <span
            key={i}
            className="yt-credit-letter"
            style={{ "--letter-index": i, whiteSpace: ch === " " ? "pre" : undefined } as CSSProperties}
          >
            {ch}
          </span>
        ))}
      </div>
      <div
        className="yt-splash-bar"
        style={{
          width: 220,
          height: 4,
          borderRadius: 999,
          background: "rgba(255,255,255,.15)",
          overflow: "hidden"
        }}
      >
        <div
          style={{
            height: "100%",
            width: "40%",
            borderRadius: 999,
            background: "#ff0033",
            animation: "yt-splash-slide 1.1s ease-in-out infinite"
          }}
        />
      </div>
      <p className="yt-splash-rise" style={{ color: "rgba(255,255,255,.55)", fontSize: 14, animationDelay: ".4s" }}>
        Loading your feed… tap anywhere to skip
      </p>
      <style>{`@keyframes yt-splash-slide {
        0% { transform: translateX(-110%); }
        100% { transform: translateX(560%); }
      }
      @keyframes yt-splash-rise {
        from { opacity: 0; transform: translateY(14px); }
        to { opacity: 1; transform: translateY(0); }
      }
      .yt-splash-rise {
        opacity: 0;
        animation: yt-splash-rise .6s ease-out forwards;
      }
      .yt-credit-letter {
        display: inline-block;
        opacity: 0;
        transform: translateY(26px) scale(.9);
        filter: blur(12px);
        animation: yt-credit-letter 800ms cubic-bezier(0.16, 1, 0.3, 1) forwards;
        animation-delay: calc(350ms + (var(--letter-index) * 110ms));
      }
      @keyframes yt-credit-letter {
        0% { opacity: 0; transform: translateY(26px) scale(.9); filter: blur(12px); }
        65% { opacity: 1; transform: translateY(-3px) scale(1.03); filter: blur(0); }
        100% { opacity: 1; transform: translateY(0) scale(1); filter: blur(0); }
      }
      .yt-credit-glow {
        animation: yt-credit-glow 2.4s ease-in-out 1.4s infinite;
      }
      @keyframes yt-credit-glow {
        0%, 100% { text-shadow: 0 0 14px rgba(255, 0, 51, 0); }
        50% { text-shadow: 0 0 26px rgba(255, 0, 51, .8); }
      }`}</style>
    </main>
  );
}
