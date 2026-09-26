// Single source of truth for the YouTube Data API v3 key.
// Imported by YouTubeTV, TVHome hub rows, and anything else that calls
// the API directly — never hardcode the key in a page again.
//
// 2026-09-21: the previous key's *search* quota hit 429 (Live + Shorts
// both use /search), so rotation is now built in: YOUTUBE_API_KEY is the
// working key, YOUTUBE_API_KEYS lists fallbacks for ytApiFetch().
export const YOUTUBE_API_KEY = "AIzaSyBTbhX6g1vHrrXxfXvnICet7deUeH2eN98";
const YOUTUBE_API_KEYS_FALLBACK = "AIzaSyAzYaKi9EuCEilolzQfWwr9hu5JRfAcJfQ";
export const YOUTUBE_API_KEYS = [YOUTUBE_API_KEY, YOUTUBE_API_KEYS_FALLBACK];

// Fetch wrapper that rotates keys on quota/rate errors (403/429).
// Pass a URL built with any of the known keys; the key param is swapped.
//
// 2026-09-26: rotation also covers a *rejected key* (400 "API key not valid"
// on a deleted/rotated key, 401 on an API that refuses keys). YOUTUBE_API_KEY
// had died that way and 400 was classed as a permanent answer, so every call
// returned the dead key's error without ever reaching the working fallback.
// A rejected key gets exactly one more key — not the full retry ladder — or a
// genuinely malformed query would fan out to every key and burn quota.
export async function ytApiFetch(input: string, init?: RequestInit): Promise<Response> {
  let lastError: unknown = null;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    for (let i = 0; i < YOUTUBE_API_KEYS.length; i += 1) {
      const key = YOUTUBE_API_KEYS[i];
      try {
        const url = input.replace(/([?&])key=[^&]*/, `$1key=${key}`);
        const requestUrl = /[?&]key=/.test(url)
          ? url
          : `${url}${url.includes("?") ? "&" : "?"}key=${key}`;
        const res = await fetch(requestUrl, init);
        const transient = res.status === 403 || res.status === 408 || res.status === 429 || res.status >= 500;
        const keyRejected = res.status === 400 || res.status === 401;
        if (keyRejected && i + 1 < YOUTUBE_API_KEYS.length) continue;
        if (!transient || attempt === 2) return res;
      } catch (error) {
        lastError = error;
        if (attempt === 2) throw error;
      }
    }
    await new Promise((resolve) => setTimeout(resolve, 250 * 2 ** attempt));
  }
  if (lastError) throw lastError;
  throw new Error("YouTube API request failed");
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
