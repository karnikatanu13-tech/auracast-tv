import { ArrowUpRight, Play } from "lucide-react";
import { type CSSProperties, useEffect, useRef, useState } from "react";
import { navigate } from "../lib/navigate";

const wordmark = ["Y", "O", "U", "T", "U", "B", "E"];

export default function YouTubeSplash() {
  const [entered, setEntered] = useState(false);
  const enteredRef = useRef(false);
  const autoEnterTimerRef = useRef<number | null>(null);
  const navigateTimerRef = useRef<number | null>(null);

  const enter = () => {
    if (enteredRef.current) return;
    enteredRef.current = true;
    setEntered(true);
    if (autoEnterTimerRef.current !== null) window.clearTimeout(autoEnterTimerRef.current);
    navigateTimerRef.current = window.setTimeout(() => navigate("/youtube"), 420);
  };

  useEffect(() => {
    autoEnterTimerRef.current = window.setTimeout(enter, 5200);
    return () => {
      if (autoEnterTimerRef.current !== null) window.clearTimeout(autoEnterTimerRef.current);
      if (navigateTimerRef.current !== null) window.clearTimeout(navigateTimerRef.current);
    };
  }, []);

  return (
    <main className={`yt-intro-splash ${entered ? "is-leaving" : ""}`} onClick={enter}>
      <div className="yt-intro-splash__red-field" />
      <div className="yt-intro-splash__scanline" />
      <div className="yt-intro-splash__topbar">
        <span className="yt-intro-splash__serial">YT–001 / PRANAV</span>
        <span className="yt-intro-splash__edition">A new way to watch</span>
      </div>

      <section className="yt-intro-splash__composition" role="region" aria-label="YouTube by Pranav introduction">
        <div className="yt-intro-splash__side-note">PLAY / PAUSE / REPEAT</div>
        <div className="yt-intro-splash__mark-wrap">
          <div className="yt-intro-splash__play-tile">
            <Play className="yt-intro-splash__play" size={74} fill="currentColor" strokeWidth={1.5} />
            <span className="yt-intro-splash__tile-corner">01</span>
          </div>
          <div className="yt-intro-splash__wordmark" aria-label="YouTube">
            {wordmark.map((letter, index) => <span key={`${letter}-${index}`} style={{ "--yt-letter": index } as CSSProperties}>{letter}</span>)}
          </div>
        </div>
        <div className="yt-intro-splash__signature">
          <span className="yt-intro-splash__signature-rule" />
          <span>by pranav</span>
        </div>
        <p className="yt-intro-splash__manifesto">Everything you want to watch,<br />in one quiet place.</p>
      </section>

      <div className="yt-intro-splash__bottom" aria-label="Enter YouTube TV">
        <span>Press anywhere to enter</span>
        <span className="yt-intro-splash__progress"><i /></span>
        <button type="button" aria-label="Enter YouTube TV" onClick={(event) => { event.stopPropagation(); enter(); }}>
          Enter <ArrowUpRight size={17} />
        </button>
      </div>
    </main>
  );
}
