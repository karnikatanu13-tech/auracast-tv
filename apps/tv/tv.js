/**
 * AuraCast TV Receiver Application
 * Real WebSocket communication, 2D spatial navigation, live telemetry, and media player.
 */

import { EventTypes, parseMessage, serializeMessage } from '../../shared/protocol/protocol.js';
import { SpatialFocusEngine } from '../../shared/navigation/spatial.js';
import { enforceFullscreen, mountFullscreenButton } from '../../shared/fullscreen/fullscreen.js';

// Project rule: every page opens in fullscreen.
enforceFullscreen();
mountFullscreenButton();

class TVApp {
  constructor() {
    this.ws = null;
    this.pin = '4721';
    this.lanAddress = '';
    this.activeCategory = 'home';

    // Telemetry state
    this.lastEventName = 'none';

    // Media Player state
    this.player = {
      active: false,
      isPlaying: false,
      currentTime: 0,
      duration: 148, // seconds
      volume: 0.8,
      hudTimer: null,
      animId: null
    };

    this.screensaverActive = false;

    this.initSpatialNav();
    this.initDOM();
    this.initWebSocket();
    this.initKeyboardFallback();
  }

  initSpatialNav() {
    this.spatialNav = new SpatialFocusEngine({
      root: document.body,
      onFocusChange: (el) => {
        // Focus state visually handled via .focused class in spatial engine
      },
      onSelect: (el) => {
        return this.handleSelection(el);
      },
      onBack: () => {
        this.handleBack();
      },
      onHome: () => {
        this.switchCategory('home');
      }
    });

    // Default focus
    setTimeout(() => this.spatialNav.focusDefault(), 150);
  }

  initDOM() {
    // Nav bar items
    document.querySelectorAll('.nav-item').forEach((item) => {
      item.addEventListener('click', () => {
        const cat = item.getAttribute('data-nav-category');
        if (cat) this.switchCategory(cat);
      });
    });

    // Listen for screensaver close/home requests from iframe
    window.addEventListener('message', (e) => {
      if (e.data && (e.data.type === 'close_screensaver' || e.data.type === 'home')) {
        this.closeScreensaver();
      }
    });

    // Hero buttons
    document.getElementById('btn-hero-play').addEventListener('click', () => {
      this.openMediaPlayer('Chronos: Horizon Zero');
    });
    document.getElementById('btn-hero-info').addEventListener('click', () => {
      this.showToast('Chronos: Horizon Zero (2026) • 4K Ultra HD • Directed by Kaelen Voss');
    });

    // Cards click
    document.querySelectorAll('.card').forEach((card) => {
      card.addEventListener('click', () => {
        const title = card.getAttribute('data-title') || 'Selected Content';
        if (card.classList.contains('app-card')) {
          if (title === 'CyberTube' || title.toLowerCase().includes('tube')) {
            window.location.href = '/youtube';
            return;
          }
          this.showToast(`Launching ${title}...`);
        } else {
          this.openMediaPlayer(title);
        }
      });
    });

    // Search clear
    document.getElementById('btn-clear-search').addEventListener('click', () => {
      document.getElementById('tv-search-input').value = '';
      this.filterSearchResults('');
    });

    // Settings PIN refresh
    document.getElementById('btn-new-pin').addEventListener('click', () => {
      fetch('/api/refresh-pin')
        .then((r) => r.json())
        .then((data) => {
          this.pin = data.pin;
          document.getElementById('tv-pair-pin').textContent = data.pin;
          document.getElementById('settings-pin-val').textContent = data.pin;
          this.showToast(`New PIN: ${data.pin}`);
        });
    });

    // Media Player controls
    document.getElementById('btn-player-back').addEventListener('click', () => {
      this.closeMediaPlayer();
    });
    document.getElementById('btn-player-play').addEventListener('click', () => {
      this.togglePlayerPlay();
    });
    document.getElementById('btn-player-rw').addEventListener('click', () => {
      this.playerSeek(-10);
    });
    document.getElementById('btn-player-ff').addEventListener('click', () => {
      this.playerSeek(10);
    });
  }

