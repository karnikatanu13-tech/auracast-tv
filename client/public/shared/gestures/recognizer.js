/**
 * Multi-Touch Gesture Recognizer for Invisible Trackpad Controller
 * Converts raw touch events into high-precision, low-latency TV commands and gestures.
 */

import { Gestures } from '../protocol/protocol.js';

export class GestureRecognizer {
  constructor(element, options = {}) {
    this.element = element;
    this.options = {
      swipeThreshold: options.swipeThreshold || 35, // px
      swipeVelocityCutoff: options.swipeVelocityCutoff || 0.22, // px/ms
      pointerSensitivity: options.pointerSensitivity || 1.6,
      pointerAcceleration: options.pointerAcceleration || 1.2,
      longPressDuration: options.longPressDuration || 550, // ms
      tapMaxDuration: options.tapMaxDuration || 280, // ms
      tapMaxDistance: options.tapMaxDistance || 15, // px
      edgeSwipeMargin: options.edgeSwipeMargin || 32, // px from screen edge
      pointerMode: options.pointerMode || false,
      onGesture: options.onGesture || (() => {}),
      onMove: options.onMove || (() => {}),
      onPointerMove: options.onPointerMove || (() => {})
    };

    this.activeTouches = new Map();
    this.gestureStartTime = 0;
    this.startTouchCount = 0;
    this.maxTouchCount = 0;
    this.touchPositions = [];
    this.longPressTimer = null;
    this.isLongPressTriggered = false;
    this.gestureResolved = false;
    this.lastMoveTime = 0;
    this.accumulatedDelta = { dx: 0, dy: 0 };
    this.isEdgeSwipeCandidate = false;

    this.bindEvents();
  }

  updateOptions(newOptions = {}) {
    Object.assign(this.options, newOptions);
  }

  setPointerMode(enable) {
    this.options.pointerMode = Boolean(enable);
  }

  bindEvents() {
    const el = this.element;

    // Prevent context menu and defaults
    el.addEventListener('contextmenu', (e) => e.preventDefault());

    // Touch events
    el.addEventListener('touchstart', this.handleTouchStart.bind(this), { passive: false });
    el.addEventListener('touchmove', this.handleTouchMove.bind(this), { passive: false });
    el.addEventListener('touchend', this.handleTouchEnd.bind(this), { passive: false });
    el.addEventListener('touchcancel', this.handleTouchCancel.bind(this), { passive: false });

    // Fallback mouse support for testing on laptop/desktop
    let isMouseDown = false;
    let mouseStartTime = 0;
    let mouseStartPos = { x: 0, y: 0 };
    let mouseLastPos = { x: 0, y: 0 };

    el.addEventListener('mousedown', (e) => {
      isMouseDown = true;
      mouseStartTime = Date.now();
      mouseStartPos = { x: e.clientX, y: e.clientY };
      mouseLastPos = { x: e.clientX, y: e.clientY };
      this.clearLongPress();
      this.longPressTimer = setTimeout(() => {
        if (isMouseDown) {
          this.options.onGesture(Gestures.LONG_PRESS, { x: e.clientX, y: e.clientY });
        }
      }, this.options.longPressDuration);
    });

    window.addEventListener('mousemove', (e) => {
      if (!isMouseDown) return;
      const dx = e.clientX - mouseLastPos.x;
      const dy = e.clientY - mouseLastPos.y;
      mouseLastPos = { x: e.clientX, y: e.clientY };

      if (this.options.pointerMode) {
        this.options.onPointerMove(dx, dy);
      }
    });

    window.addEventListener('mouseup', (e) => {
      if (!isMouseDown) return;
      isMouseDown = false;
      this.clearLongPress();

      const duration = Date.now() - mouseStartTime;
      const dx = e.clientX - mouseStartPos.x;
      const dy = e.clientY - mouseStartPos.y;
      const dist = Math.hypot(dx, dy);

      if (duration < this.options.tapMaxDuration && dist < this.options.tapMaxDistance) {
        this.options.onGesture(Gestures.TAP, { x: e.clientX, y: e.clientY });
      } else if (dist >= this.options.swipeThreshold) {
        if (Math.abs(dx) > Math.abs(dy)) {
          this.options.onGesture(dx > 0 ? Gestures.SWIPE_RIGHT : Gestures.SWIPE_LEFT, { distance: Math.abs(dx) });
        } else {
          this.options.onGesture(dy > 0 ? Gestures.SWIPE_DOWN : Gestures.SWIPE_UP, { distance: Math.abs(dy) });
        }
      }
    });
  }

