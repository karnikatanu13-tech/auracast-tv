import { Home, Volume2, VolumeX } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { castMedia, castSupported } from "../lib/cast";
import { navigate } from "../lib/navigate";
import { YOUTUBE_API_KEY } from "../lib/ytApi";
import {
  ENG_PLAYLIST_URL,
  HIN_PLAYLIST_URL,
  ProbeStatus,
  TvChannel,
  TvLang,
  categoryOrder,
  loadStatuses,
  parseM3U,
  probeChannel,
  saveStatuses
} from "../lib/m3u";

// ---- Premium 24/7 streams: direct video-ID embeds (verified live,
// embeddable 2026-09-21) + channel avatar logos. live_stream?channel=
// embeds show "Video unavailable" when a channel runs multiple concurrent
// lives, so we never use them — video IDs are the reliable path. ----
interface PremiumChannel {
  name: string;
  caption: string;
  channelId: string;
  videoId: string;
  logo: string;
}
// Forever-live 24/7 streams across categories. Playback uses direct
// video IDs (the proven player path); resolved per click, cached 1h.
interface ForeverChannel {
  name: string;
  category: string;
  query: string;
  match: string;
}
// Forever-live 24/7 streams across categories. Playback uses direct
// video IDs (the proven player path). Major TV networks live in PREMIUM
// above; seeds cover the rest so no channel appears twice.
const FOREVER_SEEDS: ForeverChannel[] = [
  { name: "Sansad TV", category: "News", query: "Sansad TV live", match: "Sansad" },
  { name: "News24", category: "News", query: "News24 live Hindi", match: "News 24" },
  { name: "NDTV Profit", category: "News", query: "NDTV Profit live", match: "NDTV Profit" }
];
const FOREVER_FALLBACK: Record<string, string> = {
  "Sansad TV": "JO7CTaWAmGk",
  "News24": "w_xuR0w8L18",
  "NDTV Profit": "voeHuntCi-I"
};
// Premium 24/7 TV networks: direct video-ID embeds (verified live +
// embeddable, no age restriction 2026-09-21) + channel avatar logos.
// Aaj Tak / India TV / Zee News / WION / CNN were dropped: their embeds
// render white/"unavailable" in-browser (India TV's stream is age-gated,
// the rest block embedding on the live event despite the API flag).
const PREMIUM: PremiumChannel[] = [
  { name: "DD News", caption: "Public broadcaster · 24/7", channelId: "UCKwucPzHZ7zCUIf7If-Wo1g", videoId: "qD6GkaU2lD0", logo: "https://yt3.ggpht.com/boJiw31wL-Q7F24kbNug_a7Jr433SUKG32Qg6Saq9b48bCDj5Zlj2wo9cRx3oZ0vCr3L7A_rgw=s240-c-k-c0x00ffffff-no-rj" },
  { name: "DD Bharati", caption: "Culture · 24/7", channelId: "UCIAnlTV3O9NYWMI-DwYZaWg", videoId: "wpb77nl38HA", logo: "https://yt3.ggpht.com/zFmvbU_75k6sKT8AmuBMM1odUq6XvKMN7z9OBCg_-7DQe60k_k_-7k6Y47FBrfR_LlUv22ukbA=s240-c-k-c0x00ffffff-no-rj" },
  { name: "ABP News", caption: "Hindi news · 24/7", channelId: "UCRWFSbif-RFENbBrSiez1DA", videoId: "nyd-xznCpJc", logo: "https://yt3.ggpht.com/cs6p1LSNJDQLhs9abvm8Sc_NT_SG5_6mHQo9ML2CtyIwOcHSDB48W4Apqjrg-LWMXRCXkv4Ai0U=s240-c-k-c0x00ffffff-no-rj" },
  { name: "Republic TV", caption: "Hindi/English news · 24/7", channelId: "UCwqusr8YDwM-3mEYTDeJHzw", videoId: "kGu0WE66mqc", logo: "https://yt3.ggpht.com/FrAieGazV-tntIEPk5M9HbnKOSaWr1UKGBucScJyiHlLNBNQq4H41yWFGCKUDMptraHC0NP7UvA=s240-c-k-c0x00ffffff-no-rj" },
  { name: "NDTV India", caption: "Hindi news · 24/7", channelId: "UC9CYT9gSNLevX5ey2_6CK0Q", videoId: "MN8p-Vrn6G0", logo: "https://yt3.ggpht.com/95hhgeU4bzgeSppmif-8A8jveJThMdHMwpx04an-TGYounr7CaViWIOqL4zbT4F0a_Si2bqH=s240-c-k-c0x00ffffff-no-rj" },
  { name: "Times Now", caption: "English news · 24/7", channelId: "UC6RJ7-PaXg6TIH2BzZfTV7w", videoId: "T4RBDI9oO48", logo: "https://yt3.ggpht.com/tbt86hlboNiJbdDEbSzJAPxcs8f_NGc9PjowG_nv932vS1TM_o1hKpQBQKlhpVDe-wg9NJFWsg=s240-c-k-c0x00ffffff-no-rj" },
  { name: "TV9 Bharatvarsh", caption: "Hindi news · 24/7", channelId: "UCOutOIcn_oho8pyVN3Ng-Pg", videoId: "nSpwwcHVp80", logo: "https://yt3.ggpht.com/F57JVOMEllFYGTb4-JrupgCdIXyET4r5JbWOcDdyDd8K4HUxadP_fgwqRshQj32Ifjso_8gnqVA=s240-c-k-c0x00ffffff-no-rj" },
  { name: "News24 Sports", caption: "Live sports · Hindi 24/7", channelId: "UCPckg9pijh0KjJm4X0Xhviw", videoId: "-CrtT6PF18k", logo: "https://yt3.ggpht.com/4_7PIaX8PBWc0xI5_yi8-X9Cm8vJPrH3n9Jqi1zi-tdfEiWRgLmb7pc_7HiBKAptkKoSpE7J=s240-c-k-c0x00ffffff-no-rj" },
  { name: "Super Why", caption: "WildBrain kids · English 24/7", channelId: "UCbxK6jzYms1iMkU9Kwvl0sA", videoId: "-Ss5bcx4_GI", logo: "https://yt3.ggpht.com/pnoaf-07-5-GViIuVWD3ZxvxcR1-ThCHd_H698ERhXQxz6BpjbLuqMVFcZ8801MNpt_nLbC2CA=s240-c-k-c0x00ffffff-no-rj" },
  { name: "Ishtar Music", caption: "Non-stop Bollywood · 24/7", channelId: "UCWi_65E_L8tQZ34C6wVAlpQ", videoId: "kSUNvHbcDBk", logo: "https://yt3.ggpht.com/_2stKAroIlWX3mlvvTTtrUhZHkgK9GaIlJNsBTsces6EhFTvFN9Hqt5kNJZW_FHyDBIz3JJA4g=s240-c-k-c0x00ffffff-no-rj" },
  { name: "Aastha", caption: "Aarti & bhakti · 24/7", channelId: "UCK3KOEZFoYihB_8m6czg1kQ", videoId: "CH-Zuo-u3tc", logo: "https://yt3.ggpht.com/-1pzm5LB6bGQlLE0NhvY04ImYSRdI-NOy6QclAY4lHau6oCVWHuy0WueyVtHSotzFjGpkKk1=s240-c-k-c0x00ffffff-no-rj" },
  { name: "Hare Krishna TV", caption: "ISKCON live · 24/7", channelId: "UCZ8S3qwowiFztAQBRTawWfA", videoId: "SXALgikY3NM", logo: "https://yt3.ggpht.com/nOjL9QPuOKRkhWEB3AvVWgKsGBPOh8ss3Ey_0Rw1DrjIb3mL5CR22svZZkyI30MdZyPNUdrg=s240-c-k-c0x00ffffff-no-rj" },
  { name: "Tips Official", caption: "Hindi evergreen · 24/7", channelId: "UCJrDMFOdv1I2k8n9oK_V21w", videoId: "ZQoso0CoB_o", logo: "https://yt3.ggpht.com/zSQrmF-U4JwDv9QalTMOuEEWjGDjM9LvNgahKGGks6WKhe6XEOFf2C4ErQ-1-J9o2wFrHtIw5A=s240-c-k-c0x00ffffff-no-rj" },
  { name: "T-Series", caption: "Forever Bollywood hits · 24/7", channelId: "UCq-Fj5jknLsUf-MWSy4_brA", videoId: "aIXV_HoK608", logo: "https://yt3.ggpht.com/VunTf0NzCeboiPjbesBdnQuxaF3Lja7UGRbBGQAWRJgMSTj9TTLO3pS1X9qPOJGCNnmPrXeY=s240-c-k-c0x00ffffff-no-rj" },
  { name: "Bollywood Melodies", caption: "90s love songs · 24/7", channelId: "UC9mHdvaR0msqacTXgdxyCRw", videoId: "eueA1LGhqlk", logo: "https://yt3.ggpht.com/VkskRAqvckhKayJGEiBosFsRKQ4YyhAbrWuD1VKjxdPsHgNnii7IvvHk5-gaybXebq-gC9--Qg=s240-c-k-c0x00ffffff-no-rj" },
  { name: "Bollywood Gaane", caption: "Sadabahar jukebox · 24/7", channelId: "UCBs6vHPbfJnNBDrgqswRxug", videoId: "s7VpigNCbQE", logo: "https://yt3.ggpht.com/CJ3EwtRjfftuVNUsiWxAYoSB0IjuYuMnCT0aoka5eyrrrD2mJg4UjXXzE5-hWlq6et79lHO9Zg=s240-c-k-c0x00ffffff-no-rj" }
];

