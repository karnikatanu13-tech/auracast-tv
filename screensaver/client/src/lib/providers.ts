// Provider / extension registry, mirroring the CloudStream wiki
// "List of extensions". The .cs3 repos below only execute inside the
// Android CloudStream app — a browser cannot run them. They are listed
// here (installed-by-default set) with their shortcodes + repo.json URLs
// so they can be added to the real app in one tap.
//
// Web-native providers this HTML app CAN drive directly are flagged
// webReady and are enabled by default: YouTube, Internet Archive
// (public-domain movies, keyless CORS-open API) and IPTV (iptv-org).

export interface ExtensionRepo {
  shortcode: string;
  name: string;
  repoUrl: string;
  webUrl: string;
  languages: string;
  plugins: string[];
  starred?: string[];
  official?: boolean;
  adWarnings?: boolean;
}

// Installed by default in this app (mirrors "install these repos").
export const DEFAULT_REPOS = ["cspr", "csx", "phisherrepo", "indflix"];

export const EXTENSION_REPOS: ExtensionRepo[] = [
  {
    shortcode: "cspr",
    name: "Official CloudStream Repository",
    repoUrl: "https://raw.githubusercontent.com/recloudstream/extensions/master/repo.json",
    webUrl: "https://github.com/recloudstream/extensions",
    languages: "Multi",
    plugins: ["Dailymotion", "InternetArchive", "Invidious", "Twitch", "Youtube"],
    starred: ["Invidious", "Youtube"],
    official: true,
  },
  {
    shortcode: "megarepo",
    name: "MegaRepo",
    repoUrl: "https://raw.githubusercontent.com/self-similarity/MegaRepo/builds/repo.json",
    webUrl: "https://github.com/self-similarity/MegaRepo/",
    languages: "Multi",
    plugins: ["Mega"],
  },
  {
    shortcode: "csx",
    name: "CSX",
    repoUrl: "https://raw.githubusercontent.com/SaurabhKaperwan/CSX/builds/CS.json",
    webUrl: "https://github.com/SaurabhKaperwan/CSX/",
    languages: "Hindi, English",
    plugins: ["Bollyflix", "CineStream", "MoviesDrive", "Moviesmod", "VegaMovies"],
    starred: ["CineStream"],
  },
  {
    shortcode: "indflix",
    name: "Indflix",
    repoUrl: "https://raw.githubusercontent.com/dipender98/Indflix/builds/repo.json",
    webUrl: "https://github.com/dipender98/Indflix/",
    languages: "English, Indian languages",
    plugins: ["IndStream", "Multimovies", "Vegamovies"],
    starred: ["IndStream"],
  },
  {
    shortcode: "cloudx",
    name: "CloudX",
    repoUrl: "https://raw.githubusercontent.com/Asm0d3usX/CloudX/builds/repo.json",
    webUrl: "https://github.com/Asm0d3usX/CloudX",
    languages: "Indonesian",
    plugins: ["Dutamovie", "Filmkita", "Filmlokal", "Idlix", "Indomax", "Kawanfilm", "KlikXXi", "LayarKaca", "LayarWarna", "MidasXXi", "Moviebox", "Ngefilm", "Nomat", "Pencurimovie", "Pusatmovie", "Sarangfilm", "Savefilm", "WGFilm21"],
  },
  {
    shortcode: "gior",
    name: "doGiorsHadEnough",
    repoUrl: "https://raw.githubusercontent.com/doGior/doGiorsHadEnough/refs/heads/builds/repo.json",
    webUrl: "https://github.com/doGior/doGiorsHadEnough",
    languages: "Italian, Multi",
    plugins: ["AltaDefinizione", "AnimeUnity", "AnimeWorld", "Arte", "CalcioStreaming", "CorsaroNero", "IlCorsaroViola", "IPTV", "Nebula", "Simkl", "StreamCenter", "StreamingCommunity", "TV", "Vavoo", "YouTube"],
  },
  {
    shortcode: "diegon7",
    name: "ItaliaInStreaming",
    repoUrl: "https://pastebin.com/raw/qndZtL6D",
    webUrl: "https://github.com/DieGon7771/ItaliaInStreaming",
    languages: "Italian",
    plugins: ["AltaDefinizione", "AnimeSaturn", "AnimeUnity", "AnimeWorld", "Arte", "CalcioStreaming", "CB01", "GuardaPlay", "GuardaSerie", "Huhu", "OnlineSerieTV", "SectionOrganizer", "StreamingCommunity", "Stremio", "SyncStream", "Torrentio", "TV", "WatchParty"],
  },
  {
    shortcode: "cskarma",
    name: "cs-Karma",
    repoUrl: "https://raw.githubusercontent.com/Kraptor123/cs-Karma/refs/heads/master/repo.json",
    webUrl: "https://github.com/Kraptor123/Cs-Karma",
    languages: "Multi",
    plugins: ["AnimeAV", "Animejara", "AnimeWorld", "AnimeYTX", "BasketballReplays", "DocumentaryArea", "DoramasLatinoX", "Dubbindo", "Esheaq", "Flixlatam", "Footballia", "FootReplays", "FullRaces", "Gnulahd", "Iwatchtheoffice", "JPFilms", "KissKH", "Krmzy", "Latanime", "LayarKaca", "Movix", "Nekokun", "OK", "OnShort", "Sokuja", "Streamed", "Subsplease", "Supercartoons", "TVGarden", "WatchWrestling", "Wcoflix", "Yablom", "YoTurkish"],
  },
  {
    shortcode: "cakes",
    name: "CakesTwix UA",
    repoUrl: "https://codeberg.org/CakesTwix/cloudstream-extensions-uk/raw/branch/master/repo.json",
    webUrl: "https://codeberg.org/CakesTwix/cloudstream-extensions-uk/",
    languages: "Ukrainian",
    plugins: ["AnimeON", "AnimeUA", "Anitubeinua", "BambooUA", "CikavaIdeya", "Coaninet", "DoramyWorld", "Eneyida", "HentaiUkr", "Kinostrain", "KinoTron", "KinoVezha", "KlonTV", "Serialno", "SimpsonsUATv", "SyncPlugin", "UAFlix", "Uakino", "UASerialsPro", "UFDub", "Unimay"],
  },
  {
    shortcode: "ipr",
    name: "ItalianProvider",
    repoUrl: "https://raw.githubusercontent.com/Gian-Fr/ItalianProvider/builds/repo.json",
    webUrl: "https://github.com/Gian-Fr/ItalianProvider/",
    languages: "Italian",
    plugins: ["Altadefinizione", "GuardaSerie"],
  },
  {
    shortcode: "reflex1337",
    name: "ReflexRepo",
    repoUrl: "https://raw.githubusercontent.com/Reflex755/ReflexRepo/refs/heads/builds/repo.json",
    webUrl: "https://github.com/Reflex755/ReflexRepo/",
    languages: "Multi",
    plugins: ["DiviCast", "LibraryOfLadev"],
  },
  {
    shortcode: "redowan",
    name: "Redowan-CloudStream",
    repoUrl: "https://raw.githubusercontent.com/redowan99/Redowan-CloudStream/master/repo.json",
    webUrl: "https://github.com/redowan99/Redowan-CloudStream/",
    languages: "Bangla, Hindi, English",
    plugins: ["9kMovies", "BanglaPlex", "BdixBdipTV", "BdixCircleftp", "BdixCloudTV", "BdixDflix", "BdixDhakaFlix", "BdixICCFtp", "BdixMyMovieBazarTV", "BdixRoarZoneTV", "EmwBD", "FootReplays", "FullReplays", "FullyMaza", "MoviPK", "Mp4Moviez", "TheMoviesFlix", "WatchMoviesPk"],
  },
  {
    shortcode: "gpr",
    name: "GermanProviders",
    repoUrl: "https://raw.githubusercontent.com/Bnyro/GermanProviders/refs/heads/master/repo.json",
    webUrl: "https://github.com/Bnyro/GermanProviders/",
    languages: "German, Multi",
    plugins: ["Aniworld", "ARD", "Arte", "C3TV", "Discovery", "EinschaltenIn", "FilmFrei24", "Filmo", "FilmPalast", "FlixiTV", "HDFilme", "HuhuTo", "IptvOrg", "KellerKino", "KinoKing", "Megakino", "Moflix", "Netzkino", "PlutoTV", "Serienstream", "Southpark", "SpiegelTV", "Welt", "Xcine"],
  },
  {
    shortcode: "luna712",
    name: "Luna712 Extensions",
    repoUrl: "https://raw.githubusercontent.com/Luna712/Luna712-CloudStream-Extensions/28885d17ceb7f24782b732b6056085c14c1fd027/repo.json",
    webUrl: "https://github.com/Luna712/Luna712-CloudStream-Extensions/",
    languages: "Multi",
    plugins: ["Dailymotion", "InternetArchive"],
  },
  {
    shortcode: "phisherrepo",
    name: "Phisher Extensions",
    repoUrl: "https://raw.githubusercontent.com/phisher98/cloudstream-extensions-phisher/refs/heads/builds/repo.json",
    webUrl: "https://github.com/phisher98/cloudstream-extensions-phisher",
    languages: "Hindi, English, Indian languages",
    plugins: ["AllMovieLand", "AllWish", "Anichi", "AniDb", "Anikage", "AniKoto", "Anilight", "Animeav1", "AnimeCloud", "AnimeDekho", "Animedubhindi", "Animekhor", "Animenosub", "AnimePahe", "Animesalt", "Animexin", "Anineko", "AniSnatch", "AniVortex", "Aniworld", "Anizone", "BanglaPlex", "Chikianimation", "Cinefreak", "Cinemacity", "Coflix", "Comix", "Desicinemas", "Donghuastream", "DoraBash", "DudeFilms", "Fibwatch", "Fivemovierulz", "FourKHDHub", "GoldenAudiobooks", "Goojara", "HDhub4u", "Hdmovie2", "HiAnime", "Hindmoviez", "Idlix", "IPTVPlayer", "IStreamFlare", "Jellyfin", "Kartoons", "Kickassanime", "Kisskh", "Latanime", "LayarKaca", "MassTamilan", "Megakino", "Microtv", "MovieBox", "Movies4u", "MPlayer", "MultiMovies", "Netcinez", "ObejrzyjTo", "OHLI24", "OnePace", "OneTouchTV", "Pencurimovie", "Pinoymoviepedia", "Piratexplay", "Pmsm", "PublicSportsIPTV", "QuickIPTV", "Reanime", "RingZ", "ShowBox", "StreamPlay", "StremioAddon", "StremioX", "SuperStream", "Tamilblasters", "ToonHub", "Toonstream", "ToonTales", "Topcartoons", "Topstreamfilm", "TorraStream", "UHDmovies", "Ultima", "XDMovies", "YTS", "Zinkmovies"],
    starred: ["StreamPlay"],
  },
  {
    shortcode: "cncv",
    name: "CNCVerse",
    repoUrl: "https://raw.githubusercontent.com/NivinCNC/CNCVerse-Cloud-Stream-Extension/refs/heads/builds/CNC.json",
    webUrl: "https://github.com/NivinCNC/CNCVerse-Cloud-Stream-Extension",
    languages: "Multi, Indian languages",
    plugins: ["AniKoto", "AnimeSuge", "Bilibili", "CastleTv", "CineTv", "CNC Verse", "CNC Verse Mobile", "Cricify", "DesiSerials", "DoFlix", "Einthusan", "GoldenAudiobook", "HDO", "HDrezka", "LibriVoxAudiobook", "LivXow", "M3UPlaylistPlayer", "MLSBD", "MovieBox", "MovieBoxProviderIN", "MovieLinkBD", "Moviezwap", "Pikashow", "PlayFy", "PlayZTV", "RadioIndia", "Rtally", "SKTech", "Sportzx", "StreamFlix", "SubscriptionManager", "TamilDhool", "Tamilian", "TamilUltra", "Watch32", "Xon"],
  },
  {
    shortcode: "saim",
    name: "SaimuelRepo",
    repoUrl: "https://raw.githubusercontent.com/saimuelbr/saimuelrepo/refs/heads/main/builds/repo.json",
    webUrl: "https://github.com/saimuelbr/saimuelrepo/",
    languages: "Portuguese",
    plugins: ["NetCine", "PobreFlix", "TopFilmes", "AnimesCloud", "MegaFlix", "UltraCine", "DonghuaNoSekai", "Doramas", "AnimesDigital", "OverFlix"],
  },
  {
    shortcode: "viet",
    name: "CloudStream Vietnamese",
    repoUrl: "https://gitlab.com/tearrs/cloudstream-vietnamese/-/raw/main/repo.json",
    webUrl: "https://gitlab.com/tearrs/cloudstream-vietnamese/-/tree/code",
    languages: "Vietnamese",
    plugins: ["Cross-Device Sync", "Fshare", "IPTV", "MonPlayer", "ViStream", "XtreamIPTV", "Stremio"],
  },
];

