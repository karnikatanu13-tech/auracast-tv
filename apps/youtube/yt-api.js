/**
 * YouTube Data API v3 Client & Personal Library State Engine
 *
 * Pure-live client: every video, search result, detail, and comment
 * is fetched from YouTube Data API v3 via the `/api/yt/*` server proxy.
 * No hardcoded video catalog. Empty array / null on API failure —
 * the UI renders the error state instead of fake offline videos.
 */

import { CATEGORY_QUERIES, TOPICS } from './yt-fallback-data.js';

export { TOPICS };

// Single source of truth for the default key. User override via
// Settings modal or server yt-config.json takes precedence at runtime,
// but this hardcoded key is always the fallback so the app works OOTB.
export const HARDCODED_YOUTUBE_API_KEY = 'AIzaSyBTbhX6g1vHrrXxfXvnICet7deUeH2eN98';

// Central kill-switch (quota protection while testing).
// Live by default; pause with localStorage.setItem('aura_yt_paused','1').
function isYtPaused() {
  try {
    const v = localStorage.getItem('aura_yt_paused');
    if (v === '0' || v === 'false') return false;
    if (v === '1' || v === 'true') return true;
  } catch {}
  return false;
}

export class YouTubeService {
  constructor() {
    let stored = '';
    try {
      stored = localStorage.getItem('aura_yt_api_key') || '';
    } catch {
      stored = '';
    }
    this.apiKey = (stored || '').trim() || HARDCODED_YOUTUBE_API_KEY;
    this.useLiveApi = Boolean(this.apiKey);
  }

  setApiKey(key) {
    this.apiKey = (key || '').trim() || HARDCODED_YOUTUBE_API_KEY;
    try {
      if (key && key.trim()) {
        localStorage.setItem('aura_yt_api_key', this.apiKey);
      } else {
        localStorage.removeItem('aura_yt_api_key');
        // Clearing restores the hardcoded default, live mode stays on.
        this.apiKey = HARDCODED_YOUTUBE_API_KEY;
      }
    } catch {
      // storage unavailable (private mode) — keep in-memory key
    }
    this.useLiveApi = Boolean(this.apiKey);
  }

  resetToDefaultKey() {
    try {
      localStorage.removeItem('aura_yt_api_key');
    } catch {}
    this.apiKey = HARDCODED_YOUTUBE_API_KEY;
    this.useLiveApi = true;
  }

  getApiKey() {
    return this.apiKey;
  }

  /**
   * Fetch most popular or categorized videos — live only.
   */
  async getVideos(category = 'all', maxResults = 24) {
    if (isYtPaused() || !this.useLiveApi || !this.apiKey) return [];

    const norm = (category || 'all').toLowerCase();

    // Generic feed → mostPopular chart (fast, quota-cheap)
    if (norm === 'all' || norm === 'trending') {
      try {
        const url = `/api/yt/videos?category=${encodeURIComponent(norm)}&maxResults=${maxResults}&key=${encodeURIComponent(this.apiKey)}`;
        const res = await fetch(url);
        if (res.ok) {
          const data = await res.json();
          if (data && data.items && data.items.length > 0) {
            return this.transformApiVideos(data.items, norm);
          }
        } else {
          console.warn('[YouTubeService] getVideos HTTP', res.status);
        }
      } catch (err) {
        console.warn('[YouTubeService] Live API fetch failed:', err);
      }
      return [];
    }

    // Topic feed → live search with the topic's query, then hydrate
    const query = CATEGORY_QUERIES[norm] || norm;
    try {
      const searchUrl = `/api/yt/search?q=${encodeURIComponent(query)}&type=video,channel&filter=all&key=${encodeURIComponent(this.apiKey)}`;
      const res = await fetch(searchUrl);
      if (!res.ok) {
        console.warn('[YouTubeService] category search HTTP', res.status);
        return [];
      }
      const data = await res.json();
      const items = (data && data.items) || [];
      if (items.length === 0) return [];
      return this.transformApiSearchResults(items, norm);
    } catch (err) {
      console.warn('[YouTubeService] Live category fetch failed:', err);
      return [];
    }
  }

  /**
   * Search YouTube videos & channels — live only.
   */
  async search(query, filter = 'all') {
    const q = (query || '').trim();
    if (!q) return this.getVideos('all');
    if (isYtPaused() || !this.useLiveApi || !this.apiKey) return [];

    try {
      const url = `/api/yt/search?q=${encodeURIComponent(q)}&type=video,channel&filter=${encodeURIComponent(filter)}&key=${encodeURIComponent(this.apiKey)}`;
      const res = await fetch(url);
      if (!res.ok) {
        console.warn('[YouTubeService] search HTTP', res.status);
        return [];
      }
      const data = await res.json();
      const items = (data && data.items) || [];
      if (items.length === 0) return [];
      return this.transformApiSearchResults(items, 'search');
    } catch (err) {
      console.warn('[YouTubeService] Live API search failed:', err);
      return [];
    }
  }

