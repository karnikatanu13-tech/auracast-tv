// Single source of truth for the YouTube Data API v3 key.
// Imported by YouTubeTV, TVHome hub rows, and anything else that calls
// the API directly — never hardcode the key in a page again.
export const YOUTUBE_API_KEY = "AIzaSyBTbhX6g1vHrrXxfXvnICet7deUeH2eN98";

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
