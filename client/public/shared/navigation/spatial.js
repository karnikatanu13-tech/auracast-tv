/**
 * Deterministic 2D Spatial Navigation Engine
 * Navigates between focusable elements based on actual geometric positions.
 */

export class SpatialFocusEngine {
  constructor(options = {}) {
    this.root = options.root || null;
    this.currentFocused = null;
    this.onFocusChange = options.onFocusChange || null;
    this.onSelect = options.onSelect || null;
    this.onBack = options.onBack || null;
    this.onHome = options.onHome || null;
  }

  setRoot(element) {
    this.root = element;
  }

  getFocusableElements() {
    if (!this.root && typeof document !== 'undefined') {
      this.root = document.body;
    }
    if (!this.root) return [];

    const elements = Array.from(this.root.querySelectorAll('[data-focusable="true"], .focusable'));
    return elements.filter((el) => {
      if (el.hasAttribute('disabled') || el.getAttribute('aria-hidden') === 'true') {
        return false;
      }
      if (typeof window !== 'undefined') {
        const style = window.getComputedStyle(el);
        if (style.display === 'none' || style.visibility === 'hidden') return false;
      }
      const rect = el.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0;
    });
  }

  focusDefault() {
    const all = this.getFocusableElements();
    if (all.length > 0) {
      this.focus(all[0]);
    }
  }

  focus(el) {
    if (!el) return;
    if (this.currentFocused === el) return;

    if (this.currentFocused) {
      this.currentFocused.classList.remove('focused');
      this.currentFocused.blur();
    }

    this.currentFocused = el;
    el.classList.add('focused');
    el.focus();

    // Scroll into view if container is scrollable
    if (typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
    }

    if (typeof this.onFocusChange === 'function') {
      this.onFocusChange(el);
    }
  }

  /**
   * Move focus in direction: 'UP' | 'DOWN' | 'LEFT' | 'RIGHT'
   */
  navigate(direction) {
    direction = direction.toUpperCase();

    if (!this.currentFocused || !this.currentFocused.isConnected) {
      this.focusDefault();
      return true;
    }

    const current = this.currentFocused;
    const currentRect = current.getBoundingClientRect();
    const currentCenter = {
      x: currentRect.left + currentRect.width / 2,
      y: currentRect.top + currentRect.height / 2
    };

    const candidates = this.getFocusableElements().filter((el) => el !== current);
    if (candidates.length === 0) return false;

    let bestElement = null;
    let lowestScore = Infinity;

    for (const cand of candidates) {
      const candRect = cand.getBoundingClientRect();
      const candCenter = {
        x: candRect.left + candRect.width / 2,
        y: candRect.top + candRect.height / 2
      };

      let inDirection = false;
      let primaryDist = 0;
      let orthogonalDist = 0;
      let overlapsOrthogonal = false;

      switch (direction) {
        case 'RIGHT':
          inDirection = candCenter.x > currentCenter.x + 2;
          primaryDist = candRect.left - currentRect.right;
          orthogonalDist = Math.abs(candCenter.y - currentCenter.y);
          overlapsOrthogonal = candRect.bottom > currentRect.top && candRect.top < currentRect.bottom;
          break;

        case 'LEFT':
          inDirection = candCenter.x < currentCenter.x - 2;
          primaryDist = currentRect.left - candRect.right;
          orthogonalDist = Math.abs(candCenter.y - currentCenter.y);
          overlapsOrthogonal = candRect.bottom > currentRect.top && candRect.top < currentRect.bottom;
          break;

        case 'DOWN':
          inDirection = candCenter.y > currentCenter.y + 2;
          primaryDist = candRect.top - currentRect.bottom;
          orthogonalDist = Math.abs(candCenter.x - currentCenter.x);
          overlapsOrthogonal = candRect.right > currentRect.left && candRect.left < currentRect.right;
          break;

        case 'UP':
          inDirection = candCenter.y < currentCenter.y - 2;
          primaryDist = currentRect.top - candRect.bottom;
          orthogonalDist = Math.abs(candCenter.x - currentCenter.x);
          overlapsOrthogonal = candRect.right > currentRect.left && candRect.left < currentRect.right;
          break;
      }

      if (!inDirection) continue;

      if (primaryDist < 0) primaryDist = 0;
      // Elements directly in line of travel get major priority
      const score = primaryDist + orthogonalDist * (overlapsOrthogonal ? 0.6 : 2.2);

      if (score < lowestScore) {
        lowestScore = score;
        bestElement = cand;
      }
    }

    if (bestElement) {
      this.focus(bestElement);
      return true;
    }

    return false; // Reached edge/boundary
  }

  select() {
    if (!this.currentFocused) return;
    if (typeof this.onSelect === 'function') {
      const handled = this.onSelect(this.currentFocused);
      if (handled) return;
    }
    this.currentFocused.click();
  }

  back() {
    if (typeof this.onBack === 'function') {
      this.onBack();
    }
  }

  home() {
    if (typeof this.onHome === 'function') {
      this.onHome();
    }
  }
}
