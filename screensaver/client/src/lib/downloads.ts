// Downloads engine (mirrors CloudStream ui/download): queued fetch with
// progress, blobs persisted in IndexedDB for real offline playback,
// metadata in localStorage. Works wherever CORS allows (archive.org *).

export interface OfflineEntry {
  id: string;
  title: string;
  poster: string;
  year: string;
  label: string;
  bytes: number;
  at: number;
}

const META_KEY = "auracast_cinema_offline";
const DB_NAME = "auracast-cinema";
const STORE = "files";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    try {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        req.result.createObjectStore(STORE);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    } catch (e) {
      reject(e);
    }
  });
}

export function loadOffline(): OfflineEntry[] {
  try {
    const raw = localStorage.getItem(META_KEY);
    const parsed = raw ? (JSON.parse(raw) as OfflineEntry[]) : [];
    return Array.isArray(parsed) ? parsed.filter((e) => e && e.id) : [];
  } catch {
    return [];
  }
}

function saveOfflineMeta(list: OfflineEntry[]) {
  try {
    localStorage.setItem(META_KEY, JSON.stringify(list));
  } catch {}
}

export async function idbHas(id: string): Promise<boolean> {
  try {
    const db = await openDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE, "readonly");
      const req = tx.objectStore(STORE).get(id);
      req.onsuccess = () => resolve(!!req.result);
      req.onerror = () => resolve(false);
    });
  } catch {
    return false;
  }
}

export async function idbGetUrl(id: string): Promise<string | null> {
  try {
    const db = await openDb();
    const blob = await new Promise<Blob | null>((resolve) => {
      const tx = db.transaction(STORE, "readonly");
      const req = tx.objectStore(STORE).get(id);
      req.onsuccess = () => resolve((req.result as Blob) || null);
      req.onerror = () => resolve(null);
    });
    if (!blob) return null;
    return URL.createObjectURL(blob);
  } catch {
    return null;
  }
}

async function idbPut(id: string, blob: Blob): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).put(blob, id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function idbDelete(id: string): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {}
  saveOfflineMeta(loadOffline().filter((e) => e.id !== id));
}

// Queued download with progress. Only one at a time; returns the entry.
export async function downloadToOffline(
  entry: Omit<OfflineEntry, "bytes" | "at">,
  url: string,
  onProgress: (pct: number) => void
): Promise<OfflineEntry> {
  const res = await fetch(url);
  if (!res.ok || !res.body) throw new Error(`HTTP ${res.status}`);
  const total = Number(res.headers.get("content-length") || 0);
  const reader = res.body.getReader();
  const chunks: BlobPart[] = [];
  let received = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    received += value.length;
    if (total > 0) onProgress(Math.min(99, Math.round((received / total) * 100)));
  }
  const blob = new Blob(chunks, { type: "video/mp4" });
  // Evict oldest first if the store is under pressure is left to the
  // browser; a single huge file failing throws QuotaExceededError.
  await idbPut(entry.id, blob);
  const full: OfflineEntry = { ...entry, bytes: blob.size, at: Date.now() };
  saveOfflineMeta([full, ...loadOffline().filter((e) => e.id !== entry.id)].slice(0, 30));
  onProgress(100);
  return full;
}

export async function estimateOfflineUsage(): Promise<string> {
  try {
    const nav = navigator as Navigator & { storage?: { estimate?: () => Promise<{ usage?: number }> } };
    const est = await nav.storage?.estimate?.();
    const bytes = est?.usage || 0;
    if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB used`;
    if (bytes < 1024 * 1024 * 1024) return `${Math.round(bytes / 1024 / 1024)} MB used`;
    return `${(bytes / 1024 / 1024 / 1024).toFixed(1)} GB used`;
  } catch {
    return "";
  }
}