  /**
   * Fetch details for a specific video — live only, null when unavailable.
   */
  async getVideoDetails(videoId) {
    if (!videoId || isYtPaused() || !this.useLiveApi || !this.apiKey) return null;
    try {
      const url = `/api/yt/videos?id=${encodeURIComponent(videoId)}&key=${encodeURIComponent(this.apiKey)}`;
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        if (data && data.items && data.items[0]) {
          const transformed = this.transformApiVideos(data.items, 'detail');
          return transformed[0] || null;
        }
      }
    } catch (err) {
      console.warn('[YouTubeService] Live details failed:', err);
    }
    return null;
  }

  /**
   * Fetch comments for video — live only, [] when unavailable.
   */
  async getComments(videoId) {
    if (!videoId || isYtPaused() || !this.useLiveApi || !this.apiKey) return [];
    try {
      const url = `/api/yt/comments?videoId=${encodeURIComponent(videoId)}&key=${encodeURIComponent(this.apiKey)}`;
      const res = await fetch(url);
      if (!res.ok) return [];
      const data = await res.json();
      if (data && data.items) {
        return data.items.map(item => {
          const top = item.snippet?.topLevelComment?.snippet || {};
          return {
            author: top.authorDisplayName || 'Anonymous',
            avatar: top.authorProfileImageUrl || '',
            time: this.formatRelativeTime(top.publishedAt),
            likes: this.formatCount(top.likeCount || 0),
            text: top.textDisplay || ''
          };
        }).filter(c => c.text);
      }
    } catch (err) {
      console.warn('[YouTubeService] Live comments failed:', err);
    }
    return [];
  }

  // --- Data Transformers (live items only, no synthetic fallbacks) ---

  transformApiVideos(items, category = 'trending') {
    return (items || [])
      .map(item => {
        const rawId = typeof item.id === 'string' ? item.id : (item.id?.videoId || '');
        if (!rawId || rawId.length < 5) return null;
        const snip = item.snippet || {};
        const stats = item.statistics || {};
        const cd = item.contentDetails || {};

        const thumb = snip.thumbnails?.maxres?.url || snip.thumbnails?.high?.url || snip.thumbnails?.medium?.url || `https://img.youtube.com/vi/${rawId}/hqdefault.jpg`;
        const durationSec = this.parseDuration(cd.duration || '');

        return {
          id: rawId,
          title: snip.title || 'Untitled Video',
          channelTitle: snip.channelTitle || 'Unknown Channel',
          channelId: snip.channelId || '',
          // Channel avatars need a separate channels.list call; derive a
          // per-video placeholder from the video thumbnail instead of a
          // hardcoded stock photo so every avatar tracks its own video.
          channelAvatar: `https://img.youtube.com/vi/${rawId}/default.jpg`,
          subscribers: stats.subscriberCount ? this.formatCount(stats.subscriberCount) + ' subscribers' : 'Verified Channel',
          thumbnail: thumb,
          backdrop: thumb,
          duration: durationSec > 0 ? this.formatDuration(durationSec) : 'HD',
          durationSec,
          viewCount: stats.viewCount ? this.formatCount(stats.viewCount) + ' views' : 'Popular',
          likeCount: this.formatCount(stats.likeCount || 0),
          publishedAt: this.formatRelativeTime(snip.publishedAt),
          category,
          is4K: cd.definition === 'hd',
          description: snip.description || '',
          tags: snip.tags || []
        };
      })
      .filter(Boolean);
  }

  transformApiSearchResults(items, category = 'search') {
    return (items || [])
      .map(item => {
        const rawId = item.id?.videoId || (typeof item.id === 'string' ? item.id : '');
        if (!rawId || rawId.length < 5) return null;
        const snip = item.snippet || {};
        const thumb = snip.thumbnails?.high?.url || snip.thumbnails?.medium?.url || `https://img.youtube.com/vi/${rawId}/hqdefault.jpg`;

        return {
          id: rawId,
          title: snip.title || 'Search Result',
          channelTitle: snip.channelTitle || 'Unknown Channel',
          channelId: snip.channelId || '',
          channelAvatar: `https://img.youtube.com/vi/${rawId}/default.jpg`,
          subscribers: 'Verified Channel',
          thumbnail: thumb,
          backdrop: thumb,
          duration: 'HD',
          durationSec: 0,
          viewCount: 'Popular',
          likeCount: '',
          publishedAt: this.formatRelativeTime(snip.publishedAt),
          category,
          is4K: false,
          description: snip.description || '',
          tags: []
        };
      })
      .filter(Boolean);
  }

  parseDuration(iso) {
    if (!iso) return 0;
    const match = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
    if (!match) return 0;
    const hours = parseInt(match[1] || '0', 10);
    const mins = parseInt(match[2] || '0', 10);
    const secs = parseInt(match[3] || '0', 10);
    return hours * 3600 + mins * 60 + secs;
  }

  formatDuration(seconds) {
    if (!seconds || seconds <= 0) return '0:00';
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = Math.floor(seconds % 60);
    if (hrs > 0) {
      return `${hrs}:${mins < 10 ? '0' : ''}${mins}:${secs < 10 ? '0' : ''}${secs}`;
    }
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  }

  formatCount(count) {
    const num = Number(count) || 0;
    if (num >= 1_000_000_000) return (num / 1_000_000_000).toFixed(1) + 'B';
    if (num >= 1_000_000) return (num / 1_000_000).toFixed(1) + 'M';
    if (num >= 1_000) return (num / 1_000).toFixed(1) + 'K';
    return String(num);
  }

  formatRelativeTime(dateStr) {
    if (!dateStr) return 'Recently';
    const date = new Date(dateStr);
    const diff = (Date.now() - date.getTime()) / 1000;
    if (Number.isNaN(diff) || diff < 0) return 'Recently';
    if (diff < 3600) return `${Math.max(1, Math.floor(diff / 60))}m ago`;
    if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
    if (diff < 2592000) return `${Math.floor(diff / 86400)}d ago`;
    if (diff < 31536000) return `${Math.floor(diff / 2592000)}mo ago`;
    return `${Math.floor(diff / 31536000)}y ago`;
  }
}

