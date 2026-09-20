/**
 * Step 2 Verification: 2D Spatial Focus Engine Test
 * Verifies grid navigation: A -> B -> C -> G -> F -> B -> A.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { SpatialFocusEngine } from '../shared/navigation/spatial.js';

// Minimal DOM Element Mock with bounding rect calculation
class MockElement {
  constructor(id, x, y, w = 100, h = 60) {
    this.id = id;
    this.rect = { left: x, top: y, right: x + w, bottom: y + h, width: w, height: h };
    this.classList = {
      classes: new Set(),
      add(c) { this.classes.add(c); },
      remove(c) { this.classes.delete(c); },
      contains(c) { return this.classes.has(c); }
    };
    this.isConnected = true;
    this.clicked = false;
    this.focused = false;
  }

  getAttribute(name) {
    if (name === 'data-focusable') return 'true';
    return null;
  }

  hasAttribute(name) {
    return false;
  }

  getBoundingClientRect() {
    return this.rect;
  }

  focus() {
    this.focused = true;
  }

  blur() {
    this.focused = false;
  }

  click() {
    this.clicked = true;
  }
}

// Minimal container mock
class MockRoot {
  constructor(elements) {
    this.elements = elements;
  }

  querySelectorAll() {
    return this.elements;
  }
}

test('Spatial Focus Engine - Exact 3x4 Grid Navigation', () => {
  // Grid layout:
  // Row 0: A (0,0)    B (120,0)   C (240,0)   D (360,0)
  // Row 1: E (0,80)   F (120,80)  G (240,80)  H (360,80)
  // Row 2: I (0,160)  J (120,160) K (240,160) L (360,160)

  const ids = [
    ['A', 'B', 'C', 'D'],
    ['E', 'F', 'G', 'H'],
    ['I', 'J', 'K', 'L']
  ];

  const elements = [];
  const map = {};

  ids.forEach((row, rIdx) => {
    row.forEach((id, cIdx) => {
      const el = new MockElement(id, cIdx * 120, rIdx * 80);
      elements.push(el);
      map[id] = el;
    });
  });

  const root = new MockRoot(elements);
  const engine = new SpatialFocusEngine({ root });

  // Initial focus
  engine.focus(map['A']);
  assert.equal(engine.currentFocused.id, 'A', 'Initial focus should be A');

  // A -> RIGHT -> B
  assert.equal(engine.navigate('RIGHT'), true);
  assert.equal(engine.currentFocused.id, 'B', 'Should navigate from A to B');

  // B -> RIGHT -> C
  assert.equal(engine.navigate('RIGHT'), true);
  assert.equal(engine.currentFocused.id, 'C', 'Should navigate from B to C');

  // C -> DOWN -> G
  assert.equal(engine.navigate('DOWN'), true);
  assert.equal(engine.currentFocused.id, 'G', 'Should navigate from C to G');

  // G -> DOWN -> K
  assert.equal(engine.navigate('DOWN'), true);
  assert.equal(engine.currentFocused.id, 'K', 'Should navigate from G to K');

  // K -> LEFT -> J
  assert.equal(engine.navigate('LEFT'), true);
  assert.equal(engine.currentFocused.id, 'J', 'Should navigate from K to J');

  // J -> UP -> F
  assert.equal(engine.navigate('UP'), true);
  assert.equal(engine.currentFocused.id, 'F', 'Should navigate from J to F');

  // F -> UP -> B
  assert.equal(engine.navigate('UP'), true);
  assert.equal(engine.currentFocused.id, 'B', 'Should navigate from F to B');

  // B -> LEFT -> A
  assert.equal(engine.navigate('LEFT'), true);
  assert.equal(engine.currentFocused.id, 'A', 'Should navigate from B to A');

  // A -> Boundary Check LEFT (no element to left)
  const moved = engine.navigate('LEFT');
  assert.equal(moved, false, 'Boundary left should return false');
  assert.equal(engine.currentFocused.id, 'A', 'Focus should remain on A at boundary');

  // Select A
  engine.select();
  assert.equal(map['A'].clicked, true, 'select() should trigger click on focused item');

  console.log('✔ 3x4 Grid spatial navigation test passed completely');
});
