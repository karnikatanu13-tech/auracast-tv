// OTT platform bridge (HTML main app → optional native OTT module).
//
// Dependency direction: HTML ─▶ bridge ─▶ Android OTT. Never the reverse:
// this file must not import any native/Kotlin symbols. On platforms
// without the native module `window.OTT` is simply undefined and every
// helper degrades to a safe "available on Android" state (no crashes).

// Shared, platform-neutral media shape. Understood by the HTML app no
// matter the source (YouTube, Android OTT, local media, other providers).
export interface MediaItem {
  id: string;
  title: string;
  poster?: string;
  backdrop?: string;
  provider?: string;
  // Playback progress as a 0..1 fraction, duration in seconds.
  progress?: number;
  duration?: number;
}

interface OttNative {
  open(): void;
  close(): void;
  isAvailable(): boolean;
  reportContinue(json: string): void;
}

declare global {
  interface Window {
    OTT?: OttNative;
  }
}

/** True only inside the Android shell with the OTT module present. */
export function ottAvailable(): boolean {
  try {
    return !!window.OTT && window.OTT.isAvailable();
  } catch {
    return false;
  }
}

/** Launch the native OTT module. Returns false when unavailable. */
export function ottOpen(): boolean {
  try {
    if (ottAvailable()) {
      window.OTT!.open();
      return true;
    }
  } catch {
    // fall through to safe state
  }
  return false;
}

/** Close the native OTT module (system Back also works). */
export function ottClose(): void {
  try {
    window.OTT?.close();
  } catch {
    // unavailable — nothing to close
  }
}

/** Report continuation items to the native module (best-effort). */
export function ottReportContinue(items: MediaItem[]): void {
  try {
    window.OTT?.reportContinue(JSON.stringify(items));
  } catch {
    // unavailable — local state remains the source of truth
  }
}