declare global {
  interface Window {
    Hls?: any;
  }
}

const STATUS_META: Record<ProbeStatus, { color: string; label: string }> = {
  untested: { color: "#8a8a8a", label: "Untested" },
  checking: { color: "#b5b5b5", label: "Checking…" },
  playable: { color: "#35d07f", label: "Playable" },
  blocked: { color: "#ffb020", label: "Blocked" },
  dead: { color: "#ff525d", label: "Can't play" }
};

const LIST_CACHE_PREFIX = "aura_iptv_list_v2_";

// hin.m3u carries English + regional feeds (Pix, MENA/APAC variants,
// Cinemalu, Russia/Middle-East editions) — never show them as Hindi.
const HINDI_EXCLUDE = /sony\s*pix|movie\s*club|cinemalu|\bmena\b|\bapac\b|russia|\bmbc\b|good news today|\bme\b/i;

function readListCache(lang: TvLang): TvChannel[] | null {
  try {
    const raw = sessionStorage.getItem(LIST_CACHE_PREFIX + lang);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as TvChannel[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : null;
  } catch {
    return null;
  }
}

export default function LiveTV() {
  const [lang, setLang] = useState<TvLang>("hin");
  // Full pool from BOTH playlists (hin + eng merged); the guide shows the
  // current language slice below. Ids are lang-prefixed, so merge-safe.
  const [pool, setPool] = useState<TvChannel[]>([]);
  const channels = useMemo(() => {
    const list = pool.filter((c) => c.lang === lang);
    return lang === "hin" ? list.filter((c) => !HINDI_EXCLUDE.test(c.name)) : list;
  }, [pool, lang]);
  const [listLoading, setListLoading] = useState(true);
  const [listError, setListError] = useState("");
  const [statuses, setStatuses] = useState<Record<string, ProbeStatus>>({});
  const reasonsRef = useRef<Record<string, string>>({});
  const [currentId, setCurrentId] = useState<string>("");
  const [search, setSearch] = useState("");
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [ccOn, setCcOn] = useState(false);
  const [casting, setCasting] = useState(false);
  const [volume, setVolume] = useState(0.9);
  const [playerError, setPlayerError] = useState("");
  const [probed, setProbed] = useState(0);
  const [premium] = useState<PremiumChannel[]>(PREMIUM);
  const [premiumId, setPremiumId] = useState<string>("");
  const [foreverId, setForeverId] = useState<string>("");
  const [foreverTitle, setForeverTitle] = useState<string>("");
  const [menuOpen, setMenuOpen] = useState(true);
  const [activeCategory, setActiveCategory] = useState<string>("");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [quality, setQuality] = useState<"auto" | "max" | "1080p" | "720p" | "480p">("max");
  const [reducedMotion, setReducedMotion] = useState(false);
  const [highContrast, setHighContrast] = useState(false);
  const [largeText, setLargeText] = useState(false);
  // Failed streams go red and leave the guide (default). Turn off to
  // audit the dead ones instead of hiding them.
  const [hideUnplayable, setHideUnplayable] = useState<boolean>(() => {
    try {
      const v = localStorage.getItem("auracast_hide_unplayable");
      return v === null ? true : v !== "0";
    } catch { return true; }
  });
  const setHideUnplayableAndSave = (value: boolean) => {
    setHideUnplayable(value);
    try { localStorage.setItem("auracast_hide_unplayable", value ? "1" : "0"); } catch {}
  };
  const [categoryRevision, setCategoryRevision] = useState(0);
  const [favoriteIds, setFavoriteIds] = useState<string[]>(() => {
    try { return JSON.parse(localStorage.getItem("auracast_favourites") || "[]"); } catch { return []; }
  });

  const videoRef = useRef<HTMLVideoElement | null>(null);
  // Plain div owned by React — YT.Player creates/removes its own iframe
  // INSIDE it. Never hand a React-rendered <iframe> to YT.Player: the API
  // replaces that node, and React's later removeChild crashes the whole
  // tree (white screen). This was the livetv white-screen cause.
  const ytWrapRef = useRef<HTMLDivElement | null>(null);
  const ytPlayerRef = useRef<any>(null);
  const [ytApiReady, setYtApiReady] = useState<boolean>(() => typeof window !== "undefined" && !!(window as any).YT?.Player);
  const mutedRef = useRef(muted);
  mutedRef.current = muted;
  const stageRef = useRef<HTMLDivElement | null>(null);
  const hlsRef = useRef<any>(null);
  const probeStopRef = useRef(false);
  const menuTimerRef = useRef<number | null>(null);
  // Pause discipline: a deliberate user pause must stick. The autoplay
  // effect and the gesture-unlock handler used to re-play seconds later.
  const userPausedRef = useRef(false);
  const attachedRef = useRef("");
  // Caps same-type YouTube auto-hops so an all-dead row stops with an
  // error instead of cycling forever. Reset on every successful play.
  const ytHopRef = useRef(0);

  // Ephemeral toast on top of the player error slot.
  const showTransient = (text: string) => {
    setPlayerError(text);
    window.setTimeout(() => {
      setPlayerError((prev) => (prev === text ? "" : prev));
    }, 2600);
  };

  // YouTube captions toggle (CloudStream parity). No-op for HLS.
  const toggleCaptions = () => {
    const player = ytPlayerRef.current;
    if (!player || (!premiumId && !foreverId)) return;
    try {
      if (ccOn) {
        player.unloadModule("captions");
        setCcOn(false);
      } else {
        player.loadModule("captions");
        try {
          player.setOption("captions", "track", { languageCode: "en" });
        } catch {}
        setCcOn(true);
      }
    } catch {}
    keepMenuOpen();
  };

  // Chromecast (experimental): playlist HLS only — YouTube embeds can't
  // be cast to the default receiver, so those get a hint instead.
  const castCurrent = async () => {
    if (premiumId || foreverId) {
      showTransient("Casting works for playlist channels — YouTube stays on this screen.");
      return;
    }
    if (!current) return;
    if (!castSupported()) {
      showTransient("Casting needs Chrome on the same Wi-Fi.");
      return;
    }
    setCasting(true);
    try {
      await castMedia({ url: current.url, title: current.name });
      showTransient(`Casting ${current.name}…`);
    } catch {
      showTransient("No Cast devices found.");
    } finally {
      setCasting(false);
      keepMenuOpen();
    }
  };

  // Mute toggle applied to every player: <video> + YouTube embed.
  const setMutedAndApply = (value: boolean) => {
    setMuted(value);
    const v = videoRef.current;
    if (v) {
      try {
        v.muted = value;
      } catch {}
    }
    const player = ytPlayerRef.current;
    if (player) {
      try {
        if (value) player.mute();
        else player.unMute();
      } catch {}
    }
  };

  // YouTube IFrame API handle for the mounted embed (drives unmute +
  // 1080p default with auto fallback). The API pins the highest available
  // level (hd1080 → hd720 → auto) on ready and on every PLAYING event.
  const forceYtQuality = (player: any) => {
    try {
      const levels: string[] = player?.getAvailableQualityLevels?.() || [];
      if (levels.includes("hd1080")) player.setPlaybackQuality("hd1080");
      else if (levels.includes("hd720")) player.setPlaybackQuality("hd720");
      else if (levels.includes("large")) player.setPlaybackQuality("large");
      // If hd1080 exists but isn't picked yet (levels load async), retry once.
      if (!levels.includes("hd1080")) {
        window.setTimeout(() => {
          try {
            const retry: string[] = player?.getAvailableQualityLevels?.() || [];
            if (retry.includes("hd1080")) player.setPlaybackQuality("hd1080");
          } catch {}
        }, 4000);
      }
    } catch {}
  };

  // Loads the YouTube IFrame API once; the player itself is created in
  // the mount effect below (needs the current video id).
  useEffect(() => {
    const w = window as any;
    if (w.YT?.Player) {
      setYtApiReady(true);
      return;
    }
    if (document.querySelector("script[data-yt-iframe-api]")) return;
    w.onYouTubeIframeAPIReady = () => setYtApiReady(true);
    const tag = document.createElement("script");
    tag.src = "https://www.youtube.com/iframe_api";
    tag.setAttribute("data-yt-iframe-api", "1");
    tag.async = true;
    document.head.appendChild(tag);
  }, []);

  const keepMenuOpen = () => {
    setMenuOpen(true);
    if (menuTimerRef.current) window.clearTimeout(menuTimerRef.current);
    menuTimerRef.current = window.setTimeout(() => setMenuOpen(false), 4000);
  };

  const toggleFavorite = (id: string) => {
    setFavoriteIds((prev) => {
      const next = prev.includes(id) ? prev.filter((value) => value !== id) : [...prev, id];
      try { localStorage.setItem("auracast_favourites", JSON.stringify(next)); } catch {}
      return next;
    });
  };

  // Favourite IDs: m3u channels use their channel id as-is;
  // YouTube uses stable prefixes so they survive video-ID refreshes.
  const favIdForPremium = (channelId: string) => `ytp:${channelId}`;
  const favIdForSeed = (name: string) => `yts:${name}`;

  // Auto-favourite: watching the same channel for 3+ minutes adds it.
  // Previously this was promised but never implemented — timer resets on
  // every channel switch. Applies to m3u + YouTube alike.
  const watchId = currentId || (premiumId ? favIdForPremium(premiumId) : "") || (foreverId ? favIdForSeed(foreverTitle) : "");
  useEffect(() => {
    if (!watchId) return;
    const timer = window.setTimeout(() => {
      setFavoriteIds((prev) => {
        if (prev.includes(watchId)) return prev;
        const next = [...prev, watchId];
        try { localStorage.setItem("auracast_favourites", JSON.stringify(next)); } catch {}
        return next;
      });
    }, 3 * 60 * 1000);
    return () => window.clearTimeout(timer);
  }, [watchId]);

  const selectCategory = (category: string) => {
    setActiveCategory(category);
    setSearch("");
    setCategoryRevision((revision) => revision + 1);
    keepMenuOpen();
  };

  useEffect(() => {
    keepMenuOpen();
    return () => {
      if (menuTimerRef.current) window.clearTimeout(menuTimerRef.current);
    };
  }, []);

  // Premium embed mode: "video" (direct video-ID embed, reliable) with
  // automatic fallback to "live" (live_stream?channel=) if YouTube reports
  // the video embed as unplayable — the stage never stays white/dead.
  const [premiumMode, setPremiumMode] = useState<"video" | "live">("video");
  const premiumModeRef = useRef<"video" | "live">("video");
  // Remounts the YT iframe (Retry button) without changing channel.
  const [playerRevision, setPlayerRevision] = useState(0);

  const playPremium = (p: PremiumChannel) => {
    destroyPlayer();
    setCurrentId("");
    setForeverId("");
    setPlayerError("");
    userPausedRef.current = false;
    attachedRef.current = `ytp:${p.channelId}`;
    premiumModeRef.current = "video";
    setPremiumMode("video");
    setPremiumId(p.channelId);
  };

  // Forever-live: hardcoded 24/7 video IDs, verified live. No API —
  // instant playback, zero quota. Re-verify IDs if one ever goes stale.
  const playForever = (seed: ForeverChannel) => {
    const videoId = FOREVER_FALLBACK[seed.name] || "";
    if (!videoId) {
      setPlayerError(`${seed.name} is offline right now — try again later.`);
      return;
    }
    destroyPlayer();
    setCurrentId("");
    setPremiumId("");
    setPlayerError("");
    userPausedRef.current = false;
    attachedRef.current = `yts:${seed.name}`;
    setForeverTitle(seed.name);
    setForeverId(videoId);
  };

  const stepPremium = (dir: 1 | -1) => {
    if (premium.length === 0) return;
    const idx = Math.max(0, premium.findIndex((p) => p.channelId === premiumId));
    const next = premium[(idx + dir + premium.length) % premium.length];
    if (next) playPremium(next);
  };

  const premiumCurrent = premium.find((p) => p.channelId === premiumId) || null;
  // Direct video-ID embed target (premium video mode + forever seeds).
  // Premium "live" fallback mode renders a plain iframe instead (no API).
  const ytVideoId = premiumCurrent && premiumMode === "video" ? premiumCurrent.videoId : (!premiumCurrent && foreverId ? foreverId : null);

  // YouTube player lifecycle. The API builds its own iframe inside the
  // React-owned mount div and destroy() removes it — React never touches
  // API-owned nodes, so channel switches can't crash the tree.
  useEffect(() => {
    if (!ytVideoId || !ytApiReady) return;
    const mount = ytWrapRef.current;
    const w = window as any;
    if (!mount || !w.YT?.Player) return;
    let player: any = null;
    try {
      // The previous player was destroyed but its iframe lingers in the
      // mount div — a new YT.Player on top of it keeps showing the OLD
      // video (stage never refreshes). Clear first; the div is React-owned
      // and empty by contract, so this is always safe.
      try {
        ytPlayerRef.current?.destroy?.();
      } catch {}
      ytPlayerRef.current = null;
      mount.innerHTML = "";
      player = new w.YT.Player(mount, {
        videoId: ytVideoId,
        width: "100%",
        height: "100%",
        playerVars: {
          autoplay: 1,
          mute: 1,
          rel: 0,
          modestbranding: 1,
          playsinline: 1,
          enablejsapi: 1,
          origin: window.location.origin
        },
        events: {
          onReady: (event: any) => {
            try {
              forceYtQuality(event?.target || player);
              if (!mutedRef.current) (event?.target || player)?.unMute?.();
              else (event?.target || player)?.mute?.();
            } catch {}
          },
          onStateChange: (event: any) => {
            // Re-pin quality when the stream (re)starts playing.
            try {
              if (event?.data === w.YT?.PlayerState?.PLAYING) {
                forceYtQuality(event?.target);
                ytHopRef.current = 0;
                setPlaying(true);
                setPlayerError("");
              } else if (event?.data === w.YT?.PlayerState?.PAUSED) {
                setPlaying(false);
              }
            } catch {}
          },
          onError: (event: any) => {
            // 101/150 = embedding disabled, 100 = not found/ended,
            // 2 = bad param, 5 = HTML5 player error.
            // Premium channels auto-fall back to the channel live embed
            // once before surfacing an error — never a permanent white box.
            const code = event?.data;
            if (premiumId && premiumModeRef.current === "video") {
              premiumModeRef.current = "live";
              setPremiumMode("live");
              return;
            }
            // Fallback also failed (or this is a seed): hop to the next
            // YouTube channel of the same kind, never random.
            if (premiumId) {
              if (!advanceYtPremium()) setPlayerError("This live video ended — no playable channels left.");
              return;
            }
            if (foreverId) {
              if (!advanceYtSeed()) setPlayerError("This live video ended — no playable channels left.");
              return;
            }
            if (code === 101 || code === 150) {
              setPlayerError("This live stream blocks embedding — try another channel.");
            } else if (code === 100) {
              setPlayerError("This live video ended — try another channel.");
            } else if (code === 2 || code === 5) {
              setPlayerError("Player error — tap Retry or try another channel.");
            }
          }
        }
      });
      ytPlayerRef.current = player;
    } catch {}
    return () => {
      try {
        player?.destroy();
      } catch {}
      if (ytPlayerRef.current === player) ytPlayerRef.current = null;
    };
  }, [ytVideoId, ytApiReady, playerRevision]);

  const current = useMemo(
    () => channels.find((c) => c.id === currentId) || null,
    [channels, currentId]
  );

  // ---- playlist load: BOTH hin + eng merged fresh (v2 cache) ----
  useEffect(() => {
    let cancelled = false;
    probeStopRef.current = true;
    setListLoading(true);
    setListError("");
    setPool([]);
    setPlayerError("");
    const stash = loadStatuses();
    const restored: Record<string, ProbeStatus> = {};
    for (const k of Object.keys(stash)) restored[k] = stash[k].s;
    setStatuses(restored);

    const loadOne = async (l: TvLang): Promise<TvChannel[]> => {
      const cached = readListCache(l);
      if (cached) return cached;
      const res = await fetch(l === "hin" ? HIN_PLAYLIST_URL : ENG_PLAYLIST_URL);
      if (!res.ok) throw new Error(`playlist HTTP ${res.status}`);
      const list = parseM3U(await res.text(), l);
      try {
        sessionStorage.setItem(LIST_CACHE_PREFIX + l, JSON.stringify(list));
      } catch {}
      return list;
    };

    Promise.allSettled([loadOne("hin"), loadOne("eng")]).then((results) => {
      if (cancelled) return;
      const merged: TvChannel[] = [];
      const failed: string[] = [];
      (["hin", "eng"] as TvLang[]).forEach((l, i) => {
        const r = results[i];
        if (r.status === "fulfilled") merged.push(...r.value);
        else failed.push(l);
      });
      setPool(merged);
      setListLoading(false);
      if (merged.length === 0) {
        setListError("Could not fetch the channel lists. Check connection and retry.");
      } else if (failed.length > 0) {
        setListError(`Could not refresh the ${failed.join("/").toUpperCase()} list — showing the other.`);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // First pick: first playable-looking channel once the pool loads, and
  // re-pick on language switch (ids are lang-prefixed so the old one never
  // survives a switch). Skipped while YouTube is showing.
  useEffect(() => {
    if (premiumId || foreverId || channels.length === 0) return;
    if (currentId && channels.some((c) => c.id === currentId)) return;
    const firstGood = channels.find((c) => statuses[c.id] !== "blocked" && statuses[c.id] !== "dead") || channels[0];
    setCurrentId(firstGood.id);
  }, [channels, lang, currentId, premiumId, foreverId, statuses]);

  // ---- background health prober (concurrency-limited, persisted) ----
  useEffect(() => {
    if (channels.length === 0) return;
    probeStopRef.current = false;
    let stopped = false;
    const queue = channels.filter((c) => {
      const s = statuses[c.id];
      return !s || s === "untested";
    });
    setProbed(channels.length - queue.length);

    const persist = () => {
      const stash = loadStatuses();
      setStatuses((prev) => {
        const merged = { ...prev };
        for (const k of Object.keys(merged)) {
          stash[k] = { s: merged[k], at: Date.now() };
        }
        saveStatuses(stash);
        return prev;
      });
    };

    const mark = (id: string, s: ProbeStatus, reason = "") => {
      if (reason) reasonsRef.current[id] = reason;
      setStatuses((prev) => ({ ...prev, [id]: s }));
      setProbed((p) => p + 1);
    };

    const workers = Array.from({ length: 5 }, async () => {
      while (!stopped && !probeStopRef.current) {
        const ch = queue.shift();
        if (!ch) break;
        mark(ch.id, "checking");
        try {
          const r = await probeChannel(ch);
          if (!stopped) mark(ch.id, r.status, r.reason);
        } catch {
          if (!stopped) mark(ch.id, "untested", "probe blocked");
        }
      }
    });

    Promise.all(workers).then(() => {
      if (!stopped) persist();
    });
    const persistTimer = window.setInterval(persist, 15000);
    return () => {
      stopped = true;
      window.clearInterval(persistTimer);
      persist();
    };
  }, [channels]);

  // ---- playback ----
  const destroyPlayer = () => {
    try {
      hlsRef.current?.destroy();
    } catch {}
    hlsRef.current = null;
    try {
      ytPlayerRef.current?.destroy?.();
    } catch {}
    ytPlayerRef.current = null;
    const v = videoRef.current;
    if (v) {
      try {
        v.pause();
        v.removeAttribute("src");
        v.load();
      } catch {}
    }
  };

  useEffect(() => destroyPlayer, []);

  const markDead = (id: string, reason: string) => {
    reasonsRef.current[id] = reason;
    setStatuses((prev) => ({ ...prev, [id]: "dead" }));
  };

  // Navigation skips sunk channels: blocked/dead (incl. autoplay failures)
  // are never landed on via keys or prev/next buttons.
  const isUnplayable = (id: string): boolean => {
    const s = statuses[id];
    return s === "blocked" || s === "dead";
  };

  const playChannel = (ch: TvChannel) => {
    // State first: when switching from a YouTube embed the <video> element
    // isn't mounted yet (videoRef is null) — the autoplay effect below
    // attaches the stream once it mounts. Early-returning here used to
    // silently swallow the tap and strand the old YouTube player on screen.
    setCurrentId(ch.id);
    setPremiumId("");
    setForeverId("");
    setPlayerError("");
    setPlaying(false);
    userPausedRef.current = false;
    attachedRef.current = ch.id;
    destroyPlayer();
    const v = videoRef.current;
    if (!v) return;

    const st = statuses[ch.id];
    if (st === "blocked") {
      setPlayerError(`Likely geo/region locked (${reasonsRef.current[ch.id] || "blocked source"})`);
    }

    const canNative =
      typeof v.canPlayType === "function" &&
      (v.canPlayType("application/vnd.apple.mpegurl") !== "" ||
        v.canPlayType("application/x-mpegURL") !== "");
    if (canNative) {
      v.src = ch.url;
      // Autoplay policy only gates *starting* with sound: begin muted so
      // play() never rejects on policy, then restore the sound preference
      // once playback is running (unmuting a playing video needs no gesture).
      v.muted = true;
      v.volume = volume;
      v.play()
        ?.then(() => {
          setPlaying(true);
          if (!muted) {
            try {
              v.muted = false;
            } catch {}
          }
        })
        .catch(() => {
          // networkState timing is unreliable at reject time — v.error
          // catches the real failures (NO_SOURCE). Either way a genuine
          // failure flips the channel red immediately.
          if (v.networkState === 3 || v.error) {
            markDead(ch.id, "unreachable");
            if (!advanceToNextPlayable(ch.id)) {
              setPlayerError("Can't play this channel (unreachable). No playable channels left.");
            }
          } else {
            setPlayerError("Tap play to start — autoplay was blocked.");
          }
        });
      return;
    }

    const Hls = window.Hls;
    if (!Hls || !Hls.isSupported()) {
      setPlayerError("This browser can't play HLS here (hls.js missing).");
      markDead(ch.id, "no HLS support");
      return;
    }
    const hls = new Hls({ maxBufferLength: 30, manifestLoadingMaxRetry: 1, levelLoadingMaxRetry: 1 });
    hlsRef.current = hls;
    hls.on(Hls.Events.ERROR, (_e: any, data: any) => {
      if (!data || !data.fatal) return;
      if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
        try {
          hls.recoverMediaError();
          return;
        } catch {}
      }
      markDead(ch.id, data.details || "stream error");
      setPlaying(false);
      // Dead stream: hop to the next channel in guide order, never random.
      if (!advanceToNextPlayable(ch.id)) {
        setPlayerError(`Can't play this channel (${data.details || "stream error"}). No playable channels left.`);
      }
    });
    hls.on(Hls.Events.MANIFEST_PARSED, () => {
      // Max quality first: pin to the highest available level. Specific
      // picks fall back to the closest match; "auto" stays adaptive.
      if (quality === "max") {
        const top = hls.levels
          .map((level: any, index: number) => ({ height: level.height || 0, index }))
          .sort((a: any, b: any) => b.height - a.height)[0];
        if (top) hls.currentLevel = top.index;
      } else if (quality !== "auto") {
        const targetHeight = Number(quality.replace("p", ""));
        const matchingLevel = hls.levels
          .map((level: any, index: number) => ({ height: level.height || 0, index }))
          .sort((a: any, b: any) => Math.abs(a.height - targetHeight) - Math.abs(b.height - targetHeight))[0];
        if (matchingLevel) hls.currentLevel = matchingLevel.index;
      }
      v.muted = true;
      v.volume = volume;
      v.play()
        ?.then(() => {
          setPlaying(true);
          if (!muted) {
            try {
              v.muted = false;
            } catch {}
          }
          setStatuses((prev) => (prev[ch.id] === "playable" ? prev : { ...prev, [ch.id]: "playable" }));
        })
        .catch(() => {
          // networkState timing is unreliable at reject time — v.error
          // catches the real failures (NO_SOURCE). Either way a genuine
          // failure flips the channel red immediately.
          if (v.networkState === 3 || v.error) {
            markDead(ch.id, "unreachable");
            if (!advanceToNextPlayable(ch.id)) {
              setPlayerError("Can't play this channel (unreachable). No playable channels left.");
            }
          } else {
            setPlayerError("Tap play to start — autoplay was blocked.");
          }
        });
    });
    hls.loadSource(ch.url);
    hls.attachMedia(v);
  };

  // Auto-attach only: fires once per channel when the <video> element
  // mounts (e.g. after switching from YouTube). Never re-fires on a plain
  // user pause — that used to resume playback seconds later.
  useEffect(() => {
    if (current && videoRef.current && !premiumId && !foreverId && !playing && !userPausedRef.current && attachedRef.current !== currentId) {
      attachedRef.current = currentId;
      playChannel(current);
    }
  }, [current, currentId, channels.length, premiumId, foreverId, playing]);

  const stepChannel = (dir: 1 | -1) => {
    if (premiumId) {
      const idx = Math.max(0, premium.findIndex((p) => p.channelId === premiumId));
      const next = premium[(idx + dir + premium.length) % premium.length];
      if (next) playPremium(next);
      return;
    }
    if (foreverId) {
      const idx = Math.max(0, FOREVER_SEEDS.findIndex((s) => s.name === foreverTitle));
      const next = FOREVER_SEEDS[(idx + dir + FOREVER_SEEDS.length) % FOREVER_SEEDS.length];
      if (next) playForever(next);
      return;
    }
    if (channels.length === 0) return;
    let idx = channels.findIndex((c) => c.id === currentId);
    if (idx < 0) idx = dir === 1 ? -1 : 0;
    for (let step = 0; step < channels.length; step++) {
      idx = (idx + dir + channels.length) % channels.length;
      const next = channels[idx];
      if (next && !isUnplayable(next.id)) {
        selectCategory(next.category);
        playChannel(next);
        return;
      }
    }
    const fallback = channels[(channels.findIndex((c) => c.id === currentId) + dir + channels.length) % channels.length];
    if (fallback) {
      selectCategory(fallback.category);
      playChannel(fallback);
    }
  };

  const toggleFullscreen = () => {
    const el = stageRef.current as any;
    if (!el) return;
    try {
      if (document.fullscreenElement) {
        document.exitFullscreen()?.catch?.(() => {});
      } else if (el.requestFullscreen) {
        el.requestFullscreen()?.catch?.(() => {});
      } else if (el.webkitRequestFullscreen) {
        el.webkitRequestFullscreen();
      }
    } catch {}
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) return;
      if (e.key === " ") {
        e.preventDefault();
        const player = ytPlayerRef.current;
        if (player && (premiumId || foreverId)) {
          try {
            if (playing) {
              player.pauseVideo();
              userPausedRef.current = true;
            } else {
              player.playVideo();
              userPausedRef.current = false;
            }
          } catch {}
          return;
        }
        const v = videoRef.current;
        if (!v) return;
        if (v.paused) {
          userPausedRef.current = false;
          v.play()?.then(() => setPlaying(true)).catch(() => {});
        } else {
          userPausedRef.current = true;
          v.pause();
          setPlaying(false);
        }
      } else if (e.key === "m" || e.key === "M") {
        setMutedAndApply(!muted);
      } else if (e.key === "f" || e.key === "F") {
        toggleFullscreen();
      } else if (e.key === "ArrowRight") {
        stepChannel(1);
      } else if (e.key === "ArrowLeft") {
        stepChannel(-1);
      } else if (/^[0-9]$/.test(e.key) && channels.length > 0) {
        const shortcutIndex = e.key === "0" ? 9 : Number(e.key) - 1;
        for (let step = 0; step < channels.length; step++) {
          const target = channels[(shortcutIndex + step) % channels.length];
          if (target && !isUnplayable(target.id)) {
            selectCategory(target.category);
            playChannel(target);
            break;
          }
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  useEffect(() => {
    const v = videoRef.current;
    if (v) {
      v.muted = muted;
      v.volume = volume;
    }
  }, [muted, volume]);

  // Strict autoplay policies: the first user gesture anywhere unlocks
  // playback with sound (covers browsers that blocked the initial attempt).
  // Never fights a deliberate user pause — that used to resume playback
  // on the next click anywhere.
  useEffect(() => {
    const unlock = () => {
      const player = ytPlayerRef.current;
      if (player && !muted) {
        try {
          player.unMute();
        } catch {}
      }
      if (userPausedRef.current) return;
      const v = videoRef.current;
      if (v && v.paused && (currentId || premiumId || foreverId)) {
        v.muted = muted;
        v.volume = volume;
        v.play()?.then(() => setPlaying(true)).catch(() => {});
      }
    };
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, [currentId, premiumId, foreverId, muted, volume]);

  // Guide source of truth: dead/blocked channels are removed (not just
  // sunk) while hiding is on — a channel that fails playback vanishes
  // instead of sitting green with an error toast.
  const visibleChannels = hideUnplayable ? channels.filter((c) => !isUnplayable(c.id)) : channels;
  const rails = categoryOrder()
    .map((cat) => ({ cat, items: visibleChannels.filter((c) => c.category === cat) }))
    .filter((r) => r.items.length > 0);
  const favoriteChannels = visibleChannels.filter((channel) => favoriteIds.includes(channel.id));
  // Worst-first sort: playable on top, untested/checking next, and
  // blocked/dead (incl. autoplay-failure via markDead) sunk to the bottom.
  const statusRank = (id: string): number => {
    const s = statuses[id] || "untested";
    if (s === "playable") return 0;
    if (s === "checking" || s === "untested") return 1;
    if (s === "blocked") return 2;
    return 3;
  };
  const sinkUnplayable = (list: TvChannel[]): TvChannel[] =>
    [...list].sort((a, b) => statusRank(a.id) - statusRank(b.id));
  const selectedCategory = activeCategory || "Favourites";
  const selectedItems = sinkUnplayable(selectedCategory === "Favourites"
    ? favoriteChannels
    : visibleChannels.filter((channel) => channel.category === selectedCategory));
  const q = search.trim().toLowerCase();
  const searchResults = q
    ? sinkUnplayable(visibleChannels.filter((channel) => `${channel.name} ${channel.category} ${lang === "hin" ? "hindi" : "english"}`.toLowerCase().includes(q)))
    : [];
  const counts = { playable: 0, blocked: 0, dead: 0, untested: 0 };
  for (const channel of channels) {
    const status = statuses[channel.id] || "untested";
    if (status === "checking") counts.untested += 1;
    else counts[status === "playable" ? "playable" : status === "blocked" ? "blocked" : status === "dead" ? "dead" : "untested"] += 1;
  }
  const iconFor = (category: string) => ({ News: "◉", Music: "♫", Kids: "✦", Sports: "◈", Movies: "▣", Religious: "✧" }[category] || "●");

  // Favourite YouTube channels (by stable fav id) — shown in Favourites.
  const favPremium = premium.filter((p) => favoriteIds.includes(favIdForPremium(p.channelId)));
  const favSeeds = FOREVER_SEEDS.filter((s) => favoriteIds.includes(favIdForSeed(s.name)));

  // YouTube TV networks pinned above the playlist in their category.
  // Direct video-ID embeds (verified live); seeds play hardcoded video IDs.
  const PREMIUM_CATEGORY: Record<string, string> = {
    "DD News": "News",
    "DD Bharati": "Documentary",
    "ABP News": "News",
    "Republic TV": "News",
    "NDTV India": "News",
    "Times Now": "News",
    "TV9 Bharatvarsh": "News",
    "News24 Sports": "Sports",
    "Super Why": "Kids",
    "Ishtar Music": "Music",
    "Tips Official": "Music",
    "T-Series": "Music",
    "Bollywood Melodies": "Music",
    "Bollywood Gaane": "Music",
    "Aastha": "Religious",
    "Hare Krishna TV": "Religious"
  };
  const ytTopPremium = (cat: string): PremiumChannel[] =>
    premium.filter((p) => (PREMIUM_CATEGORY[p.name] || "News") === cat);
  const ytTopSeeds = (cat: string): ForeverChannel[] =>
    FOREVER_SEEDS.filter((s) => s.category === cat);

  // Tapping a sunk (blocked/dead) card jumps to the next playable in
  // the visible list instead of showing an error.
  const playOrSkip = (ch: TvChannel) => {
    if (!isUnplayable(ch.id)) {
      playChannel(ch);
      return;
    }
    const pool = q ? searchResults : selectedItems;
    const next = pool.find((c) => !isUnplayable(c.id));
    playChannel(next || ch);
  };

  // Sequential auto-advance on fatal playback failure: next channel in
  // guide order (wrapping), skipping anything known-unplayable including
  // the channel that just died. Never random. False when none playable.
  const advanceToNextPlayable = (deadId: string): boolean => {
    if (channels.length === 0) return false;
    let idx = channels.findIndex((c) => c.id === deadId);
    if (idx < 0) idx = -1;
    for (let step = 1; step <= channels.length; step++) {
      const next = channels[(idx + step) % channels.length];
      if (next && next.id !== deadId && !isUnplayable(next.id)) {
        selectCategory(next.category);
        playChannel(next);
        return true;
      }
    }
    return false;
  };

  // Same-type YouTube hops, capped so an all-dead row stops with an
  // error instead of cycling forever. Reset on every successful play.
  const advanceYtPremium = (): boolean => {
    if (ytHopRef.current >= premium.length + FOREVER_SEEDS.length) return false;
    ytHopRef.current += 1;
    const idx = premium.findIndex((p) => p.channelId === premiumId);
    const next = premium[(idx + 1 + premium.length) % premium.length];
    if (!next) return false;
    playPremium(next);
    return true;
  };
  const advanceYtSeed = (): boolean => {
    if (ytHopRef.current >= premium.length + FOREVER_SEEDS.length) return false;
    ytHopRef.current += 1;
    const idx = FOREVER_SEEDS.findIndex((s) => s.name === foreverTitle);
    const next = FOREVER_SEEDS[(idx + 1 + FOREVER_SEEDS.length) % FOREVER_SEEDS.length];
    if (!next) return false;
    playForever(next);
    return true;
  };

  // Last-resort Retry: current if playable, else first playable in view,
  // else re-mount the YouTube embed.
  const retryPlayback = () => {
    setPlayerError("");
    if (current && !isUnplayable(current.id)) {
      playChannel(current);
      return;
    }
    const pool = q ? searchResults : selectedItems;
    const next = pool.find((c) => !isUnplayable(c.id));
    if (next) {
      selectCategory(next.category);
      playChannel(next);
      return;
    }
    if (premiumCurrent || foreverId) {
      premiumModeRef.current = "video";
      setPremiumMode("video");
      setPlayerRevision((r) => r + 1);
    }
  };

  const renderCard = (channel: TvChannel) => {
    const status: ProbeStatus = statuses[channel.id] || "untested";
    const meta = STATUS_META[status];
    const isFavorite = favoriteIds.includes(channel.id);
    return (
      <div key={channel.id} className={`glass-channel-card${channel.id === currentId ? " is-active" : ""}`} role="button" aria-label={`Play ${channel.name}, ${channel.category}, ${lang === "hin" ? "Hindi" : "English"}`} aria-current={channel.id === currentId ? "true" : undefined} tabIndex={0} onClick={() => { playOrSkip(channel); keepMenuOpen(); }} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); playOrSkip(channel); keepMenuOpen(); } }}>
        <span className="glass-channel-logo" style={{ position: "relative" }}>{(channel.name || "?")[0].toUpperCase()}{channel.logo ? <img src={channel.logo} alt="" loading="lazy" referrerPolicy="no-referrer" onError={(event) => { (event.currentTarget as HTMLImageElement).style.display = "none"; }} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", borderRadius: "inherit" }} /> : null}</span>
        <span className="glass-channel-main"><b>{channel.name}</b><small>{channel.category} · {lang === "hin" ? "Hindi" : "English"}</small><em><i style={{ background: meta.color }} />{meta.label}</em></span>
        <span className="glass-channel-actions"><span>{channel.geoMarked ? "G" : "HD"}</span><button type="button" aria-label={isFavorite ? `Remove ${channel.name} from favourites` : `Add ${channel.name} to favourites`} aria-pressed={isFavorite} onClick={(event) => { event.stopPropagation(); toggleFavorite(channel.id); }}>{isFavorite ? "★" : "☆"}</button></span>
      </div>
    );
  };

  const renderPremiumTopCard = (p: PremiumChannel) => {
    const favId = favIdForPremium(p.channelId);
    const isFav = favoriteIds.includes(favId);
    return (
    <div key={`yt-premium-${p.channelId}`} className={`glass-channel-card${p.channelId === premiumId ? " is-active" : ""}`} role="button" aria-label={`Play ${p.name} live channel`} aria-current={p.channelId === premiumId ? "true" : undefined} tabIndex={0} onClick={() => { playPremium(p); keepMenuOpen(); }} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); playPremium(p); keepMenuOpen(); } }}>
      <span className="glass-channel-logo" style={{ position: "relative" }}>{(p.name || "?")[0].toUpperCase()}<img src={p.logo} alt="" loading="lazy" referrerPolicy="no-referrer" onError={(event) => { const img = event.currentTarget as HTMLImageElement; img.onerror = null; img.src = `https://i.ytimg.com/vi/${p.videoId}/hqdefault.jpg`; }} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", borderRadius: "inherit" }} /></span>
      <span className="glass-channel-main"><b>{p.name}</b><small>YouTube · {p.caption}</small><em><i style={{ background: "#e62117" }} />LIVE · 24/7</em></span>
      <span className="glass-channel-actions"><span>HD</span><button type="button" aria-label={isFav ? `Remove ${p.name} from favourites` : `Add ${p.name} to favourites`} aria-pressed={isFav} onClick={(event) => { event.stopPropagation(); toggleFavorite(favId); }}>{isFav ? "★" : "☆"}</button></span>
    </div>
    );
  };

  const renderSeedTopCard = (s: ForeverChannel) => {
    const vid = FOREVER_FALLBACK[s.name] || "";
    const favId = favIdForSeed(s.name);
    const isFav = favoriteIds.includes(favId);
    return (
    <div key={`yt-seed-${s.name}`} className={`glass-channel-card${foreverTitle === s.name && foreverId ? " is-active" : ""}`} role="button" aria-label={`Play ${s.name} live channel`} aria-current={foreverTitle === s.name && foreverId ? "true" : undefined} tabIndex={0} onClick={() => { playForever(s); keepMenuOpen(); }} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); playForever(s); keepMenuOpen(); } }}>
      <span className="glass-channel-logo" style={{ position: "relative" }}>{(s.name || "?")[0].toUpperCase()}{vid ? <img src={`https://i.ytimg.com/vi/${vid}/mqdefault.jpg`} alt="" loading="lazy" referrerPolicy="no-referrer" onError={(event) => { (event.currentTarget as HTMLImageElement).style.display = "none"; }} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", borderRadius: "inherit" }} /> : null}</span>
      <span className="glass-channel-main"><b>{s.name}</b><small>YouTube · {s.category} · Hindi</small><em><i style={{ background: "#e62117" }} />LIVE · 24/7</em></span>
      <span className="glass-channel-actions"><span>HD</span><button type="button" aria-label={isFav ? `Remove ${s.name} from favourites` : `Add ${s.name} to favourites`} aria-pressed={isFav} onClick={(event) => { event.stopPropagation(); toggleFavorite(favId); }}>{isFav ? "★" : "☆"}</button></span>
    </div>
    );
  };

  return (
    <main className={`glass-tv-app${menuOpen ? " menu-is-open" : " menu-is-hidden"}${settingsOpen ? " settings-is-open" : ""}${reducedMotion ? " reduced-motion" : ""}${highContrast ? " high-contrast" : ""}${largeText ? " large-text" : ""}`} onMouseMove={keepMenuOpen} onTouchStart={keepMenuOpen}>
      <div className="glass-video-background" ref={stageRef} style={{ width: "100%", height: "100%", background: "#000" }}>
        {premiumCurrent ? (
          premiumMode === "video" ? (
            <div ref={ytWrapRef} key={`p-${premiumCurrent.videoId}-${playerRevision}`} className="yt-player-mount" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", background: "#000" }} />
          ) : (
            <iframe key={`pl-${premiumCurrent.channelId}-${playerRevision}`} src={`https://www.youtube.com/embed/live_stream?channel=${premiumCurrent.channelId}&autoplay=1&mute=1&rel=0&modestbranding=1&playsinline=1`} title={premiumCurrent.name} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", border: 0, objectFit: "cover", background: "#000" }} allow="autoplay; encrypted-media; fullscreen" allowFullScreen />
          )
        ) : foreverId ? (
          <div ref={ytWrapRef} key={`f-${foreverId}-${playerRevision}`} className="yt-player-mount" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", background: "#000" }} />
        ) : <video ref={videoRef} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", background: "#000", objectFit: "cover" }} playsInline autoPlay muted={muted} controls={false} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onError={() => { const el = videoRef.current; if (!el || !el.getAttribute("src") || !currentId) return; markDead(currentId, "stream error"); setPlaying(false); if (!advanceToNextPlayable(currentId)) setPlayerError("Can't play this channel (unreachable). No playable channels left."); }} />}
        <div className="glass-video-shade" />
      </div>

      <header className="glass-top-nav">
        <button type="button" className="glass-round-button" onClick={() => navigate("/")} aria-label="Home"><Home size={17} /></button>
        <div className="glass-wordmark">PRANAV <b>TV</b></div>
        <div className="glass-nav-spacer" />
        <span className="glass-clock">{new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
        <button type="button" className="glass-round-button glass-hide-with-menu" onClick={() => { setMutedAndApply(!muted); keepMenuOpen(); }} aria-label={muted ? "Unmute" : "Mute"}>{muted ? <VolumeX size={17} /> : <Volume2 size={17} />}</button>
        {(premiumId || foreverId) && <button type="button" className="glass-round-button glass-hide-with-menu" style={ccOn ? { background: "#fff", color: "#000" } : undefined} onClick={toggleCaptions} aria-label={ccOn ? "Turn captions off" : "Turn captions on"} aria-pressed={ccOn}>CC</button>}
        <button type="button" className="glass-round-button glass-hide-with-menu" style={casting ? { background: "#fff", color: "#000" } : undefined} onClick={castCurrent} aria-label="Cast current channel to a device" aria-pressed={casting}>📺</button>
        <button type="button" className="glass-round-button glass-hide-with-menu" onClick={() => { setSettingsOpen((open) => !open); keepMenuOpen(); }} aria-label={settingsOpen ? "Close player settings" : "Open player settings"} aria-expanded={settingsOpen}>⚙</button>
      </header>

      <aside className="glass-settings-drawer" aria-label="Settings" aria-hidden={!settingsOpen} style={{ transform: settingsOpen ? undefined : "translateY(-60px)" }}>
        <div className="glass-settings-head"><div><span className="glass-overline">PLAYER SETTINGS</span><h2>Settings</h2></div><button type="button" className="glass-settings-close" onClick={() => setSettingsOpen(false)} aria-label="Close settings">×</button></div>
        <label className="glass-setting-row"><span><b>Stream quality</b><small>Best pins the top HLS level</small></span><select value={quality} onChange={(event) => setQuality(event.target.value as typeof quality)}><option value="max">Best quality</option><option value="auto">Auto</option><option value="1080p">1080p</option><option value="720p">720p</option><option value="480p">480p</option></select></label>
        <button type="button" className="glass-setting-row glass-setting-toggle" aria-pressed={reducedMotion} onClick={() => setReducedMotion((value) => !value)}><span><b>Reduce motion</b><small>Use calmer category transitions</small></span><i className={reducedMotion ? "is-on" : ""} /></button>
        <button type="button" className="glass-setting-row glass-setting-toggle" aria-pressed={highContrast} onClick={() => setHighContrast((value) => !value)}><span><b>High contrast</b><small>Increase guide and card separation</small></span><i className={highContrast ? "is-on" : ""} /></button>
        <button type="button" className="glass-setting-row glass-setting-toggle" aria-pressed={largeText} onClick={() => setLargeText((value) => !value)}><span><b>Larger text</b><small>Improve readability across the guide</small></span><i className={largeText ? "is-on" : ""} /></button>
        <button type="button" className="glass-setting-row glass-setting-toggle" aria-pressed={hideUnplayable} onClick={() => setHideUnplayableAndSave(!hideUnplayable)}><span><b>Hide unplayable</b><small>Remove failed streams from the guide</small></span><i className={hideUnplayable ? "is-on" : ""} /></button>
        <p className="glass-settings-hint">Number keys <b>1–9</b> select channels 1–9. Press <b>0</b> for channel 10.</p>
      </aside>

      <aside className="glass-language-nav" style={{ transform: menuOpen ? undefined : "translateX(-90px)" }}>
        <button type="button" className="glass-back-home" onClick={() => navigate("/")}>‹ <span>Home</span></button>
        <div className="glass-section-label">LANGUAGES</div>
        {(["hin", "eng"] as TvLang[]).map((language) => <button key={language} type="button" className={`glass-language-item${lang === language ? " is-active" : ""}`} onClick={() => { setLang(language); selectCategory("Favourites"); }}><span className="glass-language-icon">{language === "hin" ? "अ" : "A"}</span><span>{language === "hin" ? "Hindi" : "English"}</span><small>{language === "hin" ? "हिंदी" : "EN"}</small></button>)}
        <div className="glass-section-label category-label">CATEGORIES</div>
        <button type="button" className={`glass-category-item${selectedCategory === "Favourites" ? " is-active" : ""}`} onClick={() => selectCategory("Favourites")}><span>★</span><b>Favourites</b><small>{favoriteChannels.length + favPremium.length + favSeeds.length}</small></button>
        {rails.map((rail) => <button key={rail.cat} type="button" className={`glass-category-item${selectedCategory === rail.cat ? " is-active" : ""}`} onClick={() => selectCategory(rail.cat)}><span>{iconFor(rail.cat)}</span><b>{rail.cat}</b><small>{rail.items.length}</small></button>)}
      </aside>

      <section className="glass-channel-drawer" style={{ transform: menuOpen ? undefined : "translateX(-90px)" }}>
        <div className="glass-drawer-head"><div><span className="glass-overline">{q ? "UNIVERSAL SEARCH" : selectedCategory.toUpperCase()}</span><h1>{q ? `${searchResults.length} results` : selectedCategory}</h1></div><button type="button" className="glass-menu-toggle" onClick={() => { setMenuOpen((value) => !value); keepMenuOpen(); }}>{menuOpen ? "Hide" : "Menu"}</button></div>
        <div className="glass-universal-search"><span>⌕</span><input aria-label="Search channels by name, language, or category" value={search} onChange={(event) => { setSearch(event.target.value); keepMenuOpen(); }} placeholder="Search every channel, language or category" /><kbd>⌘ K</kbd></div>
        <div key={`${selectedCategory}-${categoryRevision}`} className="glass-channel-list category-swap">
          {!q && selectedCategory !== "Favourites" && ytTopPremium(selectedCategory).map(renderPremiumTopCard)}
          {!q && selectedCategory !== "Favourites" && ytTopSeeds(selectedCategory).map(renderSeedTopCard)}
          {!q && selectedCategory === "Favourites" && favPremium.map(renderPremiumTopCard)}
          {!q && selectedCategory === "Favourites" && favSeeds.map(renderSeedTopCard)}
          {(q ? searchResults : selectedItems).slice(0, 10).map(renderCard)}
          {!q && selectedCategory === "Favourites" && favoriteChannels.length === 0 && favPremium.length === 0 && favSeeds.length === 0 && <div className="glass-empty-state"><strong>Your favourites live here</strong><small>Tap ☆ on any channel — or watch 3 mins to auto-save.</small></div>}
          {!q && selectedItems.length > 10 && <div className="glass-list-note">Showing 10 of {selectedItems.length} · use next channel to continue</div>}
          {q && searchResults.length === 0 && <div className="glass-empty-state"><strong>No signal found</strong><small>Try a channel, language, or category name.</small></div>}
        </div>
      </section>

      <nav className="glass-channel-controls" aria-label="Channel and playback controls" style={{ transform: "translateX(50%)" }}><button type="button" onClick={() => { stepChannel(-1); keepMenuOpen(); }} aria-label="Previous channel">‹<small>PREV</small></button><button type="button" className="glass-play-button" onClick={() => { const player = ytPlayerRef.current; if (player && (premiumId || foreverId)) { try { if (playing) { player.pauseVideo(); userPausedRef.current = true; } else { player.playVideo(); userPausedRef.current = false; } } catch {} return; } const video = videoRef.current; if (!video) return; if (video.paused) { userPausedRef.current = false; video.play()?.then(() => setPlaying(true)).catch(() => {}); } else { userPausedRef.current = true; video.pause(); setPlaying(false); } }} aria-label={playing ? "Pause" : "Play"}>{playing ? "Ⅱ" : "▶"}</button><button type="button" onClick={() => { stepChannel(1); keepMenuOpen(); }} aria-label="Next channel"><small>NEXT</small>›</button></nav>
      <div className="glass-footer-hint"><span>← / → <b>switch channel</b></span><span>Space <b>play / pause</b></span><span>{lang === "hin" ? "HINDI" : "ENGLISH"} · {channels.length} CHANNELS</span></div>
      {playerError && <div className="glass-player-error">{playerError}<button type="button" onClick={retryPlayback}>Retry</button>{(premiumCurrent || foreverId) && <a href={premiumCurrent ? `https://www.youtube.com/channel/${premiumCurrent.channelId}/live` : `https://www.youtube.com/watch?v=${foreverId}`} target="_blank" rel="noreferrer" style={{ marginLeft: 2, color: "#fff" }}>Open on YouTube</a>}</div>}
      {listLoading && <div className="glass-loading">Loading {lang === "hin" ? "Hindi" : "English"} channels…</div>}
      {listError && <div className="glass-player-error">{listError}</div>}
    </main>
  );
}

function dotStyle(color: string): React.CSSProperties {
  return { width: 8, height: 8, borderRadius: "50%", background: color, display: "inline-block" };
}

const ctlBtn: React.CSSProperties = {
  background: "rgba(255,255,255,.1)",
  color: "#fff",
  border: "1px solid rgba(255,255,255,.2)",
  borderRadius: 8,
  padding: "7px 12px",
  cursor: "pointer",
  fontSize: 15
};
