// Single source of truth for the YouTube Data API v3 key.
// Imported by YouTubeTV, TVHome hub rows, and anything else that calls
// the API directly — never hardcode the key in a page again.
//
// 2026-09-21: the previous key's *search* quota hit 429 (Live + Shorts
// both use /search), so rotation is now built in: YOUTUBE_API_KEY is the
// working key, YOUTUBE_API_KEYS lists fallbacks for ytApiFetch().
export const YOUTUBE_API_KEY = "AIzaSyAzYaKi9EuCEilolzQfWwr9hu5JRfAcJfQ";
const YOUTUBE_API_KEYS_FALLBACK = "AIzaSyBTbhX6g1vHrrXxfXvnICet7deUeH2eN98";
export const YOUTUBE_API_KEYS = [YOUTUBE_API_KEY, YOUTUBE_API_KEYS_FALLBACK];

// Fetch wrapper that rotates keys on quota/rate errors (403/429).
// Pass a URL built with any of the known keys; the key param is swapped.
export async function ytApiFetch(input: string, init?: RequestInit): Promise<Response> {
  let lastRes: Response | null = null;
  for (const key of YOUTUBE_API_KEYS) {
    const url = input.replace(/([?&])key=[^&]*/, `$1key=${key}`);
    if (!/[?&]key=/.test(url)) {
      lastRes = await fetch(`${url}${url.includes("?") ? "&" : "?"}key=${key}`, init);
    } else {
      lastRes = await fetch(url, init);
    }
    if (lastRes.status !== 403 && lastRes.status !== 429) return lastRes;
  }
  return lastRes as Response;
}

// Central kill-switch for YouTube Data API traffic (quota protection).
//
// YT_API_PAUSED = true  -> every loader below returns empty immediately:
//   zero quota burned, UI shows paused/empty states from local data only.
// Flip to false (or run localStorage.setItem('aura_yt_paused','0') in the
// console + reload) to resume live fetching. '1' forces pause.
export const YT_API_PAUSED = false;

// The /next YouTube picks row stays paused until explicitly resumed,
// independent of the main switch above.
export const YT_ROW_PAUSED = true;

export function isYtApiPaused(): boolean {
  try {
    const v = localStorage.getItem("aura_yt_paused");
    if (v === "0" || v === "false") return false;
    if (v === "1" || v === "true") return true;
  } catch {
    // storage unavailable — fall through to the constant
  }
  return YT_API_PAUSED;
}