  handleTouchStart(e) {
    e.preventDefault();

    const now = Date.now();
    const touchList = e.touches;

    if (touchList.length === 1 && this.activeTouches.size === 0) {
      // First finger down
      this.gestureStartTime = now;
      this.startTouchCount = 1;
      this.maxTouchCount = 1;
      this.gestureResolved = false;
      this.isLongPressTriggered = false;
      this.accumulatedDelta = { dx: 0, dy: 0 };
      this.lastMoveTime = now;

      const t = touchList[0];
      this.isEdgeSwipeCandidate = t.clientX <= this.options.edgeSwipeMargin;

      // Start long press timer
      this.clearLongPress();
      this.longPressTimer = setTimeout(() => {
        if (!this.gestureResolved && this.activeTouches.size === 1) {
          this.isLongPressTriggered = true;
          this.gestureResolved = true;
          const pos = this.activeTouches.get(t.identifier) || { x: t.clientX, y: t.clientY };
          this.options.onGesture(Gestures.LONG_PRESS, { x: pos.x, y: pos.y });
        }
      }, this.options.longPressDuration);
    } else {
      // Multi-touch finger added
      this.clearLongPress();
      this.maxTouchCount = Math.max(this.maxTouchCount, touchList.length);
    }

    // Cache initial positions
    for (let i = 0; i < touchList.length; i++) {
      const t = touchList[i];
      if (!this.activeTouches.has(t.identifier)) {
        this.activeTouches.set(t.identifier, {
          startX: t.clientX,
          startY: t.clientY,
          lastX: t.clientX,
          lastY: t.clientY,
          startTime: now
        });
      }
    }
  }

  handleTouchMove(e) {
    e.preventDefault();

    const now = Date.now();
    const dt = Math.max(1, now - this.lastMoveTime);
    this.lastMoveTime = now;

    if (e.touches.length === 1 && this.activeTouches.size >= 1) {
      const t = e.touches[0];
      const state = this.activeTouches.get(t.identifier);
      if (!state) return;

      const deltaX = t.clientX - state.lastX;
      const deltaY = t.clientY - state.lastY;
      const totalDx = t.clientX - state.startX;
      const totalDy = t.clientY - state.startY;
      const totalDist = Math.hypot(totalDx, totalDy);

      state.lastX = t.clientX;
      state.lastY = t.clientY;

      // Cancel long press if finger moved beyond tap distance
      if (totalDist > this.options.tapMaxDistance) {
        this.clearLongPress();
      }

      // Check Edge Swipe Back
      if (this.isEdgeSwipeCandidate && !this.gestureResolved && totalDx > 55 && Math.abs(totalDy) < 40) {
        this.gestureResolved = true;
        this.options.onGesture(Gestures.EDGE_SWIPE, { distance: totalDx });
        return;
      }

      if (this.options.pointerMode) {
        // Fluid pointer / air mouse mode
        const sens = this.options.pointerSensitivity;
        const accel = this.options.pointerAcceleration;
        const speed = Math.hypot(deltaX, deltaY);
        const factor = sens * Math.pow(Math.max(1, speed / 5), accel - 1);
        this.options.onPointerMove(deltaX * factor, deltaY * factor, dt);
      } else {
        // Step-based remote navigation: accumulate delta for responsive discrete ticks
        this.accumulatedDelta.dx += deltaX;
        this.accumulatedDelta.dy += deltaY;

        // Also stream raw move if listener needs it
        this.options.onMove(deltaX, deltaY, dt);
      }
    } else if (e.touches.length === 2) {
      // 2-finger move tracking
      this.clearLongPress();
    }
  }

