/**
 * Direct, minimal protocol for TV <-> Phone Controller communication.
 */

export const EventTypes = Object.freeze({
  // Pairing & Lifecycle
  PAIR: 'pair',
  PAIR_RESULT: 'pair_result',
  AUTH: 'auth',
  AUTH_RESULT: 'auth_result',
  STATUS: 'status',
  PING: 'ping',
  PONG: 'pong',

  // Raw and Logical Input Events
  POINTER_MOVE: 'pointer_move',
  TAP: 'tap',
  SELECT: 'select',
  SWIPE: 'swipe',
  BACK: 'back',
  HOME: 'home',

  // Text Entry
  TEXT_REQUEST: 'text_request',
  TEXT_INPUT: 'text_input',
  TEXT_DISMISS: 'text_dismiss',

  // Media
  MEDIA_COMMAND: 'media_command',
  MEDIA_STATE: 'media_state'
});

export function parseMessage(data) {
  try {
    return JSON.parse(data.toString());
  } catch {
    return null;
  }
}

export function serializeMessage(obj) {
  return JSON.stringify(obj);
}
