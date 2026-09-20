/**
 * Acceptance Test: Exact 19-Step Sequence Specified by User
 * 1. Start TV application
 * 2. TV displays pairing code
 * 3. Open controller on phone
 * 4. Phone connects to TV
 * 5. TV changes to CONNECTED
 * 6. Phone swipe RIGHT
 * 7. TV focus moves right
 * 8. Phone swipe DOWN
 * 9. TV focus moves down
 * 10. Phone TAP
 * 11. TV activates selected item
 * 12. Phone two-finger TAP
 * 13. TV goes back
 * 14. Phone three-finger TAP
 * 15. TV returns home
 * 16. Disconnect phone
 * 17. TV detects disconnection
 * 18. Reconnect phone
 * 19. TV resumes control
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { WebSocket } from 'ws';
import { EventTypes, serializeMessage } from '../shared/protocol/protocol.js';
import { SpatialFocusEngine } from '../shared/navigation/spatial.js';

// Minimal mock element for TV navigation testing
class MockTVElement {
  constructor(id, x, y, w = 120, h = 60) {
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
  }
  getAttribute(name) {
    if (name === 'data-focusable') return 'true';
    return null;
  }
  hasAttribute() { return false; }
  getBoundingClientRect() { return this.rect; }
  focus() {}
  blur() {}
  click() { this.clicked = true; }
}

test('Exact 19-Step Acceptance Test Sequence', async () => {
  const TEST_PORT = 4150;
  process.env.PORT = String(TEST_PORT);
  process.env.NO_AUTO_START = 'true';

  const { server, closeServer } = await import('../server/server.js');
  await new Promise(r => server.listen(TEST_PORT, '0.0.0.0', r));

  console.log('Step 1: Start TV application.');
  const tvEvents = [];
  const tvWs = new WebSocket(`ws://localhost:${TEST_PORT}/ws?client=tv`);
  tvWs.on('message', raw => tvEvents.push(JSON.parse(raw.toString())));
  await new Promise(r => tvWs.on('open', r));

  console.log('Step 2: TV displays pairing code.');
  await new Promise(r => setTimeout(r, 100));
  const initMsg = tvEvents.find(m => m.type === 'init_tv');
  assert.ok(initMsg, 'TV must receive init_tv');
  assert.ok(initMsg.pin, 'TV must have pair PIN');
  const tvPin = initMsg.pin;
  console.log(`       TV Pair PIN: ${tvPin}`);

  console.log('Step 3: Open controller on phone.');
  const phoneEvents = [];
  const phoneWs = new WebSocket(`ws://localhost:${TEST_PORT}/ws?client=phone`);
  phoneWs.on('message', raw => phoneEvents.push(JSON.parse(raw.toString())));
  await new Promise(r => phoneWs.on('open', r));

  console.log('Step 4: Phone connects to TV with PIN.');
  phoneWs.send(serializeMessage({ type: EventTypes.PAIR, pin: tvPin, device: 'Pixel 8' }));
  await new Promise(r => setTimeout(r, 100));
  const pairRes = phoneEvents.find(m => m.type === EventTypes.PAIR_RESULT);
  assert.ok(pairRes.success, 'Pairing must succeed');
  const savedToken = pairRes.token;

  console.log('Step 5: TV changes to CONNECTED.');
  const connMsg = tvEvents.find(m => m.type === EventTypes.STATUS && m.state === 'CONNECTED');
  assert.ok(connMsg, 'TV must transition to CONNECTED');

  // Setup spatial engine representing TV screen items:
  // Row 1 (Nav tabs): NavHome (0, 0), NavMovies (140, 0), NavShows (280, 0)
  // Row 2 (Cards): Card1 (0, 100), Card2 (140, 100), Card3 (280, 100)
  const elements = [
    new MockTVElement('nav-home', 0, 0),
    new MockTVElement('nav-movies', 140, 0),
    new MockTVElement('nav-shows', 280, 0),
    new MockTVElement('card-1', 0, 100),
    new MockTVElement('card-2', 140, 100),
    new MockTVElement('card-3', 280, 100)
  ];
  const root = { querySelectorAll: () => elements };
  const spatialEngine = new SpatialFocusEngine({ root });
  spatialEngine.focus(elements[0]); // Starts at nav-home
  assert.equal(spatialEngine.currentFocused.id, 'nav-home');

  console.log('Step 6: Phone swipe RIGHT.');
  phoneWs.send(serializeMessage({ type: EventTypes.SWIPE, direction: 'right' }));
  await new Promise(r => setTimeout(r, 100));
  const swipeRightMsg = tvEvents.find(m => m.type === EventTypes.SWIPE && m.direction === 'right');
  assert.ok(swipeRightMsg, 'TV must receive swipe right');
  spatialEngine.navigate(swipeRightMsg.direction);

  console.log('Step 7: TV focus moves right.');
  assert.equal(spatialEngine.currentFocused.id, 'nav-movies', 'Focus must move right to nav-movies');

  console.log('Step 8: Phone swipe DOWN.');
  phoneWs.send(serializeMessage({ type: EventTypes.SWIPE, direction: 'down' }));
  await new Promise(r => setTimeout(r, 100));
  const swipeDownMsg = tvEvents.find(m => m.type === EventTypes.SWIPE && m.direction === 'down');
  assert.ok(swipeDownMsg, 'TV must receive swipe down');
  spatialEngine.navigate(swipeDownMsg.direction);

  console.log('Step 9: TV focus moves down.');
  assert.equal(spatialEngine.currentFocused.id, 'card-2', 'Focus must move down to card-2');

  console.log('Step 10: Phone TAP.');
  phoneWs.send(serializeMessage({ type: EventTypes.TAP }));
  phoneWs.send(serializeMessage({ type: EventTypes.SELECT }));
  await new Promise(r => setTimeout(r, 100));
  const tapMsg = tvEvents.find(m => m.type === EventTypes.TAP);
  assert.ok(tapMsg, 'TV must receive tap');
  spatialEngine.select();

  console.log('Step 11: TV activates selected item.');
  assert.equal(elements[4].clicked, true, 'Card-2 must have been clicked/activated');

  console.log('Step 12: Phone two-finger TAP.');
  let tvBacked = false;
  spatialEngine.onBack = () => { tvBacked = true; };
  phoneWs.send(serializeMessage({ type: EventTypes.BACK }));
  await new Promise(r => setTimeout(r, 100));
  const backMsg = tvEvents.find(m => m.type === EventTypes.BACK);
  assert.ok(backMsg, 'TV must receive back message');
  spatialEngine.back();

  console.log('Step 13: TV goes back.');
  assert.equal(tvBacked, true, 'TV must trigger back action');

  console.log('Step 14: Phone three-finger TAP.');
  let tvHomed = false;
  spatialEngine.onHome = () => { tvHomed = true; };
  phoneWs.send(serializeMessage({ type: EventTypes.HOME }));
  await new Promise(r => setTimeout(r, 100));
  const homeMsg = tvEvents.find(m => m.type === EventTypes.HOME);
  assert.ok(homeMsg, 'TV must receive home message');
  spatialEngine.home();

  console.log('Step 15: TV returns home.');
  assert.equal(tvHomed, true, 'TV must trigger home action');

  console.log('Step 16: Disconnect phone.');
  phoneWs.close();
  await new Promise(r => setTimeout(r, 100));

  console.log('Step 17: TV detects disconnection.');
  const discMsg = tvEvents.find(m => m.type === EventTypes.STATUS && m.state === 'DISCONNECTED');
  assert.ok(discMsg, 'TV must transition to DISCONNECTED');

  console.log('Step 18: Reconnect phone.');
  const phoneWs2 = new WebSocket(`ws://localhost:${TEST_PORT}/ws?client=phone`);
  const phoneEvents2 = [];
  phoneWs2.on('message', raw => phoneEvents2.push(JSON.parse(raw.toString())));
  await new Promise(r => phoneWs2.on('open', r));

  phoneWs2.send(serializeMessage({ type: EventTypes.AUTH, token: savedToken, device: 'Pixel 8' }));
  await new Promise(r => setTimeout(r, 100));
  const authRes = phoneEvents2.find(m => m.type === EventTypes.AUTH_RESULT);
  assert.ok(authRes.success, 'Re-auth with saved token must succeed');

  console.log('Step 19: TV resumes control.');
  const resumedMsg = tvEvents.filter(m => m.type === EventTypes.STATUS && m.state === 'CONNECTED');
  assert.ok(resumedMsg.length >= 2, 'TV must resume control and emit CONNECTED again');

  // Cleanup
  tvWs.close();
  phoneWs2.close();
  await closeServer();
  console.log('✔ All 19 acceptance steps verified and passed!');
});
