import { ArrowUpRight, Play } from "lucide-react";
import { type CSSProperties, useEffect, useState } from "react";

const logoLetters = ["Y", "o", "u", "T", "u", "b", "e"];

export default function YouTubeSplash() {
  const [ready, setReady] = useState(false);

  const enterYouTube = () => window.location.assign("/youtube");

  useEffect(() => {
    const revealTimer = window.setTimeout(() => setReady(true), 180);
    const redirectTimer = window.setTimeout(enterYouTube, 4600);
    return () => {
      window.clearTimeout(revealTimer);
      window.clearTimeout(redirectTimer);
    };
  }, []);

  return (
    <main className={`youtube-splash youtube-logo-splash ${ready ? "is-ready" : ""}`} onClick={enterYouTube}>
      <div className="youtube-splash-grain" />
      <div className="youtube-logo-halo halo-one" />
      <div className="youtube-logo-halo halo-two" />
      <div className="youtube-splash-topline">
        <span className="youtube-splash-logo"><Play size={13} fill="currentColor" /></span>
        <span>TV / 01</span>
        <span className="youtube-splash-index">AURA CAST</span>
      </div>

      <section className="youtube-logo-stage" aria-label="YouTube by pranav splash screen">
        <div className="youtube-big-mark">
          <span className="youtube-big-mark-shape"><Play size={clampIconSize()} fill="currentColor" /></span>
          <span className="youtube-big-mark-wordmark">
            {logoLetters.map((letter, index) => <i key={`${letter}-${index}`} style={{ "--logo-index": index } as CSSProperties}>{letter}</i>)}
          </span>
        </div>
        <div className="youtube-by-pranav"><span /> by pranav <span /></div>
        <p className="youtube-logo-caption">Your screen. Your next watch.</p>
        <button className="youtube-splash-enter youtube-logo-enter" type="button" onClick={(event) => { event.stopPropagation(); enterYouTube(); }}>
          <span>Enter YouTube TV</span><ArrowUpRight size={16} />
        </button>
      </section>

      <div className="youtube-splash-footer youtube-logo-footer">
        <span>Loading your viewing room</span>
        <span className="youtube-splash-progress"><i /></span>
        <span>Tap to enter</span>
      </div>
    </main>
  );
}

function clampIconSize() {
  return typeof window !== "undefined" && window.innerWidth < 600 ? 27 : 42;
}
