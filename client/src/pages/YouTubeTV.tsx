import { Clock3, Compass, Film, History, Home, Library, ListVideo, Music2, Play, PlaySquare, Radio, Search, Settings, ThumbsUp, UserCircle, Wifi } from "lucide-react";
import { useState } from "react";

const images = [
  "/manus-storage/aravind-sreekumar-nair-PrDG8d9_C_c-unsplash_f4a84302.jpg",
  "/manus-storage/pexels-danieljschwarz-34335198_49e99c7f.jpg",
  "/manus-storage/pexels-donaldtong94-55787_1f50dfca.jpg",
  "/manus-storage/pexels-friededia-30649280_9f46636f.jpg",
];

const sections = [
  { title: "Recommended", items: ["The calm before the climb", "Live from the mountains", "A weekend in Rewa", "The long way home"] },
  { title: "Continue watching", items: ["Night drive through the clouds", "Field notes: quiet places", "Open water sessions", "Sunday light"] },
  { title: "Music for your evening", items: ["Ambient India", "Acoustic mornings", "Late night radio", "Golden hour mix"] },
];

const extraSections = [
  { title: "Long videos", items: ["The complete mountain story", "A city built around water", "Inside a quiet studio", "The road beyond Rewa"] },
  { title: "Watch later", items: ["Saved for the weekend", "The art of slowing down", "Live from the valley", "A better kind of morning"] },
];

export default function YouTubeTV() {
  const [selected, setSelected] = useState(0);
  const [activeNav, setActiveNav] = useState("Home");
  const [activeFormat, setActiveFormat] = useState("All");
  const [searchOpen, setSearchOpen] = useState(false);
  const heroImage = images[selected % images.length];
  return (
    <main className="yt-tv-page">
      <header className="yt-tv-topbar">
        <div className="yt-tv-brand"><span className="yt-tv-play-logo"><Play size={14} fill="currentColor" /></span><b>YouTube</b><small>TV</small></div>
        <nav className="yt-tv-nav">{[{ label: "Home", icon: Home }, { label: "Explore", icon: Compass }, { label: "Subscriptions", icon: PlaySquare }, { label: "Library", icon: Library }].map(({ label, icon: Icon }) => <button key={label} className={activeNav === label ? "is-active" : ""} type="button" onClick={() => setActiveNav(label)}><Icon size={17} />{label}</button>)}</nav>
        <div className="yt-tv-actions"><button type="button" onClick={() => setSearchOpen((open) => !open)} aria-label="Search"><Search size={20} /></button><button type="button" aria-label="Settings"><Settings size={19} /></button><button type="button" aria-label="Account"><UserCircle size={22} /></button></div>
      </header>
      {searchOpen && <div className="yt-tv-search"><Search size={17} /><input autoFocus placeholder="Search YouTube" /></div>}
      <aside className="yt-tv-rail"><button className="is-active" type="button"><Home size={18} /><span>Home</span></button><button type="button"><History size={18} /><span>History</span></button><button type="button"><ThumbsUp size={18} /><span>Liked videos</span></button><button type="button"><Library size={18} /><span>Library</span></button><div className="yt-tv-rail-rule" /><span className="yt-tv-rail-label">You</span><button type="button"><Wifi size={18} /><span>Living Room</span></button></aside>
      <section className="yt-tv-hero" style={{ backgroundImage: `linear-gradient(90deg, rgba(0,0,0,.9), rgba(0,0,0,.48) 42%, rgba(0,0,0,.06)), linear-gradient(0deg, #090909 0%, transparent 42%), url("${heroImage}")` }}>
        <div className="yt-tv-hero-copy"><span className="yt-tv-kicker">YouTube Originals · Featured</span><h1>Stories worth<br />staying for.</h1><p>A quieter kind of watch list, built for the big screen.</p><div className="yt-tv-hero-actions"><button className="yt-tv-watch" type="button"><Play size={16} fill="currentColor" /> Watch now</button><button className="yt-tv-add" type="button">+ Save</button></div></div>
        <div className="yt-tv-hero-progress"><span /><i /><i /><i /></div>
      </section>
      <div className="yt-tv-format-row" aria-label="YouTube formats">{[{ label: "All", icon: ListVideo }, { label: "Shorts", icon: Film }, { label: "Long videos", icon: Clock3 }, { label: "Live", icon: Radio }, { label: "Music", icon: Music2 }].map(({ label, icon: Icon }) => <button key={label} className={activeFormat === label ? "is-active" : ""} type="button" onClick={() => setActiveFormat(label)}><Icon size={15} />{label}</button>)}</div>
      <div className="yt-tv-content">{sections.map((section, sectionIndex) => <section className="yt-tv-section" key={section.title}><div className="yt-tv-section-head"><h2>{section.title}</h2><button type="button">See all <span>›</span></button></div><div className="yt-tv-card-row">{section.items.map((title, cardIndex) => { const imageIndex = (sectionIndex + cardIndex) % images.length; return <button key={title} type="button" className={`yt-tv-card ${selected === imageIndex ? "is-selected" : ""}`} onClick={() => setSelected(imageIndex)}><div className="yt-tv-thumb" style={{ backgroundImage: `url("${images[imageIndex]}")` }}><span className="yt-tv-thumb-play"><Play size={15} fill="currentColor" /></span>{sectionIndex === 1 && <span className="yt-tv-watch-line" />}</div><strong>{title}</strong><span>YouTube · 4K · 12 min</span></button>; })}</div></section>)}
        <section className="yt-tv-section yt-tv-shorts-section"><div className="yt-tv-section-head"><h2>Shorts</h2><button type="button">See all <span>›</span></button></div><div className="yt-tv-short-row">{["One minute of calm", "Quick guide to the sky", "Rewa in 30 seconds", "The tiny studio tour"].map((title, index) => <button key={title} className="yt-tv-short-card" type="button" onClick={() => setSelected(index)}><div className="yt-tv-short-thumb" style={{ backgroundImage: `url("${images[index]}")` }}><span>▶</span></div><strong>{title}</strong><small>1.2M views</small></button>)}</div></section>
        {extraSections.map((section, sectionIndex) => <section className="yt-tv-section" key={section.title}><div className="yt-tv-section-head"><h2>{section.title}</h2><button type="button">See all <span>›</span></button></div><div className="yt-tv-card-row">{section.items.map((title, cardIndex) => { const imageIndex = (sectionIndex + cardIndex + 2) % images.length; return <button key={title} type="button" className="yt-tv-card" onClick={() => setSelected(imageIndex)}><div className="yt-tv-thumb" style={{ backgroundImage: `url("${images[imageIndex]}")` }}><span className="yt-tv-thumb-play"><Play size={15} fill="currentColor" /></span></div><strong>{title}</strong><span>YouTube · 4K · 28 min</span></button>; })}</div></section>)}
      </div>
      <footer className="yt-tv-footer"><span>Signed in as pranav</span><span>Use ← → to browse · OK to select</span></footer>
    </main>
  );
}