/**
 * Personal TV Library Manager (History, Watch Later, Liked, Subscriptions)
 * Stores only the user's own activity — never a hardcoded catalog.
 */
export class PersonalLibrary {
  constructor() {
    this.HISTORY_KEY = 'aura_yt_history';
    this.WATCH_LATER_KEY = 'aura_yt_watchlater';
    this.LIKED_KEY = 'aura_yt_liked';
    this.SUBS_KEY = 'aura_yt_subscriptions';
  }

  _get(key) {
    try {
      return JSON.parse(localStorage.getItem(key) || '[]');
    } catch {
      return [];
    }
  }

  _set(key, items) {
    localStorage.setItem(key, JSON.stringify(items));
  }

  // --- Watch History ---
  getHistory() {
    return this._get(this.HISTORY_KEY);
  }

  addToHistory(video, resumeTime = 0) {
    if (!video || !video.id) return;
    let list = this.getHistory().filter(v => v.id !== video.id);
    list.unshift({ ...video, resumeTime, watchedAt: Date.now() });
    if (list.length > 50) list = list.slice(0, 50);
    this._set(this.HISTORY_KEY, list);
  }

  clearHistory() {
    this._set(this.HISTORY_KEY, []);
  }

  // --- Watch Later ---
  getWatchLater() {
    return this._get(this.WATCH_LATER_KEY);
  }

  isWatchLater(videoId) {
    return this.getWatchLater().some(v => v.id === videoId);
  }

  toggleWatchLater(video) {
    if (!video || !video.id) return false;
    let list = this.getWatchLater();
    const exists = list.some(v => v.id === video.id);
    if (exists) {
      list = list.filter(v => v.id !== video.id);
    } else {
      list.unshift(video);
    }
    this._set(this.WATCH_LATER_KEY, list);
    return !exists;
  }

  // --- Liked Videos ---
  getLiked() {
    return this._get(this.LIKED_KEY);
  }

  isLiked(videoId) {
    return this.getLiked().some(v => v.id === videoId);
  }

  toggleLiked(video) {
    if (!video || !video.id) return false;
    let list = this.getLiked();
    const exists = list.some(v => v.id === video.id);
    if (exists) {
      list = list.filter(v => v.id !== video.id);
    } else {
      list.unshift(video);
    }
    this._set(this.LIKED_KEY, list);
    return !exists;
  }

  // --- Subscriptions ---
  getSubscriptions() {
    return this._get(this.SUBS_KEY);
  }

  isSubscribed(channelTitle) {
    return this.getSubscriptions().some(s => s.channelTitle === channelTitle);
  }

  toggleSubscription(channelTitle, channelAvatar = '') {
    if (!channelTitle) return false;
    let list = this.getSubscriptions();
    const exists = list.some(s => s.channelTitle === channelTitle);
    if (exists) {
      list = list.filter(s => s.channelTitle !== channelTitle);
    } else {
      list.push({ channelTitle, channelAvatar, subscribedAt: Date.now() });
    }
    this._set(this.SUBS_KEY, list);
    return !exists;
  }
}
