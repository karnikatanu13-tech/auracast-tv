import { ArrowUpRight, Play } from "lucide-react";
import { useEffect, useState } from "react";

const quote = "A screen is not a destination. It is a doorway to somewhere worth staying.";

export default function YouTubeSplash() {
  const [ready, setReady] = useState(false);

  const enterYouTube = () => {
    window.location.assign("/youtube");
  };

  useEffect(() => {
    const revealTimer = window.setTimeout(() => setReady(true), 450);
    const redirectTimer = window.setTimeout(enterYouTube, 5200);
    return () => {
      window.clearTimeout(revealTimer);
      window.clearTimeout(redirectTimer);
    };
  }, []);

  return (
    <main className={`youtube-splash ${ready ? "is-ready" : ""}`} onClick={enterYouTube}>
      <div className="youtube-splash-orbit orbit-one" />
      <div className="youtube-splash-orbit orbit-two" />
      <div className="youtube-splash-grain" />
      <div className="youtube-splash-topline">
        <span className="youtube-splash-logo"><Play size={13} fill="currentColor" /></span>
        <span>YouTube TV</span>
        <span className="youtube-splash-index">01 / 01</span>
      </div>

      <section className="youtube-splash-content" aria-label="YouTube splash screen">
        <div className="youtube-splash-kicker"><span /> Curated for the big screen</div>
        <h1>Watch what<br /><em>moves</em> you.</h1>
        <blockquote>“{quote}”</blockquote>
        <p className="youtube-splash-byline">— Pranav</p>
        <button className="youtube-splash-enter" type="button" onClick={(event) => { event.stopPropagation(); enterYouTube(); }}>
          <span className="youtube-splash-enter-icon"><Play size={15} fill="currentColor" /></span>
          <span>Enter YouTube TV</span>
          <ArrowUpRight size={17} />
        </button>
      </section>

      <div className="youtube-splash-footer">
        <span>Personalized. Live. Yours.</span>
        <span className="youtube-splash-progress"><i /></span>
        <span>Entering in 5 seconds</span>
      </div>
    </main>
  );
}
