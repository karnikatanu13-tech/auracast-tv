/**
 * YouTube TV (Leanback) Application Engine
 * Integrates YouTube Data API v3, YouTube IFrame Player API, 2D Spatial Navigation,
 * WebSocket AuraCast Phone Controller sync, and Personal TV Library.
 */

import { YouTubeService, PersonalLibrary } from './yt-api.js';
import { SpatialFocusEngine } from '/shared/navigation/spatial.js';
import { EventTypes, parseMessage, serializeMessage } from '/shared/protocol/protocol.js';
import { enforceFullscreen, mountFullscreenButton } from '/shared/fullscreen/fullscreen.js';

// Project rule: every page opens in fullscreen.
enforceFullscreen();
mountFullscreenButton();

class YouTubeTVApp {
  constructor() {
    this.yt = new YouTubeService();
    this.library = new PersonalLibrary();
    this.activeView = 'home';
    this.activeTopic = 'all';

    // Current Search State
    this.searchQuery = '';
    this.searchFilter = 'all';

    // Video Player State
    this.player = null;
    this.currentVideo = null;
    this.isPlaying = false;
    this.playerHudTimeout = null;
    this.playerTickInterval = null;

    // WebSocket Remote State
    this.ws = null;

    this.initSpatialNav();
    this.initDOM();
    this.initWebSocket();
    this.initClock();
    this.loadHomeData();
    this.updateApiStatusBadge();
  }

  // ==========================================================================
  // 1. Spatial Navigation (10-Foot D-Pad / Remote Navigation)
  // ==========================================================================
  initSpatialNav() {
    this.spatialNav = new SpatialFocusEngine({
      root: document.body,
      onFocusChange: (el) => {
        // Spatial engine handles .focused class
      },
      onSelect: (el) => {
        if (el) el.click();
      },
      onBack: () => {
        this.handleBack();
      },
      onHome: () => {
        this.switchView('home');
      }
    });

    // Keyboard bindings for TV hardware remote & PC
    window.addEventListener('keydown', (e) => {
      // In video player mode, space / media keys control playback
      const playerModal = document.getElementById('yt-player-modal');
      const isPlayerOpen = playerModal && playerModal.classList.contains('active');

      if (isPlayerOpen) {
        this.resetPlayerHudTimer();

        if (e.key === ' ' || e.code === 'Space') {
          e.preventDefault();
          this.togglePlayPause();
          return;
        }
        if (e.key === 'ArrowLeft' && e.altKey) {
          e.preventDefault();
          this.seekRelative(-10);
          return;
        }
        if (e.key === 'ArrowRight' && e.altKey) {
          e.preventDefault();
          this.seekRelative(10);
          return;
        }
        if (e.key === 'Escape' || e.key === 'Backspace') {
          e.preventDefault();
          this.closePlayer();
          return;
        }
      }

      switch (e.key) {
        case 'ArrowUp':
          e.preventDefault();
          this.spatialNav.navigate('UP');
          break;
        case 'ArrowDown':
          e.preventDefault();
          this.spatialNav.navigate('DOWN');
          break;
        case 'ArrowLeft':
          e.preventDefault();
          this.spatialNav.navigate('LEFT');
          break;
        case 'ArrowRight':
          e.preventDefault();
          this.spatialNav.navigate('RIGHT');
          break;
        case 'Enter':
          e.preventDefault();
          if (this.spatialNav.currentFocused) {
            this.spatialNav.currentFocused.click();
          }
          break;
        case 'Escape':
        case 'Backspace':
          // If in search input or input focused, don't hijack unless TV back is intended
          if (document.activeElement?.tagName === 'INPUT' && e.key === 'Backspace') {
            return;
          }
          e.preventDefault();
          this.handleBack();
          break;
      }
    });

    // Initial focus on Home logo
    setTimeout(() => {
      const defaultFocus = document.getElementById('dock-logo-btn') || document.querySelector('.focusable');
      if (defaultFocus) this.spatialNav.focus(defaultFocus);
    }, 200);
  }

  handleBack() {
    const commentsDrawer = document.getElementById('comments-drawer');
    if (commentsDrawer && commentsDrawer.classList.contains('open')) {
      commentsDrawer.classList.remove('open');
      return;
    }

    const playerModal = document.getElementById('yt-player-modal');
    if (playerModal && playerModal.classList.contains('active')) {
      this.closePlayer();
      return;
    }

    const settingsModal = document.getElementById('modal-settings');
    if (settingsModal && settingsModal.classList.contains('active')) {
      settingsModal.classList.remove('active');
      return;
    }

    if (this.activeView !== 'home') {
      this.switchView('home');
    }
  }

