/**
 * AuraCast Phone Controller
 * High-performance, zero-fluff invisible touch controller.
 */

import { EventTypes, parseMessage, serializeMessage } from '../../shared/protocol/protocol.js';
import { enforceFullscreen, mountFullscreenButton } from '../../shared/fullscreen/fullscreen.js';

// Project rule: every page opens in fullscreen.
enforceFullscreen();
mountFullscreenButton();

class PhoneController {
  constructor() {
    this.ws = null;
    this.paired = false;
    this.token = localStorage.getItem('aura_token') || null;
    this.tvName = 'LIVING ROOM TV';
    this.rtt = 0;
    this.pingTimer = null;
    this.wakeLock = null;

    // Gesture settings
    this.swipeThreshold = 35; // px
    this.hapticsEnabled = true;

    // Touch tracking state
    this.touches = new Map();
    this.touchStartTime = 0;
    this.maxTouches = 0;
    this.gestureFired = false;
    this.lastMoveTime = 0;

    this.initDOM();
    this.initTouchHandler();
    this.initWakeLock();
    this.autoConnect();
  }

  initDOM() {
    // Pairing form
    document.getElementById('input-host').value = window.location.host;

    document.getElementById('btn-connect-pin').addEventListener('click', () => {
      this.submitPinPairing();
    });

    // Settings
    document.getElementById('btn-open-settings').addEventListener('click', () => {
      document.getElementById('settings-dialog').style.display = 'flex';
    });
    document.getElementById('btn-close-settings').addEventListener('click', () => {
      document.getElementById('settings-dialog').style.display = 'none';
    });

    const swipeSlider = document.getElementById('slider-swipe-thresh');
    swipeSlider.addEventListener('input', (e) => {
      this.swipeThreshold = parseInt(e.target.value, 10);
    });

    const hapticCheck = document.getElementById('check-haptic');
    hapticCheck.addEventListener('change', (e) => {
      this.hapticsEnabled = e.target.checked;
    });

    const dimmerSlider = document.getElementById('slider-dimmer');
    dimmerSlider.addEventListener('input', (e) => {
      const val = parseInt(e.target.value, 10) / 100;
      document.getElementById('screen-dimmer').style.opacity = val.toString();
    });

    document.getElementById('btn-disconnect').addEventListener('click', () => {
      this.disconnectAndUnpair();
    });

    // Text input sheet
    const textInput = document.getElementById('phone-input-field');
    textInput.addEventListener('input', (e) => {
      this.send({ type: EventTypes.TEXT_INPUT, text: e.target.value });
    });
    textInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        this.send({ type: EventTypes.TEXT_INPUT, text: e.target.value, done: true });
        this.closeTextSheet();
      }
    });
    document.getElementById('btn-submit-text').addEventListener('click', () => {
      this.send({ type: EventTypes.TEXT_INPUT, text: textInput.value, done: true });
      this.closeTextSheet();
    });
    document.getElementById('btn-close-text').addEventListener('click', () => {
      this.closeTextSheet();
    });
  }

  initTouchHandler() {
    const surface = document.getElementById('trackpad-area');

    surface.addEventListener('touchstart', (e) => {
      e.preventDefault();
      const now = Date.now();
      const list = e.touches;

      if (list.length === 1 && this.touches.size === 0) {
        this.touchStartTime = now;
        this.maxTouches = 1;
        this.gestureFired = false;
        this.lastMoveTime = now;
      } else {
        this.maxTouches = Math.max(this.maxTouches, list.length);
      }

      for (let i = 0; i < list.length; i++) {
        const t = list[i];
        if (!this.touches.has(t.identifier)) {
          this.touches.set(t.identifier, {
            startX: t.clientX,
            startY: t.clientY,
            lastX: t.clientX,
            lastY: t.clientY
          });
          this.createTouchDot(t.clientX, t.clientY);
        }
      }
    }, { passive: false });

    surface.addEventListener('touchmove', (e) => {
      e.preventDefault();
      const now = Date.now();
      this.lastMoveTime = now;

      if (e.touches.length === 1 && this.touches.size >= 1) {
        const t = e.touches[0];
        const state = this.touches.get(t.identifier);
        if (!state) return;

        const dx = t.clientX - state.lastX;
        const dy = t.clientY - state.lastY;
        state.lastX = t.clientX;
        state.lastY = t.clientY;

        // Stream raw pointer_move
        if (Math.abs(dx) > 0 || Math.abs(dy) > 0) {
          this.send({ type: EventTypes.POINTER_MOVE, dx, dy });
        }
      }
    }, { passive: false });

    surface.addEventListener('touchend', (e) => {
      e.preventDefault();
      const now = Date.now();
      const duration = now - this.touchStartTime;

      if (e.touches.length === 0) {
        if (!this.gestureFired) {
          if (this.maxTouches === 1) {
            this.resolveSingleTouch(duration);
          } else if (this.maxTouches === 2) {
            this.resolveTwoTouch(duration);
          } else if (this.maxTouches >= 3) {
            this.vibrate(30);
            this.showHud('Home');
            this.send({ type: EventTypes.HOME });
          }
        }

        this.touches.clear();
        this.maxTouches = 0;
        this.gestureFired = false;
      }
    }, { passive: false });

    surface.addEventListener('touchcancel', () => {
      this.touches.clear();
      this.maxTouches = 0;
      this.gestureFired = false;
    }, { passive: false });
  }

  resolveSingleTouch(duration) {
    const entries = Array.from(this.touches.values());
    if (entries.length === 0) return;
    const t = entries[0];

    const dx = t.lastX - t.startX;
    const dy = t.lastY - t.startY;
    const dist = Math.hypot(dx, dy);

    // Tap
    if (duration < 300 && dist < 14) {
      this.gestureFired = true;
      this.vibrate(15);
      this.showHud('Tap');
      this.send({ type: EventTypes.TAP });
      this.send({ type: EventTypes.SELECT });
      return;
    }

    // Swipe
    if (dist >= this.swipeThreshold) {
      this.gestureFired = true;
      this.vibrate(12);

      if (Math.abs(dx) > Math.abs(dy)) {
        const dir = dx > 0 ? 'right' : 'left';
        this.showHud(`Swipe ${dir}`);
        this.send({ type: EventTypes.SWIPE, direction: dir });
      } else {
        const dir = dy > 0 ? 'down' : 'up';
        this.showHud(`Swipe ${dir}`);
        this.send({ type: EventTypes.SWIPE, direction: dir });
      }
    }
  }

  resolveTwoTouch(duration) {
    if (duration < 400) {
      this.gestureFired = true;
      this.vibrate([15, 30, 15]);
      this.showHud('Back');
      this.send({ type: EventTypes.BACK });
    }
  }

  createTouchDot(x, y) {
    const container = document.getElementById('touch-ripple-container');
    const dot = document.createElement('div');
    dot.className = 'touch-dot';
    dot.style.left = `${x}px`;
    dot.style.top = `${y}px`;
    container.appendChild(dot);
    setTimeout(() => dot.remove(), 250);
  }

  showHud(text) {
    const hud = document.getElementById('event-hud');
    hud.textContent = text;
    hud.classList.add('show');
    clearTimeout(this._hudTimer);
    this._hudTimer = setTimeout(() => hud.classList.remove('show'), 500);
  }

  vibrate(pattern) {
    if (!this.hapticsEnabled) return;
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      try {
        navigator.vibrate(pattern);
      } catch {}
    }
  }

  // ==========================================
  // Networking & WebSocket Connection
  // ==========================================
  autoConnect() {
    const params = new URLSearchParams(window.location.search);
    const pin = params.get('pin');

    if (pin) {
      document.getElementById('input-pin').value = pin;
      this.connect({ pin });
    } else if (this.token) {
      this.connect({ token: this.token });
    } else {
      document.getElementById('pairing-dialog').style.display = 'flex';
    }
  }

  submitPinPairing() {
    const pin = document.getElementById('input-pin').value.trim();
    const host = document.getElementById('input-host').value.trim() || window.location.host;
    const errEl = document.getElementById('pairing-error');

    if (!pin || pin.length < 4) {
      errEl.textContent = 'Enter the 4-digit PIN on your TV.';
      errEl.style.display = 'block';
      return;
    }
    errEl.style.display = 'none';
    this.connect({ pin, host });
  }

  connect({ pin, token, host } = {}) {
    const targetHost = host || window.location.host;
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${targetHost}/ws?client=phone`;

    this.updateState('CONNECTING');

    try {
      this.ws = new WebSocket(wsUrl);
    } catch {
      this.updateState('ERROR');
      return;
    }

    this.ws.onopen = () => {
      if (token) {
        this.send({ type: EventTypes.AUTH, token, device: this.getDeviceName() });
      } else if (pin) {
        this.send({ type: EventTypes.PAIR, pin, device: this.getDeviceName() });
      }
      this.startPing();
    };

    this.ws.onmessage = (e) => {
      const msg = parseMessage(e.data);
      if (!msg || !msg.type) return;

      if (msg.type === EventTypes.PONG && msg.t) {
        this.rtt = Date.now() - msg.t;
        document.getElementById('ping-badge').textContent = `${this.rtt} ms`;
        return;
      }

      if (msg.type === EventTypes.PAIR_RESULT) {
        if (msg.success) {
          this.paired = true;
          this.token = msg.token;
          localStorage.setItem('aura_token', this.token);
          this.tvName = msg.tvName || 'LIVING ROOM TV';
          document.getElementById('header-tv-name').textContent = this.tvName;
          document.getElementById('pairing-dialog').style.display = 'none';
          this.updateState('CONNECTED');
          this.vibrate([20, 40, 20]);
        } else {
          this.paired = false;
          const errEl = document.getElementById('pairing-error');
          errEl.textContent = msg.error || 'Invalid PIN';
          errEl.style.display = 'block';
          this.updateState('DISCONNECTED');
        }
        return;
      }

      if (msg.type === EventTypes.AUTH_RESULT) {
        if (msg.success) {
          this.paired = true;
          this.tvName = msg.tvName || 'LIVING ROOM TV';
          document.getElementById('header-tv-name').textContent = this.tvName;
          document.getElementById('pairing-dialog').style.display = 'none';
          this.updateState('CONNECTED');
        } else {
          localStorage.removeItem('aura_token');
          this.token = null;
          this.paired = false;
          document.getElementById('pairing-dialog').style.display = 'flex';
          this.updateState('DISCONNECTED');
        }
        return;
      }

      if (msg.type === EventTypes.TEXT_REQUEST) {
        this.openTextSheet(msg.prompt || 'Type on phone for TV...');
        return;
      }

      if (msg.type === EventTypes.TEXT_DISMISS) {
        this.closeTextSheet();
        return;
      }
    };

    this.ws.onclose = () => {
      this.paired = false;
      this.updateState('DISCONNECTED');
      clearInterval(this.pingTimer);

      if (this.token) {
        setTimeout(() => {
          if (!this.paired) {
            this.updateState('RECONNECTING');
            this.connect({ token: this.token });
          }
        }, 2000);
      }
    };
  }

  send(data) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(serializeMessage(data));
    }
  }

  startPing() {
    clearInterval(this.pingTimer);
    this.pingTimer = setInterval(() => {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.send({ type: EventTypes.PING, t: Date.now() });
      }
    }, 2500);
  }

  updateState(state) {
    const dot = document.getElementById('conn-indicator');
    const label = document.getElementById('conn-state-label');

    label.textContent = state;
    if (state === 'CONNECTED') {
      dot.className = 'conn-dot connected';
    } else {
      dot.className = 'conn-dot disconnected';
    }
  }

  disconnectAndUnpair() {
    localStorage.removeItem('aura_token');
    this.token = null;
    this.paired = false;
    if (this.ws) this.ws.close();
    document.getElementById('settings-dialog').style.display = 'none';
    document.getElementById('pairing-dialog').style.display = 'flex';
    this.updateState('DISCONNECTED');
  }

  openTextSheet(prompt) {
    const sheet = document.getElementById('text-input-sheet');
    const input = document.getElementById('phone-input-field');
    document.getElementById('text-sheet-prompt').textContent = prompt;
    sheet.classList.add('open');
    input.value = '';
    setTimeout(() => input.focus(), 150);
  }

  closeTextSheet() {
    const sheet = document.getElementById('text-input-sheet');
    sheet.classList.remove('open');
    document.getElementById('phone-input-field').blur();
  }

  getDeviceName() {
    const ua = navigator.userAgent;
    if (/iPhone/i.test(ua)) return 'iPhone Controller';
    if (/iPad/i.test(ua)) return 'iPad Controller';
    if (/Pixel/i.test(ua)) return 'Pixel Controller';
    if (/Android/i.test(ua)) return 'Android Controller';
    return 'Phone Controller';
  }

  async initWakeLock() {
    if ('wakeLock' in navigator) {
      try {
        this.wakeLock = await navigator.wakeLock.request('screen');
        document.addEventListener('visibilitychange', async () => {
          if (this.wakeLock !== null && document.visibilityState === 'visible') {
            try {
              this.wakeLock = await navigator.wakeLock.request('screen');
            } catch {}
          }
        });
      } catch {}
    }
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.phoneController = new PhoneController();
});
