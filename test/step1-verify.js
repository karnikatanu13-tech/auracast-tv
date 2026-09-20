/**
 * Step 1 Verification: Raw Protocol, Communication & Real Events
 * Verifies end-to-end WebSocket transmission, pairing, event routing, latency ping, and disconnect/reconnect.
 */

import { WebSocket } from 'ws';
import { EventTypes, serializeMessage } from '../shared/protocol/protocol.js';

async function verifyStep1() {
  console.log('=== VERIFYING STEP 1: REAL WEBSOCKET PROTOCOL & EVENTS ===');

  process.env.PORT = '4060';
  process.env.NO_AUTO_START = 'true';
  const { server, wss, closeServer } = await import('../server/server.js');

  await new Promise((resolve) => server.listen(4060, '0.0.0.0', resolve));
  console.log('✔ Server bound to 0.0.0.0:4060');

  const tvEvents = [];
  const phoneEvents = [];

  // 1. TV connects
  const tvWs = new WebSocket('ws://localhost:4060/ws?client=tv');
  tvWs.on('message', (raw) => tvEvents.push(JSON.parse(raw.toString())));
  await new Promise((resolve) => tvWs.on('open', resolve));

  await new Promise((r) => setTimeout(r, 100));
  const initMsg = tvEvents.find((m) => m.type === 'init_tv');
  if (!initMsg || !initMsg.pin) throw new Error('TV did not receive init_tv with PIN');
  console.log(`✔ TV connected. Pair PIN is: ${initMsg.pin}`);

  const activePin = initMsg.pin;

  // 2. Phone connects
  const phoneWs = new WebSocket('ws://localhost:4060/ws?client=phone');
  phoneWs.on('message', (raw) => phoneEvents.push(JSON.parse(raw.toString())));
  await new Promise((resolve) => phoneWs.on('open', resolve));
  console.log('✔ Phone WebSocket connected');

  // 3. Test Invalid PIN rejection
  phoneWs.send(serializeMessage({ type: EventTypes.PAIR, pin: '0000', device: 'TestPhone' }));
  await new Promise((r) => setTimeout(r, 100));
  const badRes = phoneEvents.find((m) => m.type === EventTypes.PAIR_RESULT && !m.success);
  if (!badRes) throw new Error('Bad PIN was not rejected');
  console.log('✔ Invalid PIN properly rejected');

  // 4. Test Valid PIN pairing
  phoneWs.send(serializeMessage({ type: EventTypes.PAIR, pin: activePin, device: 'Pixel 8' }));
  await new Promise((r) => setTimeout(r, 100));
  const goodRes = phoneEvents.find((m) => m.type === EventTypes.PAIR_RESULT && m.success);
  if (!goodRes || !goodRes.token) throw new Error('Valid PIN pairing failed');
  console.log('✔ Valid PIN paired. Token:', goodRes.token);

  const connectedNotif = tvEvents.find((m) => m.type === EventTypes.STATUS && m.state === 'CONNECTED');
  if (!connectedNotif) throw new Error('TV did not receive CONNECTED status');
  console.log('✔ TV received STATUS: CONNECTED');

  // 5. Test Real Input Events from Phone -> TV
  // Drag finger: pointer_move
  phoneWs.send(serializeMessage({ type: EventTypes.POINTER_MOVE, dx: 12, dy: -4 }));
  // Tap
  phoneWs.send(serializeMessage({ type: EventTypes.TAP }));
  // Select
  phoneWs.send(serializeMessage({ type: EventTypes.SELECT }));
  // Swipes: left, right, up, down
  phoneWs.send(serializeMessage({ type: EventTypes.SWIPE, direction: 'left' }));
  phoneWs.send(serializeMessage({ type: EventTypes.SWIPE, direction: 'right' }));
  phoneWs.send(serializeMessage({ type: EventTypes.SWIPE, direction: 'up' }));
  phoneWs.send(serializeMessage({ type: EventTypes.SWIPE, direction: 'down' }));
  // Back
  phoneWs.send(serializeMessage({ type: EventTypes.BACK }));
  // Home
  phoneWs.send(serializeMessage({ type: EventTypes.HOME }));

  await new Promise((r) => setTimeout(r, 150));

  const hasMove = tvEvents.some((m) => m.type === EventTypes.POINTER_MOVE && m.dx === 12 && m.dy === -4);
  const hasTap = tvEvents.some((m) => m.type === EventTypes.TAP);
  const hasSelect = tvEvents.some((m) => m.type === EventTypes.SELECT);
  const hasSwipeLeft = tvEvents.some((m) => m.type === EventTypes.SWIPE && m.direction === 'left');
  const hasSwipeRight = tvEvents.some((m) => m.type === EventTypes.SWIPE && m.direction === 'right');
  const hasSwipeUp = tvEvents.some((m) => m.type === EventTypes.SWIPE && m.direction === 'up');
  const hasSwipeDown = tvEvents.some((m) => m.type === EventTypes.SWIPE && m.direction === 'down');
  const hasBack = tvEvents.some((m) => m.type === EventTypes.BACK);
  const hasHome = tvEvents.some((m) => m.type === EventTypes.HOME);

  if (!hasMove) throw new Error('TV did not receive pointer_move');
  if (!hasTap) throw new Error('TV did not receive tap');
  if (!hasSelect) throw new Error('TV did not receive select');
  if (!hasSwipeLeft || !hasSwipeRight || !hasSwipeUp || !hasSwipeDown) throw new Error('TV did not receive all swipes');
  if (!hasBack) throw new Error('TV did not receive back');
  if (!hasHome) throw new Error('TV did not receive home');
  console.log('✔ All 9 input events (move, tap, select, 4 swipes, back, home) received by TV correctly');

  // 6. Test Ping/Pong Latency RTT measurement
  const tStart = Date.now();
  phoneWs.send(serializeMessage({ type: EventTypes.PING, t: tStart }));
  await new Promise((r) => setTimeout(r, 80));
  const pongMsg = phoneEvents.find((m) => m.type === EventTypes.PONG && m.t === tStart);
  if (!pongMsg) throw new Error('Phone did not receive PONG');
  const rtt = Date.now() - tStart;
  console.log(`✔ Real Ping/Pong roundtrip measured: ${rtt} ms`);

  // 7. Test Disconnect
  phoneWs.close();
  await new Promise((r) => setTimeout(r, 100));
  const disconnectedNotif = tvEvents.find((m) => m.type === EventTypes.STATUS && m.state === 'DISCONNECTED');
  if (!disconnectedNotif) throw new Error('TV did not detect disconnection');
  console.log('✔ TV detected real disconnect: STATUS: DISCONNECTED');

  // 8. Test Reconnect with saved token
  const phoneWs2 = new WebSocket('ws://localhost:4060/ws?client=phone');
  const phoneEvents2 = [];
  phoneWs2.on('message', (raw) => phoneEvents2.push(JSON.parse(raw.toString())));
  await new Promise((resolve) => phoneWs2.on('open', resolve));

  phoneWs2.send(serializeMessage({ type: EventTypes.AUTH, token: goodRes.token, device: 'Pixel 8' }));
  await new Promise((r) => setTimeout(r, 100));
  const authRes = phoneEvents2.find((m) => m.type === EventTypes.AUTH_RESULT && m.success);
  if (!authRes) throw new Error('Reconnect with token failed');
  console.log('✔ Reconnected with saved session token');

  // Clean up
  tvWs.close();
  phoneWs2.close();
  await closeServer();
  console.log('✔ Server closed cleanly');
  console.log('=== STEP 1 VERIFICATION 100% PASSED ===');
  process.exit(0);
}

verifyStep1().catch((err) => {
  console.error('STEP 1 FAILED:', err);
  process.exit(1);
});