export interface WebProvider {
  id: string;
  name: string;
  description: string;
  // Enabled out of the box in this app.
  defaultOn: boolean;
}

export const WEB_PROVIDERS: WebProvider[] = [
  { id: "internetarchive", name: "Internet Archive", description: "Public-domain & classic movies · keyless search + direct mp4", defaultOn: true },
  { id: "youtube", name: "YouTube", description: "Live TV rows + trailers · Data API with quota guard", defaultOn: true },
  { id: "iptv", name: "IPTV (iptv-org)", description: "Hindi + English live playlists · free m3u", defaultOn: true },
];

const ENABLE_KEY = "auracast_providers_enabled";

export function loadEnabledProviders(): Record<string, boolean> {
  const defaults: Record<string, boolean> = {};
  for (const p of WEB_PROVIDERS) defaults[p.id] = p.defaultOn;
  try {
    const raw = localStorage.getItem(ENABLE_KEY);
    if (!raw) return defaults;
    return { ...defaults, ...(JSON.parse(raw) as Record<string, boolean>) };
  } catch {
    return defaults;
  }
}

export function saveEnabledProviders(map: Record<string, boolean>) {
  try {
    localStorage.setItem(ENABLE_KEY, JSON.stringify(map));
  } catch {}
}

// Playback prefs (CloudStream SettingsPlayer parity, wired into Cinema).
export interface PlaybackPrefs {
  speed: number;
  quality: "best" | "smallest";
  autoplayNext: boolean;
  subSize: "s" | "m" | "l";
}