  initWebSocket() {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws?client=tv`;

    try {
      this.ws = new WebSocket(wsUrl);
    } catch {
      return;
    }

    this.ws.onopen = () => {
      this.showToast('TV Receiver Online');
    };

    this.ws.onmessage = (e) => {
      const msg = parseMessage(e.data);
      if (!msg || !msg.type) return;

      this.handleServerMessage(msg);
    };

    this.ws.onclose = () => {
      this.updateConnectionBadge('DISCONNECTED');
      setTimeout(() => this.initWebSocket(), 2000);
    };
  }

  handleServerMessage(msg) {
    // Record telemetry for ANY incoming event
    this.updateTelemetry(msg);

    if (this.screensaverActive && [EventTypes.SWIPE, EventTypes.TAP, EventTypes.SELECT, EventTypes.BACK, EventTypes.HOME].includes(msg.type)) {
      this.closeScreensaver();
      return;
    }

    switch (msg.type) {
      case 'init_tv':
        this.pin = msg.pin;
        this.lanAddress = `${msg.lanIp}:${msg.port}`;
        document.getElementById('tv-pair-pin').textContent = msg.pin;
        document.getElementById('settings-pin-val').textContent = msg.pin;
        document.getElementById('lan-address-tag').textContent = `LAN: ${this.lanAddress}`;
        this.updateConnectionBadge(msg.connected ? 'CONNECTED' : 'DISCONNECTED');
        break;

      case 'pin_update':
        this.pin = msg.pin;
        document.getElementById('tv-pair-pin').textContent = msg.pin;
        document.getElementById('settings-pin-val').textContent = msg.pin;
        break;

      case EventTypes.STATUS:
        this.updateConnectionBadge(msg.state);
        break;

      case EventTypes.SWIPE:
        if (this.player.active) {
          if (msg.direction === 'left') this.playerSeek(-10);
          else if (msg.direction === 'right') this.playerSeek(10);
          else if (msg.direction === 'up') this.playerVolume(0.1);
          else if (msg.direction === 'down') this.playerVolume(-0.1);
        } else {
          this.spatialNav.navigate(msg.direction);
        }
        break;

      case EventTypes.POINTER_MOVE:
        // Raw move received
        break;

      case EventTypes.TAP:
      case EventTypes.SELECT:
        if (this.player.active) {
          this.togglePlayerPlay();
        } else {
          this.spatialNav.select();
        }
        break;

      case EventTypes.BACK:
        if (this.player.active) {
          this.closeMediaPlayer();
        } else {
          this.handleBack();
        }
        break;

      case EventTypes.HOME:
        if (this.player.active) {
          this.closeMediaPlayer();
        }
        this.switchCategory('home');
        break;

      case EventTypes.TEXT_INPUT:
        this.handlePhoneTextInput(msg.text, msg.done);
        break;
    }
  }

  updateTelemetry(msg) {
    const lastEventEl = document.getElementById('telem-last-event');
    const detailsEl = document.getElementById('telem-details');

    lastEventEl.textContent = msg.type;

    if (msg.type === EventTypes.POINTER_MOVE) {
      detailsEl.textContent = `dx: ${msg.dx} dy: ${msg.dy}`;
    } else if (msg.type === EventTypes.SWIPE) {
      detailsEl.textContent = `dir: ${msg.direction}`;
    } else if (msg.type === EventTypes.STATUS) {
      detailsEl.textContent = `state: ${msg.state}`;
    } else if (msg.type === EventTypes.TEXT_INPUT) {
      detailsEl.textContent = `text: "${msg.text || ''}"`;
    } else {
      detailsEl.textContent = '';
    }
  }

  updateConnectionBadge(state) {
    const badge = document.getElementById('tv-conn-status');
    const text = document.getElementById('tv-conn-text');
    const settingsState = document.getElementById('settings-conn-state');

    text.textContent = state;
    if (settingsState) settingsState.textContent = state;

    if (state === 'CONNECTED') {
      badge.className = 'conn-badge connected';
      this.showToast('Phone Controller Connected');
    } else {
      badge.className = 'conn-badge disconnected';
    }
  }

  handleSelection(el) {
    if (el.id === 'btn-hero-play') {
      this.openMediaPlayer('Chronos: Horizon Zero');
      return true;
    }
    if (el.classList.contains('card')) {
      const title = el.getAttribute('data-title') || 'Content';
      if (el.classList.contains('app-card')) {
        this.showToast(`Opening ${title}...`);
      } else {
        this.openMediaPlayer(title);
      }
      return true;
    }
    return false;
  }

  handleBack() {
    if (this.activeCategory !== 'home') {
      this.switchCategory('home');
    } else {
      this.showToast('Home');
    }
  }

  openScreensaver() {
    this.screensaverActive = true;
    const overlay = document.getElementById('ambient-overlay');
    const iframe = document.getElementById('ambient-iframe');
    if (overlay && iframe) {
      overlay.classList.remove('swipe-up-out');
      overlay.style.display = 'block';
      overlay.style.transform = 'translate3d(0, 0, 0)';
      iframe.src = '/next';
    }
    this.showToast('Ambient Screensaver (Rewa Weather & Wallpapers)');
  }

  closeScreensaver() {
    if (!this.screensaverActive) return;
    this.screensaverActive = false;
    const overlay = document.getElementById('ambient-overlay');
    const iframe = document.getElementById('ambient-iframe');
    if (overlay) {
      overlay.classList.add('swipe-up-out');
      setTimeout(() => {
        if (overlay) {
          overlay.style.display = 'none';
          overlay.classList.remove('swipe-up-out');
        }
        if (iframe) {
          iframe.src = 'about:blank';
        }
      }, 700);
    }
    this.switchCategory('home');
  }

  switchCategory(category) {
    if (category === 'ambient') {
      this.openScreensaver();
      return;
    }

    this.activeCategory = category;

    // Update nav items
    document.querySelectorAll('.nav-item').forEach((item) => {
      const c = item.getAttribute('data-nav-category');
      item.classList.toggle('active', c === category);
    });

    // Hide all views
    document.getElementById('view-home').style.display = 'none';
    document.getElementById('view-search').style.display = 'none';
    document.getElementById('view-settings').style.display = 'none';

    if (category === 'search') {
      document.getElementById('view-search').style.display = 'flex';
      // Request text on phone
      this.sendToPhone({ type: EventTypes.TEXT_REQUEST, prompt: 'Search TV movies & apps...' });
      setTimeout(() => {
        const clearBtn = document.getElementById('btn-clear-search');
        if (clearBtn) this.spatialNav.focus(clearBtn);
      }, 100);
    } else if (category === 'settings') {
      document.getElementById('view-settings').style.display = 'flex';
      this.sendToPhone({ type: EventTypes.TEXT_DISMISS });
      setTimeout(() => {
        const btn = document.getElementById('btn-new-pin');
        if (btn) this.spatialNav.focus(btn);
      }, 100);
    } else {
      // Home / Movies / Shows / Apps
      document.getElementById('view-home').style.display = 'flex';
      this.sendToPhone({ type: EventTypes.TEXT_DISMISS });
      setTimeout(() => {
        this.spatialNav.focusDefault();
      }, 100);
    }
  }

  handlePhoneTextInput(text, done) {
    const input = document.getElementById('tv-search-input');
    if (input) {
      input.value = text || '';
      this.filterSearchResults(input.value);
    }
    if (done) {
      this.showToast(`Search: "${text}"`);
    }
  }

  filterSearchResults(query) {
    const track = document.getElementById('search-results-track');
    track.innerHTML = '';
    const q = (query || '').toLowerCase().trim();

    const mockResults = [
      { title: 'Chronos: Horizon Zero', tag: '4K Movie' },
      { title: 'Neon Nexus', tag: 'Series' },
      { title: 'Vanguard: Blackout', tag: 'Action' },
      { title: 'Prism Video', tag: 'App' },
      { title: 'Retro Arcade', tag: 'Game' }
    ];

    const matches = mockResults.filter((m) => !q || m.title.toLowerCase().includes(q));

    matches.forEach((item) => {
      const card = document.createElement('div');
      card.className = 'card poster-card focusable';
      card.setAttribute('data-focusable', 'true');
      card.setAttribute('data-title', item.title);
      card.innerHTML = `
        <div class="poster-footer">
          <span class="poster-badge">${item.tag}</span>
          <div class="poster-title">${item.title}</div>
        </div>
      `;
      card.addEventListener('click', () => this.openMediaPlayer(item.title));
      track.appendChild(card);
    });
  }

  sendToPhone(msg) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(serializeMessage(msg));
    }
  }

  showToast(message) {
    const toast = document.getElementById('tv-toast');
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => toast.classList.remove('show'), 2200);
  }

  // ==========================================
  // Real Media Player Implementation
  // ==========================================
  openMediaPlayer(title) {
    this.player.active = true;
    this.player.isPlaying = true;
    this.player.currentTime = 0;

    const overlay = document.getElementById('media-player-overlay');
    overlay.style.display = 'block';

    document.getElementById('media-title-text').textContent = title;
    this.startCanvasPlayback();
    this.showPlayerHud();

    this.spatialNav.focus(document.getElementById('btn-player-play'));
    this.showToast(`Playing: ${title}`);
  }

  closeMediaPlayer() {
    this.player.active = false;
    this.player.isPlaying = false;
    cancelAnimationFrame(this.player.animId);

    const overlay = document.getElementById('media-player-overlay');
    overlay.style.display = 'none';

    this.spatialNav.focusDefault();
  }

  togglePlayerPlay() {
    this.player.isPlaying = !this.player.isPlaying;
    const playBtn = document.getElementById('btn-player-play');
    playBtn.textContent = this.player.isPlaying ? '❚❚ PAUSE' : '▶ PLAY';

    this.showFeedback(this.player.isPlaying ? '▶' : '❚❚');
    this.showPlayerHud();
  }

  playerSeek(delta) {
    this.player.currentTime = Math.max(0, Math.min(this.player.duration, this.player.currentTime + delta));
    this.updateScrubber();
    this.showFeedback(delta > 0 ? '+10s ⏩' : '⏪ -10s');
    this.showPlayerHud();
  }

  playerVolume(delta) {
    this.player.volume = Math.max(0, Math.min(1, this.player.volume + delta));
    document.getElementById('player-vol-val').textContent = `${Math.round(this.player.volume * 100)}%`;
    this.showPlayerHud();
  }

  updateScrubber() {
    const pct = (this.player.currentTime / this.player.duration) * 100;
    document.getElementById('player-scrub-fill').style.width = `${pct}%`;

    const mins = String(Math.floor(this.player.currentTime / 60)).padStart(2, '0');
    const secs = String(Math.floor(this.player.currentTime % 60)).padStart(2, '0');
    document.getElementById('player-time-curr').textContent = `${mins}:${secs}`;
  }

  showFeedback(icon) {
    const fb = document.getElementById('media-feedback');
    fb.textContent = icon;
    fb.classList.add('show');
    clearTimeout(this._fbTimer);
    this._fbTimer = setTimeout(() => fb.classList.remove('show'), 600);
  }

  showPlayerHud() {
    const hud = document.getElementById('media-hud');
    hud.classList.remove('hidden');
    clearTimeout(this.player.hudTimer);
    this.player.hudTimer = setTimeout(() => {
      if (this.player.isPlaying) {
        hud.classList.add('hidden');
      }
    }, 3200);
  }

  startCanvasPlayback() {
    const canvas = document.getElementById('media-canvas');
    const ctx = canvas.getContext('2d');

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();

    let angle = 0;

    const render = () => {
      if (!this.player.active) return;

      if (this.player.isPlaying) {
        this.player.currentTime += 0.016;
        if (this.player.currentTime >= this.player.duration) {
          this.player.currentTime = 0;
        }
        this.updateScrubber();
      }

      angle += 0.015;

      // Dark background
      ctx.fillStyle = '#06080c';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Procedural cinematic horizon lines
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#1e293b';
      for (let y = canvas.height / 2; y < canvas.height; y += 40) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(canvas.width, y);
        ctx.stroke();
      }

      // Rotating celestial sphere
      const cx = canvas.width / 2;
      const cy = canvas.height / 2 - 40;
      const grad = ctx.createRadialGradient(cx, cy, 20, cx, cy, 180);
      grad.addColorStop(0, '#38bdf8');
      grad.addColorStop(0.5, '#1e3a5f');
      grad.addColorStop(1, '#06080c');

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, 140, 0, Math.PI * 2);
      ctx.fill();

      this.player.animId = requestAnimationFrame(render);
    };

    render();
  }

  // ==========================================
  // Keyboard Fallback for Testing
  // ==========================================
  initKeyboardFallback() {
    window.addEventListener('keydown', (e) => {
      if (this.screensaverActive) {
        e.preventDefault();
        this.closeScreensaver();
        return;
      }

      switch (e.key) {
        case 'ArrowRight':
          e.preventDefault();
          this.spatialNav.navigate('RIGHT');
          break;
        case 'ArrowLeft':
          e.preventDefault();
          this.spatialNav.navigate('LEFT');
          break;
        case 'ArrowUp':
          e.preventDefault();
          this.spatialNav.navigate('UP');
          break;
        case 'ArrowDown':
          e.preventDefault();
          this.spatialNav.navigate('DOWN');
          break;
        case 'Enter':
          e.preventDefault();
          this.spatialNav.select();
          break;
        case 'Escape':
        case 'Backspace':
          e.preventDefault();
          this.spatialNav.back();
          break;
        case 'h':
        case 'H':
          e.preventDefault();
          this.spatialNav.home();
          break;
        case 's':
        case 'S':
          e.preventDefault();
          this.openScreensaver();
          break;
        case ' ':
          e.preventDefault();
          if (this.player.active) this.togglePlayerPlay();
          else this.openMediaPlayer('Chronos: Horizon Zero');
          break;
        case '/':
          e.preventDefault();
          this.switchCategory('search');
          break;
      }
    });
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.tvApp = new TVApp();
});