  handleTouchEnd(e) {
    e.preventDefault();
    this.clearLongPress();

    const now = Date.now();
    const duration = now - this.gestureStartTime;

    // Remaining touches
    const remainingCount = e.touches.length;

    if (remainingCount === 0) {
      // All fingers lifted, process gesture
      if (!this.gestureResolved && !this.isLongPressTriggered) {
        if (this.maxTouchCount === 1) {
          this.resolveSingleFingerGesture(duration);
        } else if (this.maxTouchCount === 2) {
          this.resolveTwoFingerGesture(duration);
        } else if (this.maxTouchCount >= 3) {
          this.resolveThreeFingerGesture(duration);
        }
      }

      // Reset
      this.activeTouches.clear();
      this.maxTouchCount = 0;
      this.startTouchCount = 0;
      this.gestureResolved = false;
      this.isLongPressTriggered = false;
      this.isEdgeSwipeCandidate = false;
      this.accumulatedDelta = { dx: 0, dy: 0 };
    }
  }

  handleTouchCancel(e) {
    this.clearLongPress();
    this.activeTouches.clear();
    this.maxTouchCount = 0;
    this.gestureResolved = false;
    this.isLongPressTriggered = false;
  }

  clearLongPress() {
    if (this.longPressTimer) {
      clearTimeout(this.longPressTimer);
      this.longPressTimer = null;
    }
  }

  resolveSingleFingerGesture(duration) {
    // Get last tracked touch
    const entries = Array.from(this.activeTouches.values());
    if (entries.length === 0) return;
    const t = entries[0];

    const dx = t.lastX - t.startX;
    const dy = t.lastY - t.startY;
    const dist = Math.hypot(dx, dy);
    const velocity = dist / Math.max(1, duration);

    // Check Tap
    if (duration < this.options.tapMaxDuration && dist <= this.options.tapMaxDistance) {
      this.gestureResolved = true;
      this.options.onGesture(Gestures.TAP, { x: t.lastX, y: t.lastY, duration });
      return;
    }

    // Check 1-finger Swipe
    if (dist >= this.options.swipeThreshold || velocity >= this.options.swipeVelocityCutoff) {
      this.gestureResolved = true;
      const absDx = Math.abs(dx);
      const absDy = Math.abs(dy);

      if (absDx > absDy) {
        // Horizontal Swipe
        const gesture = dx > 0 ? Gestures.SWIPE_RIGHT : Gestures.SWIPE_LEFT;
        this.options.onGesture(gesture, { distance: absDx, velocity, dx, dy });
      } else {
        // Vertical Swipe
        const gesture = dy > 0 ? Gestures.SWIPE_DOWN : Gestures.SWIPE_UP;
        this.options.onGesture(gesture, { distance: absDy, velocity, dx, dy });
      }
    }
  }

  resolveTwoFingerGesture(duration) {
    const touches = Array.from(this.activeTouches.values());
    if (touches.length < 2) {
      // 2 finger tap triggered even if lifted slightly unevenly
      if (duration < 400) {
        this.gestureResolved = true;
        this.options.onGesture(Gestures.TWO_FINGER_TAP, { duration });
      }
      return;
    }

    const t1 = touches[0];
    const t2 = touches[1];

    const avgDx = ((t1.lastX - t1.startX) + (t2.lastX - t2.startX)) / 2;
    const avgDy = ((t1.lastY - t1.startY) + (t2.lastY - t2.startY)) / 2;
    const dist = Math.hypot(avgDx, avgDy);

    if (duration < 400 && dist <= 25) {
      // 2-Finger Tap -> Back
      this.gestureResolved = true;
      this.options.onGesture(Gestures.TWO_FINGER_TAP, { duration });
    } else if (dist >= this.options.swipeThreshold) {
      this.gestureResolved = true;
      if (Math.abs(avgDy) > Math.abs(avgDx)) {
        // 2-Finger Vertical Swipe -> Fast Scroll
        const gesture = avgDy > 0 ? Gestures.TWO_FINGER_SWIPE_DOWN : Gestures.TWO_FINGER_SWIPE_UP;
        this.options.onGesture(gesture, { distance: Math.abs(avgDy) });
      } else {
        // 2-Finger Horizontal Swipe -> Category / Page Navigation
        const gesture = avgDx > 0 ? Gestures.TWO_FINGER_SWIPE_RIGHT : Gestures.TWO_FINGER_SWIPE_LEFT;
        this.options.onGesture(gesture, { distance: Math.abs(avgDx) });
      }
    }
  }

  resolveThreeFingerGesture(duration) {
    // 3-Finger Tap -> Home
    if (duration < 600) {
      this.gestureResolved = true;
      this.options.onGesture(Gestures.THREE_FINGER_TAP, { duration });
    }
  }
}