const PREFS_KEY = "auracast_cinema_prefs";

export function loadPrefs(): PlaybackPrefs {
  const fallback: PlaybackPrefs = { speed: 1, quality: "best", autoplayNext: true, subSize: "m" };
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return fallback;
    return { ...fallback, ...(JSON.parse(raw) as Partial<PlaybackPrefs>) };
  } catch {
    return fallback;
  }
}

export function savePrefs(p: PlaybackPrefs) {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(p));
  } catch {}
}

// Custom repos installed from URL (CloudStream "install by URL" parity).
// Metadata only in web — .cs3 plugins need the Android app to execute.
export interface PluginEntry {
  name: string;
  version: string;
  url: string;
  icon?: string;
  description?: string;
}

export interface CustomRepo {
  url: string;
  name: string;
  plugins: PluginEntry[];
  at: number;
  error?: string;
}

// Pre-installed out of the box: CSX only, every plugin on.
// (Verified live plugin list; .cs3 files execute in the Android app.)
export const BUILT_IN_INSTALLS: CustomRepo[] = [
  {
    url: "https://raw.githubusercontent.com/SaurabhKaperwan/CSX/builds/CS.json",
    name: "Megix Repo (Hindi & English)",
    plugins: [
      { name: "Bollyflix", version: "33", url: "https://raw.githubusercontent.com/SaurabhKaperwan/CSX/builds/Bollyflix.cs3", icon: "/ext-icons/bollyflix.png", description: "Movies and Series upto 4K" },
      { name: "CineStream", version: "487", url: "https://raw.githubusercontent.com/SaurabhKaperwan/CSX/builds/CineStream.cs3", icon: "/ext-icons/cinestream.png", description: "One stop solution for Movies, Series, Anime, AsianDrama and Torrents" },
      { name: "MoviesDrive", version: "33", url: "https://raw.githubusercontent.com/SaurabhKaperwan/CSX/builds/MoviesDrive.cs3", icon: "/ext-icons/moviesdrive.png", description: "High Quality Movies and TV Shows" },
      { name: "Moviesmod", version: "33", url: "https://raw.githubusercontent.com/SaurabhKaperwan/CSX/builds/Moviesmod.cs3", icon: "/ext-icons/moviesmod.png", description: "Includes Topmovies" },
      { name: "VegaMovies", version: "82", url: "https://raw.githubusercontent.com/SaurabhKaperwan/CSX/builds/VegaMovies.cs3", icon: "/ext-icons/vegamovies.jpg", description: "Includes LuxMovies, Rogmovies" },
    ],
    at: 0,
  },
];

