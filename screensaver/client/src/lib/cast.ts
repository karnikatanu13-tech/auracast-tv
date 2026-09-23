// Chromecast sender (experimental). Uses the v1 sender API against the
// Default Media Receiver (handles mp4 + HLS). localhost counts as a
// secure context so this works in dev; needs a real Cast target nearby.

let session: any = null;
let sdkReady: Promise<boolean> | null = null;
let initialized = false;

export function castSupported(): boolean {
  try {
    return typeof window !== "undefined" && typeof navigator !== "undefined" && !/iPhone|iPad/i.test(navigator.userAgent);
  } catch {
    return false;
  }
}

function loadSdk(): Promise<boolean> {
  if (sdkReady) return sdkReady;
  sdkReady = new Promise((resolve) => {
    try {
      const w = window as any;
      if (w.chrome?.cast?.ApiConfig) return resolve(true);
      w.__onGCastApiAvailable = (loaded: boolean) => resolve(!!loaded && !!w.chrome?.cast?.ApiConfig);
      const tag = document.createElement("script");
      tag.src = "https://www.gstatic.com/cv/js/sender/v1/cast_sender.js?loadCastFramework=0";
      tag.async = true;
      tag.onerror = () => resolve(false);
      document.head.appendChild(tag);
      window.setTimeout(() => resolve(!!w.chrome?.cast?.ApiConfig), 9000);
    } catch {
      resolve(false);
    }
  });
  return sdkReady;
}

async function ensureSession(): Promise<any> {
  const cast = (window as any).chrome.cast;
  if (!initialized) {
    await new Promise<void>((res, rej) => {
      try {
        const sessionRequest = new cast.SessionRequest(cast.media.DEFAULT_MEDIA_RECEIVER_APP_ID);
        const apiConfig = new cast.ApiConfig(
          sessionRequest,
          (s: any) => {
            session = s;
          },
          () => {},
          cast.AutoJoinPolicy.ORIGIN_SCOPED
        );
        cast.initialize(
          apiConfig,
          () => {
            initialized = true;
            res();
          },
          (e: any) => rej(e)
        );
      } catch (e) {
        rej(e);
      }
    });
  }
  if (session) return session;
  session = await new Promise((res, rej) => {
    try {
      cast.requestSession(
        (s: any) => res(s),
        (e: any) => rej(e)
      );
    } catch (e) {
      rej(e);
    }
  });
  return session;
}

export async function castMedia(opts: { url: string; title: string; poster?: string; contentType?: string }): Promise<void> {
  const ok = await loadSdk();
  const cast = (window as any)?.chrome?.cast;
  if (!ok || !cast) throw new Error("Cast SDK unavailable — try Chrome on the same Wi-Fi");
  const s = await ensureSession();
  const type = opts.contentType || (/\.mp4($|\?)/i.test(opts.url) ? "video/mp4" : "application/x-mpegURL");
  const mediaInfo = new cast.media.MediaInfo(opts.url, type);
  const meta = new cast.media.GenericMediaMetadata();
  meta.title = opts.title;
  if (opts.poster) meta.images = [new cast.Image(opts.poster)];
  mediaInfo.metadata = meta;
  await s.loadMedia(new cast.media.LoadRequest(mediaInfo));
}
