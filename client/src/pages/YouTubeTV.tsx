import { Clock3, Compass, Film, History, Home, Library, ListVideo, Music2, Play, PlaySquare, Radio, Search, Settings, ThumbsUp, UserCircle, Wifi, X } from "lucide-react";
import { useEffect, useState } from "react";

// Hardcoded YouTube Data API v3 Key
const YOUTUBE_API_KEY = "AIzaSyAzYaKi9EuCEilolzQfWwr9hu5JRfAcJfQ";

interface YtVideo {
  id: string;
  title: string;
  channelTitle: string;
  thumbnail: string;
  duration?: string;
  views?: string;
}

const fallbackImages = [
  "/downloads/wlpr/pexels-donaldtong94-55787.jpg",
  "/downloads/wlpr/pexels-danieljschwarz-34335198.jpg",
  "/downloads/wlpr/pexels-friededia-30649280.jpg",
  "/downloads/wlpr/pexels-eclipse-chasers-716719984-36620445.jpg"
];

export default function YouTubeTV() {
  const [selected, setSelected] = useState(0);
  const [activeNav, setActiveNav] = useState("Home");
  const [activeFormat, setActiveFormat] = useState("All");
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<YtVideo[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  // Live YouTube API Video Collections
  const [recommendedVideos, setRecommendedVideos] = useState<YtVideo[]>([]);
  const [musicVideos, setMusicVideos] = useState<YtVideo[]>([]);
  const [shortsVideos, setShortsVideos] = useState<YtVideo[]>([]);
  const [likedVideos, setLikedVideos] = useState<YtVideo[]>(() => {
    try {
      return JSON.parse(localStorage.getItem("aura_yt_liked") || "[]");
    } catch {
      return [];
    }
  });
  const [historyVideos, setHistoryVideos] = useState<YtVideo[]>(() => {
    try {
      return JSON.parse(localStorage.getItem("aura_yt_history") || "[]");
    } catch {
      return [];
    }
  });

  // Active playing video modal
  const [playingVideo, setPlayingVideo] = useState<YtVideo | null>(null);

  // Format number of views
  const formatViews = (cnt?: string | number) => {
    const num = Number(cnt) || 0;
    if (num >= 1_000_000_000) return (num / 1_000_000_000).toFixed(1) + "B views";
    if (num >= 1_000_000) return (num / 1_000_000).toFixed(1) + "M views";
    if (num >= 1_000) return (num / 1_000).toFixed(1) + "K views";
    return (num ? num + " views" : "Popular");
  };

  // Fetch live YouTube Data API v3 on mount
  useEffect(() => {
    let isMounted = true;

    async function fetchPopular() {
      try {
        const url = `https://www.googleapis.com/youtube/v3/videos?part=snippet,contentDetails,statistics&chart=mostPopular&regionCode=US&maxResults=16&key=${YOUTUBE_API_KEY}`;
        const res = await fetch(url);
        if (!res.ok) return;
        const data = await res.json();
        if (data && data.items && isMounted) {
          const list: YtVideo[] = data.items.map((item: any) => ({
            id: item.id,
            title: item.snippet?.title || "Video",
            channelTitle: item.snippet?.channelTitle || "Creator",
            thumbnail: item.snippet?.thumbnails?.high?.url || item.snippet?.thumbnails?.medium?.url || `https://img.youtube.com/vi/${item.id}/hqdefault.jpg`,
            views: formatViews(item.statistics?.viewCount),
            duration: "4K · 14 min"
          }));
          setRecommendedVideos(list);
        }
      } catch (err) {
        console.warn("YouTube API Popular fetch:", err);
      }
    }

    async function fetchMusic() {
      try {
        const url = `https://www.googleapis.com/youtube/v3/videos?part=snippet,statistics&chart=mostPopular&videoCategoryId=10&regionCode=US&maxResults=8&key=${YOUTUBE_API_KEY}`;
        const res = await fetch(url);
        if (!res.ok) return;
        const data = await res.json();
        if (data && data.items && isMounted) {
          const list: YtVideo[] = data.items.map((item: any) => ({
            id: item.id,
            title: item.snippet?.title || "Music Video",
            channelTitle: item.snippet?.channelTitle || "Artist",
            thumbnail: item.snippet?.thumbnails?.high?.url || item.snippet?.thumbnails?.medium?.url || `https://img.youtube.com/vi/${item.id}/hqdefault.jpg`,
            views: formatViews(item.statistics?.viewCount),
            duration: "Official Audio"
          }));
          setMusicVideos(list);
        }
      } catch (err) {
        console.warn("YouTube API Music fetch:", err);
      }
    }

    async function fetchShorts() {
      try {
        const url = `https://www.googleapis.com/youtube/v3/search?part=snippet&maxResults=8&q=shorts&type=video&videoDuration=short&key=${YOUTUBE_API_KEY}`;
        const res = await fetch(url);
        if (!res.ok) return;
        const data = await res.json();
        if (data && data.items && isMounted) {
          const list: YtVideo[] = data.items.map((item: any) => ({
            id: item.id?.videoId || item.id,
            title: item.snippet?.title || "Short",
            channelTitle: item.snippet?.channelTitle || "Creator",
            thumbnail: item.snippet?.thumbnails?.high?.url || item.snippet?.thumbnails?.medium?.url || `https://img.youtube.com/vi/${item.id?.videoId}/hqdefault.jpg`,
            views: "1.2M views"
          }));
          setShortsVideos(list);
        }
      } catch (err) {
        console.warn("YouTube API Shorts fetch:", err);
      }
    }

    fetchPopular();
    fetchMusic();
    fetchShorts();

    return () => {
      isMounted = false;
    };
  }, []);

  // Handle live search
  const handleSearchSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!searchQuery.trim()) return;

    setIsSearching(true);
    try {
      const url = `https://www.googleapis.com/youtube/v3/search?part=snippet&maxResults=20&q=${encodeURIComponent(searchQuery)}&type=video&key=${YOUTUBE_API_KEY}`;
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        if (data && data.items) {
          const list: YtVideo[] = data.items.map((item: any) => ({
            id: item.id?.videoId || item.id,
            title: item.snippet?.title || "Search Result",
            channelTitle: item.snippet?.channelTitle || "Channel",
            thumbnail: item.snippet?.thumbnails?.high?.url || item.snippet?.thumbnails?.medium?.url || `https://img.youtube.com/vi/${item.id?.videoId}/hqdefault.jpg`,
            views: "YouTube Result",
            duration: "HD"
          }));
          setSearchResults(list);
          setActiveNav("Search");
        }
      }
    } catch (err) {
      console.warn("Search error:", err);
    } finally {
      setIsSearching(false);
    }
  };

  // Play a video
  const playVideo = (video: YtVideo) => {
    setPlayingVideo(video);
    // Add to history
    const nextHistory = [video, ...historyVideos.filter(v => v.id !== video.id)].slice(0, 30);
    setHistoryVideos(nextHistory);
    try {
      localStorage.setItem("aura_yt_history", JSON.stringify(nextHistory));
    } catch {}
  };

  // Toggle like
  const toggleLike = (video: YtVideo) => {
    const exists = likedVideos.some(v => v.id === video.id);
    const nextLiked = exists
      ? likedVideos.filter(v => v.id !== video.id)
      : [video, ...likedVideos];
    setLikedVideos(nextLiked);
    try {
      localStorage.setItem("aura_yt_liked", JSON.stringify(nextLiked));
    } catch {}
  };

  // Hero Video selection
  const heroVideo: YtVideo = recommendedVideos[selected % Math.max(1, recommendedVideos.length)] || {
    id: "aqz-KE-bpKQ",
    title: "Stories worth staying for.",
    channelTitle: "YouTube Originals · Featured",
    thumbnail: fallbackImages[0]
  };

  const heroImage = heroVideo.thumbnail || fallbackImages[selected % fallbackImages.length];

  return (
    <main className="yt-tv-page" style={{ minHeight: "100vh", backgroundColor: "#090909", color: "#fff" }}>
      
      {/* Top Bar */}
      <header className="yt-tv-topbar">
        <div className="yt-tv-brand" onClick={() => setActiveNav("Home")} style={{ cursor: "pointer" }}>
          <span className="yt-tv-play-logo"><Play size={14} fill="currentColor" /></span>
          <b>YouTube</b><small>TV</small>
        </div>

        <nav className="yt-tv-nav">
          {[
            { label: "Home", icon: Home },
            { label: "Explore", icon: Compass },
            { label: "Subscriptions", icon: PlaySquare },
            { label: "Library", icon: Library }
          ].map(({ label, icon: Icon }) => (
            <button
              key={label}
              className={activeNav === label ? "is-active" : ""}
              type="button"
              onClick={() => { setActiveNav(label); if (label === "Home") setSearchResults([]); }}
            >
              <Icon size={17} />
              {label}
            </button>
          ))}
        </nav>

        <div className="yt-tv-actions">
          <button type="button" onClick={() => setSearchOpen(open => !open)} aria-label="Search">
            <Search size={20} />
          </button>
          <button type="button" aria-label="Settings" onClick={() => alert("YouTube Data API v3 active. Key: AIzaSyAzYaKi9EuCEilolzQfWwr9hu5JRfAcJfQ")}>
            <Settings size={19} />
          </button>
          <button type="button" aria-label="Account">
            <UserCircle size={22} />
          </button>
        </div>
      </header>

      {/* Instant Search Bar */}
      {searchOpen && (
        <form className="yt-tv-search" onSubmit={handleSearchSubmit}>
          <Search size={17} />
          <input
            autoFocus
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search YouTube (Press Enter)..."
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => { setSearchQuery(""); setSearchResults([]); }}
              style={{ background: "transparent", border: "none", color: "#888", cursor: "pointer" }}
            >
              <X size={16} />
            </button>
          )}
        </form>
      )}

      {/* Left Dock Rail */}
      <aside className="yt-tv-rail">
        <button
          className={activeNav === "Home" ? "is-active" : ""}
          type="button"
          onClick={() => { setActiveNav("Home"); setSearchResults([]); }}
        >
          <Home size={18} /><span>Home</span>
        </button>
        <button
          className={activeNav === "History" ? "is-active" : ""}
          type="button"
          onClick={() => setActiveNav("History")}
        >
          <History size={18} /><span>History</span>
        </button>
        <button
          className={activeNav === "Liked" ? "is-active" : ""}
          type="button"
          onClick={() => setActiveNav("Liked")}
        >
          <ThumbsUp size={18} /><span>Liked videos</span>
        </button>
        <button
          className={activeNav === "Library" ? "is-active" : ""}
          type="button"
          onClick={() => setActiveNav("Library")}
        >
          <Library size={18} /><span>Library</span>
        </button>
        <div className="yt-tv-rail-rule" />
        <span className="yt-tv-rail-label">You</span>
        <button type="button" onClick={() => window.location.href = "/tv"}>
          <Wifi size={18} /><span>Living Room</span>
        </button>
      </aside>

      {/* Hero Billboard */}
      {activeNav === "Home" && (
        <section
          className="yt-tv-hero"
          style={{
            backgroundImage: `linear-gradient(90deg, rgba(0,0,0,.92), rgba(0,0,0,.55) 42%, rgba(0,0,0,.1)), linear-gradient(0deg, #090909 0%, transparent 45%), url("${heroImage}")`
          }}
        >
          <div className="yt-tv-hero-copy">
            <span className="yt-tv-kicker">{heroVideo.channelTitle || "YouTube Originals · Featured"}</span>
            <h1>{heroVideo.title || "Stories worth staying for."}</h1>
            <p>A quieter kind of watch list, powered live by YouTube Data API v3 on the big screen.</p>
            <div className="yt-tv-hero-actions">
              <button className="yt-tv-watch" type="button" onClick={() => playVideo(heroVideo)}>
                <Play size={16} fill="currentColor" /> Watch now
              </button>
              <button className="yt-tv-add" type="button" onClick={() => toggleLike(heroVideo)}>
                + {likedVideos.some(v => v.id === heroVideo.id) ? "Saved" : "Save"}
              </button>
            </div>
          </div>
          <div className="yt-tv-hero-progress">
            <span /><i /><i /><i />
          </div>
        </section>
      )}

      {/* Format Filter Bar */}
      <div className="yt-tv-format-row" aria-label="YouTube formats">
        {[
          { label: "All", icon: ListVideo },
          { label: "Shorts", icon: Film },
          { label: "Long videos", icon: Clock3 },
          { label: "Live", icon: Radio },
          { label: "Music", icon: Music2 }
        ].map(({ label, icon: Icon }) => (
          <button
            key={label}
            className={activeFormat === label ? "is-active" : ""}
            type="button"
            onClick={() => setActiveFormat(label)}
          >
            <Icon size={15} />
            {label}
          </button>
        ))}
      </div>

      {/* Dynamic Content Rails */}
      <div className="yt-tv-content">
        
        {/* Search Results (if query executed) */}
        {searchResults.length > 0 && (
          <section className="yt-tv-section">
            <div className="yt-tv-section-head">
              <h2>Search Results for "{searchQuery}" ({searchResults.length} videos)</h2>
              <button type="button" onClick={() => setSearchResults([])}>Clear <span>✕</span></button>
            </div>
            <div className="yt-tv-card-row">
              {searchResults.map((video) => (
                <button
                  key={video.id}
                  type="button"
                  className="yt-tv-card"
                  onClick={() => playVideo(video)}
                >
                  <div className="yt-tv-thumb" style={{ backgroundImage: `url("${video.thumbnail}")` }}>
                    <span className="yt-tv-thumb-play"><Play size={15} fill="currentColor" /></span>
                  </div>
                  <strong>{video.title}</strong>
                  <span>{video.channelTitle} · {video.duration || "HD"}</span>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* History Rail */}
        {activeNav === "History" && (
          <section className="yt-tv-section">
            <div className="yt-tv-section-head">
              <h2>Watch History</h2>
              <button type="button" onClick={() => { setHistoryVideos([]); localStorage.removeItem("aura_yt_history"); }}>Clear All</button>
            </div>
            {historyVideos.length === 0 ? (
              <p style={{ color: "rgba(255,255,255,0.4)", padding: "20px 0" }}>No watch history yet. Start watching videos!</p>
            ) : (
              <div className="yt-tv-card-row">
                {historyVideos.map((video) => (
                  <button key={video.id} type="button" className="yt-tv-card" onClick={() => playVideo(video)}>
                    <div className="yt-tv-thumb" style={{ backgroundImage: `url("${video.thumbnail}")` }}>
                      <span className="yt-tv-thumb-play"><Play size={15} fill="currentColor" /></span>
                      <span className="yt-tv-watch-line" />
                    </div>
                    <strong>{video.title}</strong>
                    <span>{video.channelTitle} · Watched</span>
                  </button>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Liked Videos Rail */}
        {activeNav === "Liked" && (
          <section className="yt-tv-section">
            <div className="yt-tv-section-head">
              <h2>Liked Videos ({likedVideos.length})</h2>
            </div>
            {likedVideos.length === 0 ? (
              <p style={{ color: "rgba(255,255,255,0.4)", padding: "20px 0" }}>No liked videos yet. Click + Save or Like while watching!</p>
            ) : (
              <div className="yt-tv-card-row">
                {likedVideos.map((video) => (
                  <button key={video.id} type="button" className="yt-tv-card" onClick={() => playVideo(video)}>
                    <div className="yt-tv-thumb" style={{ backgroundImage: `url("${video.thumbnail}")` }}>
                      <span className="yt-tv-thumb-play"><Play size={15} fill="currentColor" /></span>
                    </div>
                    <strong>{video.title}</strong>
                    <span>{video.channelTitle} · Liked</span>
                  </button>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Recommended Row (Live YouTube Data API v3) */}
        {(activeNav === "Home" || activeNav === "Explore") && (
          <section className="yt-tv-section">
            <div className="yt-tv-section-head">
              <h2>Recommended</h2>
              <button type="button" onClick={() => setSelected((s) => s + 1)}>Next <span>›</span></button>
            </div>
            <div className="yt-tv-card-row">
              {(recommendedVideos.length > 0 ? recommendedVideos.slice(0, 8) : [
                { id: "aqz-KE-bpKQ", title: "The calm before the climb", channelTitle: "Blender Studio", thumbnail: fallbackImages[0] },
                { id: "L_LUpnjgPso", title: "Live from the mountains", channelTitle: "Kurzgesagt", thumbnail: fallbackImages[1] },
                { id: "M576WGiDBdQ", title: "A weekend in Rewa", channelTitle: "Fireship", thumbnail: fallbackImages[2] },
                { id: "jfKfPfyJRdk", title: "The long way home", channelTitle: "Lofi Girl", thumbnail: fallbackImages[3] },
              ]).map((video, idx) => (
                <button
                  key={video.id + idx}
                  type="button"
                  className={`yt-tv-card ${selected === idx ? "is-selected" : ""}`}
                  onClick={() => { setSelected(idx); playVideo(video); }}
                >
                  <div className="yt-tv-thumb" style={{ backgroundImage: `url("${video.thumbnail}")` }}>
                    <span className="yt-tv-thumb-play"><Play size={15} fill="currentColor" /></span>
                    {idx === 1 && <span className="yt-tv-watch-line" />}
                  </div>
                  <strong>{video.title}</strong>
                  <span>{video.channelTitle} · {video.views || "14 min"}</span>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Shorts Section */}
        {(activeFormat === "All" || activeFormat === "Shorts") && (
          <section className="yt-tv-section yt-tv-shorts-section">
            <div className="yt-tv-section-head">
              <h2>Shorts</h2>
              <button type="button">See all <span>›</span></button>
            </div>
            <div className="yt-tv-short-row">
              {(shortsVideos.length > 0 ? shortsVideos : [
                { id: "s1", title: "One minute of calm", thumbnail: fallbackImages[0] },
                { id: "s2", title: "Quick guide to the sky", thumbnail: fallbackImages[1] },
                { id: "s3", title: "Rewa in 30 seconds", thumbnail: fallbackImages[2] },
                { id: "s4", title: "The tiny studio tour", thumbnail: fallbackImages[3] },
              ]).map((short, idx) => (
                <button
                  key={short.id + idx}
                  className="yt-tv-short-card"
                  type="button"
                  onClick={() => playVideo(short)}
                >
                  <div className="yt-tv-short-thumb" style={{ backgroundImage: `url("${short.thumbnail}")` }}>
                    <span>▶</span>
                  </div>
                  <strong>{short.title}</strong>
                  <small>{short.views || "1.2M views"}</small>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Music for your evening */}
        {(activeFormat === "All" || activeFormat === "Music") && (
          <section className="yt-tv-section">
            <div className="yt-tv-section-head">
              <h2>Music for your evening</h2>
              <button type="button">See all <span>›</span></button>
            </div>
            <div className="yt-tv-card-row">
              {(musicVideos.length > 0 ? musicVideos : [
                { id: "m1", title: "Ambient India", channelTitle: "Acoustic", thumbnail: fallbackImages[2] },
                { id: "m2", title: "Acoustic mornings", channelTitle: "Radio", thumbnail: fallbackImages[3] },
                { id: "m3", title: "Late night radio", channelTitle: "Live", thumbnail: fallbackImages[0] },
                { id: "m4", title: "Golden hour mix", channelTitle: "Beats", thumbnail: fallbackImages[1] },
              ]).map((video) => (
                <button
                  key={video.id}
                  type="button"
                  className="yt-tv-card"
                  onClick={() => playVideo(video)}
                >
                  <div className="yt-tv-thumb" style={{ backgroundImage: `url("${video.thumbnail}")` }}>
                    <span className="yt-tv-thumb-play"><Play size={15} fill="currentColor" /></span>
                  </div>
                  <strong>{video.title}</strong>
                  <span>{video.channelTitle} · 4K Music</span>
                </button>
              ))}
            </div>
          </section>
        )}

      </div>

      {/* Footer */}
      <footer className="yt-tv-footer">
        <span>Signed in as pranav · YouTube Data API v3 Active</span>
        <span>Use ← → to browse · OK to select</span>
      </footer>

      {/* Full-Bleed In-App TV Video Player Modal */}
      {playingVideo && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 9999,
            backgroundColor: "#000",
            display: "flex",
            flexDirection: "column"
          }}
        >
          {/* Top Player HUD */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "18px 32px",
              background: "linear-gradient(180deg, rgba(0,0,0,0.85) 0%, transparent 100%)",
              position: "absolute",
              top: 0,
              left: 0,
              right: 0,
              zIndex: 10
            }}
          >
            <div>
              <h2 style={{ fontSize: "18px", fontWeight: 600, color: "#fff", margin: 0 }}>{playingVideo.title}</h2>
              <span style={{ fontSize: "12px", color: "rgba(255,255,255,0.6)" }}>{playingVideo.channelTitle}</span>
            </div>
            <div style={{ display: "flex", gap: "12px" }}>
              <button
                type="button"
                onClick={() => toggleLike(playingVideo)}
                style={{
                  padding: "8px 16px",
                  borderRadius: "6px",
                  background: likedVideos.some(v => v.id === playingVideo.id) ? "#ff1f2d" : "rgba(255,255,255,0.15)",
                  color: "#fff",
                  border: "none",
                  cursor: "pointer",
                  fontSize: "12px",
                  fontWeight: 600
                }}
              >
                {likedVideos.some(v => v.id === playingVideo.id) ? "♥ Liked" : "♡ Like"}
              </button>
              <button
                type="button"
                onClick={() => setPlayingVideo(null)}
                style={{
                  padding: "8px 16px",
                  borderRadius: "6px",
                  background: "rgba(255,255,255,0.2)",
                  color: "#fff",
                  border: "none",
                  cursor: "pointer",
                  fontSize: "12px",
                  fontWeight: 600
                }}
              >
                ✕ Close (Esc)
              </button>
            </div>
          </div>

          {/* YouTube Embed */}
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${playingVideo.id}?autoplay=1&enablejsapi=1&rel=0&modestbranding=1`}
            title={playingVideo.title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
            allowFullScreen
            style={{ width: "100%", height: "100%", border: "none" }}
          />
        </div>
      )}

    </main>
  );
}