// Per-plugin enable state. Empty disabled set = all plugins pre-installed
// AND on by default.
const DISABLED_KEY = "auracast_plugins_disabled";

export function loadDisabledPlugins(): string[] {
  try {
    const raw = localStorage.getItem(DISABLED_KEY);
    const parsed = raw ? (JSON.parse(raw) as string[]) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function pluginKey(repoUrl: string, plugin: string): string {
  return `${repoUrl}::${plugin}`;
}

export function setPluginDisabled(repoUrl: string, plugin: string, disabled: boolean) {
  try {
    const key = pluginKey(repoUrl, plugin);
    const prev = loadDisabledPlugins().filter((k) => k !== key);
    if (disabled) prev.push(key);
    localStorage.setItem(DISABLED_KEY, JSON.stringify(prev));
  } catch {}
}

const CUSTOM_KEY = "auracast_custom_repos";

export function loadCustomRepos(): CustomRepo[] {
  try {
    const raw = localStorage.getItem(CUSTOM_KEY);
    const parsed = raw ? (JSON.parse(raw) as CustomRepo[]) : [];
    return Array.isArray(parsed) ? parsed.filter((r) => r && r.url) : [];
  } catch {
    return [];
  }
}

function saveCustomRepos(list: CustomRepo[]) {
  try {
    localStorage.setItem(CUSTOM_KEY, JSON.stringify(list));
  } catch {}
}

export async function installRepoFromUrl(url: string): Promise<CustomRepo> {
  const clean = url.trim();
  const res = await fetch(clean);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = (await res.json()) as {
    name?: string;
    plugins?: unknown;
    pluginLists?: string[];
  };
  // Repos either inline plugins[] or link pluginLists[] (CSX/Indflix style).
  let rawLists: string[] = [];
  if (Array.isArray(data.pluginLists)) rawLists = data.pluginLists.filter((u) => typeof u === "string");
  let rawPlugins: unknown[] = [];
  if (Array.isArray(data.plugins)) rawPlugins = data.plugins as unknown[];
  for (const listUrl of rawLists.slice(0, 6)) {
    try {
      const r = await fetch(listUrl);
      if (!r.ok) continue;
      const d = (await r.json()) as unknown;
      const items = Array.isArray(d) ? d : (d as { plugins?: unknown }).plugins;
      if (Array.isArray(items)) rawPlugins.push(...(items as unknown[]));
    } catch {}
  }
  const plugins: PluginEntry[] = rawPlugins
    .map((p) => {
      if (typeof p === "string") return { name: p, version: "", url: "" };
      const o = p as { name?: string; version?: string | number; url?: string };
      return { name: o.name || "", version: String(o.version ?? ""), url: o.url || "" };
    })
    .filter((p) => p.name)
    .slice(0, 150);
  const name =
    (typeof data.name === "string" && data.name) ||
    (() => {
      try {
        return new URL(clean).hostname;
      } catch {
        return clean.slice(0, 40);
      }
    })();
  const repo: CustomRepo = { url: clean, name: name || "Repo", plugins, at: Date.now() };
  saveCustomRepos([repo, ...loadCustomRepos().filter((r) => r.url !== clean)].slice(0, 20));
  return repo;
}

export function removeCustomRepo(url: string) {
  saveCustomRepos(loadCustomRepos().filter((r) => r.url !== url));
}

// Curated bootstrap set: the three manifests verified to resolve. CSX is
// served from builds/CS.json (the builds/CS.jsonb variant 404s), so that is
// the URL pinned here.
export interface CuratedRepo {
  name: string;
  url: string;
}

export const CURATED_REPOS: CuratedRepo[] = [
  {
    name: "Official CloudStream Repository",
    url: "https://raw.githubusercontent.com/recloudstream/extensions/master/repo.json",
  },
  {
    name: "CSX",
    url: "https://raw.githubusercontent.com/SaurabhKaperwan/CSX/builds/CS.json",
  },
  {
    name: "Indflix",
    url: "https://raw.githubusercontent.com/dipender98/Indflix/builds/repo.json",
  },
];

export interface BootstrapReport {
  repos: CustomRepo[];
  failed: { name: string; error: string }[];
}

// Installs (or refreshes) the curated set through the same
// installRepoFromUrl path a user-typed URL takes, so parsing, dedupe by URL
// and persistence stay in one place.
//
// Never touches the disabled-plugin set: a bootstrap must not flip anything
// the user has toggled. Custom repos are preserved — installRepoFromUrl
// prepends the fetched repo and keeps every other entry — and the dedupe
// below means a curated URL already present is still refreshed to its
// latest manifest rather than duplicated. Metadata only: .cs3 plugins are
// Android-side and open through the existing CloudStream bridge.
export async function bootstrapCuratedRepos(): Promise<BootstrapReport> {
  const installed: CustomRepo[] = [];
  const failed: { name: string; error: string }[] = [];
  for (const entry of CURATED_REPOS) {
    try {
      installed.push(await installRepoFromUrl(entry.url));
    } catch (e) {
      failed.push({ name: entry.name, error: e instanceof Error ? e.message : String(e) });
    }
  }
  return { repos: installed, failed };
}
