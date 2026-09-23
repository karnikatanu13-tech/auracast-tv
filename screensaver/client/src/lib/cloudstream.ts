// CloudStream Android deep links (verified against the app's manifest +
// source: AccountSelectActivity, RepositoryManager, TvChannelUtils).
// All schemes are BROWSABLE — callable straight from this web hub on
// Android. Anywhere else they no-op with a hint.

export function isAndroid(): boolean {
  try {
    return /android/i.test(navigator.userAgent);
  } catch {
    return false;
  }
}

function openScheme(url: string): boolean {
  try {
    window.location.href = url;
    return true;
  } catch {
    return false;
  }
}

// Cold-open the CloudStream app (TvChannelUtils uses this exact form).
export function openCloudStreamApp(): boolean {
  return openScheme("cloudstreamapp://open");
}

// In-app search across all its providers.
export function csSearch(query: string): boolean {
  const q = query.trim().slice(0, 80);
  if (!q) return false;
  return openScheme(`cloudstreamsearch://${encodeURIComponent(q)}`);
}

// Install an extension repo (shortcode page shows the same flow).
export function csInstallRepo(repoUrl: string): boolean {
  const clean = repoUrl.trim();
  if (!clean) return false;
  const stripped = clean.replace(/^https?:\/\//, "");
  return openScheme(`cloudstreamrepo://${stripped}`);
}

// Hand a direct stream URL to its player.
export function csPlayStream(url: string, name: string): boolean {
  if (!url) return false;
  return openScheme(`cloudstreamplayer://${encodeURIComponent(url)}?name=${encodeURIComponent(name.slice(0, 60))}`);
}