  // ==========================================================================
  // 2. DOM Events & Navigation Dock
  // ==========================================================================
  initDOM() {
    // Dock Navigation Buttons
    document.querySelectorAll('.dock-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const view = btn.getAttribute('data-view');
        if (view) {
          this.switchView(view);
        } else if (btn.id === 'nav-settings') {
          this.openSettings();
        } else if (btn.id === 'nav-exit-tv') {
          window.location.href = '/tv';
        }
      });
    });

    // Expand dock on focus/hover
    const dock = document.getElementById('yt-dock');
    dock.addEventListener('mouseenter', () => dock.classList.add('expanded'));
    dock.addEventListener('mouseleave', () => dock.classList.remove('expanded'));
    dock.addEventListener('focusin', () => dock.classList.add('expanded'));
    dock.addEventListener('focusout', (e) => {
      if (!dock.contains(e.relatedTarget)) {
        dock.classList.remove('expanded');
      }
    });

    // Topic Pills in Header
    document.querySelectorAll('.topic-pill').forEach(pill => {
      pill.addEventListener('click', () => {
        document.querySelectorAll('.topic-pill').forEach(p => p.classList.remove('active'));
        pill.classList.add('active');
        const topic = pill.getAttribute('data-topic');
        if (topic) {
          this.activeTopic = topic;
          this.filterHomeByTopic(topic);
        }
      });
    });

    // Hero Buttons
    document.getElementById('hero-btn-play')?.addEventListener('click', () => {
      if (this.currentHeroVideo) {
        this.openPlayer(this.currentHeroVideo);
      }
    });

    document.getElementById('hero-btn-later')?.addEventListener('click', () => {
      if (this.currentHeroVideo) {
        const added = this.library.toggleWatchLater(this.currentHeroVideo);
        this.showToast(added ? 'Saved to Watch Later' : 'Removed from Watch Later');
      }
    });

    // Virtual TV Keyboard Buttons
    document.querySelectorAll('.key-btn').forEach(keyBtn => {
      keyBtn.addEventListener('click', () => {
        const key = keyBtn.getAttribute('data-key');
        this.handleVirtualKey(key);
      });
    });

    // Clear Search Query Button
    document.getElementById('btn-clear-query')?.addEventListener('click', () => {
      this.searchQuery = '';
      this.updateSearchDisplay();
      this.renderSearchResults([]);
    });

    // Search Filter Pills
    document.querySelectorAll('[data-search-filter]').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('[data-search-filter]').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        this.searchFilter = btn.getAttribute('data-search-filter') || 'all';
        if (this.searchQuery) {
          this.executeSearch(this.searchQuery);
        }
      });
    });

    // Player HUD Controls
    document.getElementById('btn-close-player')?.addEventListener('click', () => this.closePlayer());
    document.getElementById('btn-ctrl-play')?.addEventListener('click', () => this.togglePlayPause());
    document.getElementById('btn-ctrl-rewind')?.addEventListener('click', () => this.seekRelative(-10));
    document.getElementById('btn-ctrl-forward')?.addEventListener('click', () => this.seekRelative(10));

    // Player HUD Actions
    document.getElementById('btn-hud-like')?.addEventListener('click', () => {
      if (this.currentVideo) {
        const isLiked = this.library.toggleLiked(this.currentVideo);
        this.updateLikeButtonUI(isLiked);
        this.showToast(isLiked ? 'Added to Liked Videos' : 'Removed from Liked Videos');
      }
    });

    document.getElementById('btn-hud-later')?.addEventListener('click', () => {
      if (this.currentVideo) {
        const isLater = this.library.toggleWatchLater(this.currentVideo);
        this.updateLaterButtonUI(isLater);
        this.showToast(isLater ? 'Saved to Watch Later' : 'Removed from Watch Later');
      }
    });

    document.getElementById('btn-hud-sub')?.addEventListener('click', () => {
      if (this.currentVideo) {
        const isSubbed = this.library.toggleSubscription(this.currentVideo.channelTitle, this.currentVideo.channelAvatar);
        this.updateSubButtonUI(isSubbed);
        this.showToast(isSubbed ? `Subscribed to ${this.currentVideo.channelTitle}` : `Unsubscribed from ${this.currentVideo.channelTitle}`);
      }
    });

    document.getElementById('btn-hud-comments')?.addEventListener('click', () => {
      this.toggleCommentsDrawer();
    });

    document.getElementById('btn-close-comments')?.addEventListener('click', () => {
      document.getElementById('comments-drawer')?.classList.remove('open');
    });

    // Scrubber click
    document.getElementById('hud-progress-bar')?.addEventListener('click', (e) => {
      const rect = e.currentTarget.getBoundingClientRect();
      const pct = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      if (this.player && typeof this.player.getDuration === 'function') {
        const dur = this.player.getDuration() || 0;
        this.player.seekTo(dur * pct, true);
      }
    });

    // Password-Protected Settings Modal Handlers
    document.getElementById('btn-unlock-settings')?.addEventListener('click', async () => {
      const pinInput = document.getElementById('input-lock-pin');
      const pin = (pinInput?.value || '').trim();
      if (!pin) {
        this.showToast('Please enter your TV Master PIN');
        return;
      }

      try {
        const res = await fetch('/api/yt/unlock', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ pin })
        });
        const data = await res.json();
        if (res.ok && data.success) {
          document.getElementById('settings-locked-step').style.display = 'none';
          const unlockedStep = document.getElementById('settings-unlocked-step');
          unlockedStep.style.display = 'flex';

          const currentKeyEl = document.getElementById('settings-current-key-display');
          if (currentKeyEl) {
            currentKeyEl.textContent = data.hasKey
              ? `🔒 Active: ${data.maskedKey}`
              : '⚡ No Key Set (Live YouTube Data API v3 Required)';
          }

          const apiKeyInput = document.getElementById('input-api-key');
          if (apiKeyInput) {
            apiKeyInput.value = '';
            setTimeout(() => this.spatialNav.focus(apiKeyInput), 150);
          }
          this.showToast('Settings Unlocked');
        } else {
          this.showToast(data.message || 'Invalid Master PIN (Default: 4721)');
        }
      } catch (err) {
        this.showToast('Failed to verify PIN with server');
      }
    });

    document.getElementById('btn-save-settings')?.addEventListener('click', async () => {
      const pinInput = document.getElementById('input-lock-pin');
      const apiKeyInput = document.getElementById('input-api-key');
      const newPinInput = document.getElementById('input-new-pin');

      const pin = (pinInput?.value || '').trim();
      const apiKey = (apiKeyInput?.value || '').trim();
      const newPin = (newPinInput?.value || '').trim();

      try {
        const res = await fetch('/api/yt/save-key', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ pin, apiKey, newPin })
        });
        const data = await res.json();
        if (res.ok && data.success) {
          if (apiKey) {
            this.yt.setApiKey(apiKey);
          } else {
            this.yt.resetToDefaultKey();
          }
          this.updateApiStatusBadge();
          this.showToast('API Key Securely Saved & Locked!');
          document.getElementById('modal-settings')?.classList.remove('active');
          this.loadHomeData();
        } else {
          this.showToast(data.message || 'Failed to save configuration');
        }
      } catch (err) {
        this.showToast('Network error saving key');
      }
    });

    document.getElementById('btn-clear-settings')?.addEventListener('click', async () => {
      const pinInput = document.getElementById('input-lock-pin');
      const pin = (pinInput?.value || '').trim();
      try {
        const res = await fetch('/api/yt/save-key', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ pin, apiKey: '' })
        });
        this.yt.resetToDefaultKey();
        this.updateApiStatusBadge();
        this.showToast('Reset to default live API key');
        document.getElementById('modal-settings')?.classList.remove('active');
        this.loadHomeData();
      } catch (err) {
        this.showToast('Reset failed');
      }
    });

    document.getElementById('btn-lock-settings')?.addEventListener('click', () => {
      document.getElementById('modal-settings')?.classList.remove('active');
      this.showToast('Settings Locked');
    });

    document.getElementById('btn-cancel-settings')?.addEventListener('click', () => {
      document.getElementById('modal-settings')?.classList.remove('active');
    });

    // Clear History Button
    document.getElementById('btn-clear-history')?.addEventListener('click', () => {
      this.library.clearHistory();
      this.loadLibraryData();
      this.showToast('Watch history cleared');
    });
  }

  // ==========================================================================
  // 3. View Switcher
  // ==========================================================================
  switchView(viewName) {
    this.activeView = viewName;

    // Update Dock
    document.querySelectorAll('.dock-btn').forEach(b => {
      b.classList.toggle('active', b.getAttribute('data-view') === viewName);
    });

    // Update Sections
    document.querySelectorAll('.yt-view').forEach(sec => {
      sec.classList.remove('active');
    });

    const targetSection = document.getElementById(`view-${viewName}`);
    if (targetSection) {
      targetSection.classList.add('active');
    }

    // Scroll to top
    const container = document.getElementById('yt-scroll-container');
    if (container) container.scrollTop = 0;

    // Load dynamic data for view
    if (viewName === 'home') {
      this.loadHomeData();
    } else if (viewName === 'search') {
      const searchInput = document.getElementById('search-display-input');
      if (searchInput && this.searchQuery) {
        this.executeSearch(this.searchQuery);
      }
    } else if (viewName === 'subscriptions') {
      this.loadSubscriptionsData();
    } else if (viewName === 'library') {
      this.loadLibraryData();
    } else if (viewName === 'gaming') {
      this.loadCategoryView('gaming', 'grid-gaming');
    } else if (viewName === 'music') {
      this.loadCategoryView('music', 'grid-music');
    } else if (viewName === 'tech') {
      this.loadCategoryView('tech', 'grid-tech');
    }

    // Spatial Focus Default in new view
    setTimeout(() => {
      if (targetSection) {
        const firstFocusable = targetSection.querySelector('.focusable');
        if (firstFocusable) this.spatialNav.focus(firstFocusable);
      }
    }, 150);
  }

  // ==========================================================================
  // 4. Data Loading & Rail Rendering
  // ==========================================================================
  async loadHomeData() {
    const videos = await this.yt.getVideos('all');

    if (videos.length > 0) {
      this.currentHeroVideo = videos[0];
      this.renderHero(this.currentHeroVideo);

      // Live rails sliced from the mostPopular feed (no local catalog).
      this.renderRail('rail-recommended', videos.slice(0, 8));
      this.renderRail('rail-trending', videos.slice(8, 16).length > 0 ? videos.slice(8, 16) : videos.slice(0, 8));
      this.renderRail('rail-coding', videos.slice(16, 24).length > 0 ? videos.slice(16, 24) : videos.slice(0, 8));
    } else {
      this.showToast('Live feed unavailable — check API key / quota');
    }
  }

  async filterHomeByTopic(topic) {
    const videos = await this.yt.getVideos(topic);
    if (videos.length > 0) {
      this.renderRail('rail-recommended', videos);
    } else {
      this.showToast(`No live results for "${topic}" — try another topic`);
    }
  }

  renderHero(video) {
    if (!video) return;
    const heroImg = document.getElementById('hero-img');
    const heroTitle = document.getElementById('hero-title');
    const heroAvatar = document.getElementById('hero-avatar');
    const heroChannel = document.getElementById('hero-channel');
    const heroViews = document.getElementById('hero-views');
    const heroDate = document.getElementById('hero-date');
    const heroDesc = document.getElementById('hero-desc');

    if (heroImg) heroImg.src = video.backdrop || video.thumbnail;
    if (heroTitle) heroTitle.textContent = video.title;
    if (heroAvatar) heroAvatar.src = video.channelAvatar;
    if (heroChannel) heroChannel.textContent = video.channelTitle;
    if (heroViews) heroViews.textContent = video.viewCount;
    if (heroDate) heroDate.textContent = video.publishedAt;
    if (heroDesc) heroDesc.textContent = video.description;
  }

  renderRail(containerId, videos) {
    const container = document.getElementById(containerId);
    if (!container) return;
    container.innerHTML = '';

    if (!videos || videos.length === 0) {
      container.innerHTML = '<p style="color: var(--text-muted); padding: 10px;">Nothing here yet.</p>';
      return;
    }

    videos.forEach(video => {
      const card = this.createVideoCard(video);
      container.appendChild(card);
    });
  }

  createVideoCard(video) {
    const card = document.createElement('div');
    card.className = 'video-card focusable';
    card.setAttribute('data-focusable', 'true');
    card.setAttribute('tabindex', '0');

    card.innerHTML = `
      <div class="card-thumb-wrap">
        <img class="card-thumb" src="${video.thumbnail}" alt="${this.escapeHtml(video.title)}" loading="lazy">
        <span class="card-duration-badge">${video.duration || 'HD'}</span>
        ${video.is4K ? '<span class="card-4k-badge">4K</span>' : ''}
      </div>
      <div class="card-info">
        <img class="card-avatar" src="${video.channelAvatar}" alt="${this.escapeHtml(video.channelTitle)}" loading="lazy">
        <div class="card-text">
          <h3 class="card-title">${this.escapeHtml(video.title)}</h3>
          <div class="card-channel">
            <span>${this.escapeHtml(video.channelTitle)}</span>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/></svg>
          </div>
          <div class="card-meta">
            <span>${video.viewCount}</span>
            <span>•</span>
            <span>${video.publishedAt}</span>
          </div>
        </div>
      </div>
    `;

    card.addEventListener('click', () => {
      this.openPlayer(video);
    });

    return card;
  }

  // ==========================================================================
  // 5. Dedicated TV Search Experience
  // ==========================================================================
  handleVirtualKey(key) {
    if (!key) return;

    if (key === 'BACKSPACE') {
      this.searchQuery = this.searchQuery.slice(0, -1);
    } else if (key === 'SPACE') {
      this.searchQuery += ' ';
    } else if (key === 'SEARCH') {
      if (this.searchQuery.trim()) {
        this.executeSearch(this.searchQuery);
      }
      return;
    } else {
      this.searchQuery += key;
    }

    this.updateSearchDisplay();
    // Debounced live search
    clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => {
      if (this.searchQuery.trim().length >= 2) {
        this.executeSearch(this.searchQuery);
      }
    }, 350);
  }

  updateSearchDisplay() {
    const display = document.getElementById('search-display-input');
    if (display) {
      display.value = this.searchQuery;
    }
  }

  async executeSearch(query) {
    const resultsGrid = document.getElementById('search-results-grid');
    const resultsCount = document.getElementById('search-results-count');
    const heading = document.getElementById('search-results-heading');

    if (heading) heading.textContent = `Results for "${query}"`;
    if (resultsGrid) resultsGrid.innerHTML = '<p style="color: var(--text-muted); padding: 20px;">Searching YouTube...</p>';

    const results = await this.yt.search(query, this.searchFilter);

    if (resultsCount) resultsCount.textContent = `${results.length} results found`;
    this.renderSearchResults(results);
  }

  renderSearchResults(results) {
    const resultsGrid = document.getElementById('search-results-grid');
    if (!resultsGrid) return;
    resultsGrid.innerHTML = '';

    if (results.length === 0) {
      resultsGrid.innerHTML = `
        <div style="grid-column: 1 / -1; padding: 40px; text-align: center; color: var(--text-muted);">
          <h3>No live results found</h3>
          <p style="margin-top: 8px;">Try a different keyword — results come live from YouTube Data API v3.</p>
        </div>
      `;
      return;
    }

    // Add channel card for top result if matched
    const top = results[0];
    if (top) {
      const channelCard = document.createElement('div');
      channelCard.className = 'channel-result-card focusable';
      channelCard.setAttribute('data-focusable', 'true');
      channelCard.innerHTML = `
        <div class="channel-result-left">
          <img class="channel-large-avatar" src="${top.channelAvatar}" alt="${this.escapeHtml(top.channelTitle)}">
          <div class="channel-meta-block">
            <h3>${this.escapeHtml(top.channelTitle)}</h3>
            <p>${top.subscribers || 'Official Channel'} • ${results.length} videos</p>
          </div>
        </div>
        <button class="btn-tv primary focusable" data-focusable="true" id="btn-search-sub">
          ${this.library.isSubscribed(top.channelTitle) ? 'Subscribed' : 'Subscribe'}
        </button>
      `;

      channelCard.querySelector('#btn-search-sub')?.addEventListener('click', (e) => {
        e.stopPropagation();
        const isSubbed = this.library.toggleSubscription(top.channelTitle, top.channelAvatar);
        e.target.textContent = isSubbed ? 'Subscribed' : 'Subscribe';
        this.showToast(isSubbed ? `Subscribed to ${top.channelTitle}` : `Unsubscribed from ${top.channelTitle}`);
      });

      resultsGrid.appendChild(channelCard);
    }

    // Render video results
    results.forEach(video => {
      const card = this.createVideoCard(video);
      resultsGrid.appendChild(card);
    });
  }

  // ==========================================================================
  // 6. Subscriptions & Personal Library
  // ==========================================================================
  async loadSubscriptionsData() {
    const subs = this.library.getSubscriptions();
    const countLabel = document.getElementById('subs-count-label');
    const channelTrack = document.getElementById('subs-channel-track');
    const videosGrid = document.getElementById('subs-videos-grid');

    if (countLabel) countLabel.textContent = `${subs.length} channels`;

    if (channelTrack) {
      channelTrack.innerHTML = '';
      if (subs.length === 0) {
        channelTrack.innerHTML = '<p style="color: var(--text-muted); padding: 10px;">No channels subscribed yet. Click Subscribe on any video!</p>';
      } else {
        subs.forEach(sub => {
          const badge = document.createElement('div');
          badge.className = 'topic-pill focusable';
          badge.setAttribute('data-focusable', 'true');
          badge.textContent = sub.channelTitle;
          badge.addEventListener('click', () => {
            this.switchView('search');
            this.searchQuery = sub.channelTitle;
            this.updateSearchDisplay();
            this.executeSearch(sub.channelTitle);
          });
          channelTrack.appendChild(badge);
        });
      }
    }

    if (videosGrid) {
      const allVideos = await this.yt.getVideos('all');
      videosGrid.innerHTML = '';
      if (allVideos.length === 0) {
        videosGrid.innerHTML = '<p style="color: var(--text-muted); padding: 10px;">Live feed unavailable — check API key / quota.</p>';
      } else {
        allVideos.slice(0, 8).forEach(v => {
          videosGrid.appendChild(this.createVideoCard(v));
        });
      }
    }
  }

  loadLibraryData() {
    // History
    const history = this.library.getHistory();
    this.renderRail('rail-history', history);

    // Watch Later
    const later = this.library.getWatchLater();
    const laterCount = document.getElementById('later-count');
    if (laterCount) laterCount.textContent = `${later.length} videos`;
    this.renderRail('rail-watch-later', later);

    // Liked
    const liked = this.library.getLiked();
    const likedCount = document.getElementById('liked-count');
    if (likedCount) likedCount.textContent = `${liked.length} videos`;
    this.renderRail('rail-liked', liked);
  }

  async loadCategoryView(category, gridId) {
    const grid = document.getElementById(gridId);
    if (!grid) return;
    grid.innerHTML = '<p style="color: var(--text-muted); padding: 20px;">Loading live videos...</p>';
    const videos = await this.yt.getVideos(category);
    grid.innerHTML = '';
    if (videos.length === 0) {
      grid.innerHTML = '<p style="color: var(--text-muted); padding: 20px;">No live videos — API quota exceeded or key invalid. Check Settings.</p>';
      return;
    }
    videos.forEach(v => {
      grid.appendChild(this.createVideoCard(v));
    });
  }

  // ==========================================================================
  // 7. Full-Bleed In-App TV Cinema Video Player (YouTube IFrame API)
  // ==========================================================================
  openPlayer(video) {
    this.currentVideo = video;
    this.library.addToHistory(video);

    const modal = document.getElementById('yt-player-modal');
    modal?.classList.add('active');

    // Update HUD metadata
    const hudTitle = document.getElementById('hud-title');
    const hudChannel = document.getElementById('hud-channel');
    const hudViews = document.getElementById('hud-views');
    if (hudTitle) hudTitle.textContent = video.title;
    if (hudChannel) hudChannel.textContent = video.channelTitle;
    if (hudViews) hudViews.textContent = video.viewCount;

    // Update action button states
    this.updateLikeButtonUI(this.library.isLiked(video.id));
    this.updateLaterButtonUI(this.library.isWatchLater(video.id));
    this.updateSubButtonUI(this.library.isSubscribed(video.channelTitle));

    // Load YouTube IFrame or instantiate player
    const embedContainer = document.getElementById('yt-player-embed');
    if (!embedContainer) return;

    if (window.YT && window.YT.Player) {
      if (this.player && typeof this.player.loadVideoById === 'function') {
        this.player.loadVideoById({
          videoId: video.id,
          startSeconds: video.resumeTime || 0
        });
      } else {
        embedContainer.innerHTML = '';
        this.player = new YT.Player('yt-player-embed', {
          videoId: video.id,
          playerVars: {
            autoplay: 1,
            controls: 0,
            modestbranding: 1,
            rel: 0,
            playsinline: 1,
            iv_load_policy: 3,
            fs: 0
          },
          events: {
            onReady: (e) => {
              e.target.playVideo();
              this.isPlaying = true;
              this.updatePlayPauseIcon(true);
              this.startPlayerTicker();
            },
            onStateChange: (e) => {
              if (e.data === YT.PlayerState.PLAYING) {
                this.isPlaying = true;
                this.updatePlayPauseIcon(true);
              } else if (e.data === YT.PlayerState.PAUSED || e.data === YT.PlayerState.ENDED) {
                this.isPlaying = false;
                this.updatePlayPauseIcon(false);
              }
            }
          }
        });
      }
    } else {
      // Fallback Direct Embed
      embedContainer.innerHTML = `
        <iframe src="https://www.youtube.com/embed/${video.id}?autoplay=1&controls=0&modestbranding=1&rel=0&enablejsapi=1" 
                allow="autoplay; encrypted-media; fullscreen" 
                style="width: 100%; height: 100%; border: none;"></iframe>
      `;
      this.isPlaying = true;
      this.updatePlayPauseIcon(true);
    }

    this.resetPlayerHudTimer();
    this.loadCommentsForDrawer(video.id);

    // Focus Play/Pause button
    setTimeout(() => {
      const playBtn = document.getElementById('btn-ctrl-play');
      if (playBtn) this.spatialNav.focus(playBtn);
    }, 250);
  }

  closePlayer() {
    if (this.player && typeof this.player.pauseVideo === 'function') {
      try {
        const currentTime = this.player.getCurrentTime() || 0;
        if (this.currentVideo) {
          this.library.addToHistory(this.currentVideo, currentTime);
        }
        this.player.stopVideo();
      } catch (err) {}
    }

    clearInterval(this.playerTickInterval);
    clearTimeout(this.playerHudTimeout);

    const modal = document.getElementById('yt-player-modal');
    modal?.classList.remove('active');

    const drawer = document.getElementById('comments-drawer');
    drawer?.classList.remove('open');

    // Return spatial focus to previous view
    const viewSection = document.getElementById(`view-${this.activeView}`);
    const focusTarget = viewSection?.querySelector('.focusable') || document.getElementById('dock-logo-btn');
    if (focusTarget) this.spatialNav.focus(focusTarget);
  }

  togglePlayPause() {
    if (!this.player || typeof this.player.getPlayerState !== 'function') return;

    if (this.isPlaying) {
      this.player.pauseVideo();
    } else {
      this.player.playVideo();
    }
  }

  seekRelative(deltaSeconds) {
    if (!this.player || typeof this.player.getCurrentTime !== 'function') return;
    const current = this.player.getCurrentTime() || 0;
    const dur = this.player.getDuration() || 0;
    const target = Math.max(0, Math.min(dur, current + deltaSeconds));
    this.player.seekTo(target, true);
    this.showToast(`${deltaSeconds > 0 ? '+' : ''}${deltaSeconds}s`);
  }

  startPlayerTicker() {
    clearInterval(this.playerTickInterval);
    this.playerTickInterval = setInterval(() => {
      if (!this.player || typeof this.player.getCurrentTime !== 'function') return;

      const cur = this.player.getCurrentTime() || 0;
      const dur = this.player.getDuration() || 0;
      const loaded = typeof this.player.getVideoLoadedFraction === 'function' ? this.player.getVideoLoadedFraction() : 0;

      const curEl = document.getElementById('hud-current-time');
      const durEl = document.getElementById('hud-duration-time');
      const fillEl = document.getElementById('hud-progress-fill');
      const buffEl = document.getElementById('hud-buffered-bar');

      if (curEl) curEl.textContent = this.yt.formatDuration(cur);
      if (durEl) durEl.textContent = this.yt.formatDuration(dur);
      if (fillEl && dur > 0) fillEl.style.width = `${(cur / dur) * 100}%`;
      if (buffEl) buffEl.style.width = `${loaded * 100}%`;
    }, 500);
  }

  resetPlayerHudTimer() {
    const hud = document.getElementById('yt-player-hud');
    if (!hud) return;

    hud.classList.remove('hidden');
    clearTimeout(this.playerHudTimeout);

    // Auto-hide HUD after 3.5 seconds
    this.playerHudTimeout = setTimeout(() => {
      if (this.isPlaying) {
        hud.classList.add('hidden');
      }
    }, 3500);
  }

  updatePlayPauseIcon(playing) {
    const playIcon = document.getElementById('icon-play');
    const pauseIcon = document.getElementById('icon-pause');
    if (playIcon && pauseIcon) {
      playIcon.style.display = playing ? 'none' : 'block';
      pauseIcon.style.display = playing ? 'block' : 'none';
    }
  }

  updateLikeButtonUI(liked) {
    const btn = document.getElementById('btn-hud-like');
    const label = document.getElementById('hud-like-label');
    if (btn) btn.classList.toggle('active', liked);
    if (label) label.textContent = liked ? 'Liked' : 'Like';
  }

  updateLaterButtonUI(later) {
    const btn = document.getElementById('btn-hud-later');
    const label = document.getElementById('hud-later-label');
    if (btn) btn.classList.toggle('active', later);
    if (label) label.textContent = later ? 'Saved' : 'Save';
  }

  updateSubButtonUI(subbed) {
    const btn = document.getElementById('btn-hud-sub');
    const label = document.getElementById('hud-sub-label');
    if (btn) btn.classList.toggle('active', subbed);
    if (label) label.textContent = subbed ? 'Subscribed' : 'Subscribe';
  }

  async loadCommentsForDrawer(videoId) {
    const list = document.getElementById('drawer-comments-list');
    if (!list) return;
    list.innerHTML = '<p style="color: var(--text-muted);">Loading comments...</p>';

    const comments = await this.yt.getComments(videoId);
    list.innerHTML = '';

    comments.forEach(c => {
      const item = document.createElement('div');
      item.className = 'comment-item';
      item.innerHTML = `
        <img class="comment-avatar" src="${c.avatar}" alt="${this.escapeHtml(c.author)}">
        <div class="comment-content">
          <div class="comment-author-line">
            <span>${this.escapeHtml(c.author)}</span>
            <span class="comment-time">${c.time}</span>
          </div>
          <p class="comment-text">${this.escapeHtml(c.text)}</p>
        </div>
      `;
      list.appendChild(item);
    });
  }

  toggleCommentsDrawer() {
    const drawer = document.getElementById('comments-drawer');
    if (drawer) {
      drawer.classList.toggle('open');
      if (drawer.classList.contains('open')) {
        const firstFocus = drawer.querySelector('.focusable');
        if (firstFocus) this.spatialNav.focus(firstFocus);
      }
    }
  }

  // ==========================================================================
  // 8. WebSocket Phone Controller Sync
  // ==========================================================================
  initWebSocket() {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws`;

    try {
      this.ws = new WebSocket(wsUrl);

      this.ws.onopen = () => {
        // Register as TV receiver
        this.ws.send(serializeMessage({
          type: EventTypes.STATUS,
          role: 'tv_app',
          app: 'youtube'
        }));
      };

      this.ws.onmessage = (msg) => {
        const data = parseMessage(msg.data);
        if (!data) return;

        // AuraCast Phone Controller events
        switch (data.type) {
          case EventTypes.POINTER_MOVE:
            // Virtual touch pointer
            break;
          case EventTypes.TAP:
          case EventTypes.SELECT:
            if (this.spatialNav.currentFocused) {
              this.spatialNav.currentFocused.click();
            }
            break;
          case EventTypes.SWIPE:
            if (data.direction) {
              this.spatialNav.navigate(data.direction);
            }
            break;
          case EventTypes.BACK:
            this.handleBack();
            break;
          case EventTypes.HOME:
            this.switchView('home');
            break;
          case EventTypes.TEXT_INPUT:
            // Phone controller typed text directly into search!
            if (data.text !== undefined) {
              this.switchView('search');
              this.searchQuery = data.text;
              this.updateSearchDisplay();
              this.executeSearch(this.searchQuery);
              this.showToast(`Search: "${data.text}"`);
            }
            break;
          case EventTypes.MEDIA_COMMAND:
            if (data.command === 'play_pause') this.togglePlayPause();
            if (data.command === 'seek_forward') this.seekRelative(10);
            if (data.command === 'seek_backward') this.seekRelative(-10);
            break;
        }
      };

      this.ws.onclose = () => {
        setTimeout(() => this.initWebSocket(), 3000);
      };
    } catch (err) {
      console.warn('[WebSocket] Connection failed:', err);
    }
  }

  // ==========================================================================
  // 9. Utilities & Clock
  // ==========================================================================
  initClock() {
    const updateTime = () => {
      const clock = document.getElementById('tv-clock');
      if (clock) {
        const d = new Date();
        const hrs = d.getHours();
        const mins = d.getMinutes();
        const ampm = hrs >= 12 ? 'PM' : 'AM';
        const formattedHrs = hrs % 12 || 12;
        clock.textContent = `${formattedHrs}:${mins < 10 ? '0' : ''}${mins} ${ampm}`;
      }
    };
    updateTime();
    setInterval(updateTime, 10000);
  }

  openSettings() {
    const modal = document.getElementById('modal-settings');
    const lockedStep = document.getElementById('settings-locked-step');
    const unlockedStep = document.getElementById('settings-unlocked-step');
    const pinInput = document.getElementById('input-lock-pin');

    if (lockedStep) lockedStep.style.display = 'block';
    if (unlockedStep) unlockedStep.style.display = 'none';
    if (pinInput) pinInput.value = '';

    modal?.classList.add('active');

    setTimeout(() => {
      if (pinInput) this.spatialNav.focus(pinInput);
    }, 150);
  }

  async updateApiStatusBadge() {
    const dot = document.getElementById('api-dot-indicator');
    const label = document.getElementById('api-status-label');

    try {
      const res = await fetch('/api/yt/config');
      const data = await res.json();
      const hasLiveKey = data.hasKey || Boolean(this.yt.getApiKey());

      if (dot) dot.classList.toggle('connected', hasLiveKey);
      if (label) label.textContent = hasLiveKey ? 'YT DATA v3 LIVE' : 'LIVE API KEY MISSING';
    } catch {
      const hasKey = Boolean(this.yt.getApiKey());
      if (dot) dot.classList.toggle('connected', hasKey);
      if (label) label.textContent = hasKey ? 'YT DATA v3 LIVE' : 'LIVE API KEY MISSING';
    }
  }

  showToast(message) {
    const shelf = document.getElementById('yt-toast-shelf');
    if (!shelf) return;

    const toast = document.createElement('div');
    toast.className = 'yt-toast';
    toast.textContent = message;
    shelf.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transition = 'opacity 300ms ease';
      setTimeout(() => toast.remove(), 300);
    }, 2400);
  }

  escapeHtml(str) {
    return (str || '').replace(/[&<>"']/g, (m) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    })[m]);
  }
}

// Instantiate YouTube TV Engine when DOM is loaded
window.addEventListener('DOMContentLoaded', () => {
  window.__ytTvApp = new YouTubeTVApp();
});
