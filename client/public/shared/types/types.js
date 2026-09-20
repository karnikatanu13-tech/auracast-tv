/**
 * Shared types, schemas, and helpers for AuraCast TV & Controller
 */

/**
 * @typedef {Object} MediaItem
 * @property {string} id
 * @property {string} title
 * @property {string} subtitle
 * @property {string} category
 * @property {string} description
 * @property {string} rating
 * @property {string} duration
 * @property {string} year
 * @property {string[]} genres
 * @property {string} badge
 * @property {string} backdrop
 * @property {string} poster
 * @property {number} [progress]
 * @property {string} [videoType]
 * @property {string} [videoUrl]
 */

/**
 * @typedef {Object} ControllerSettings
 * @property {number} swipeThreshold
 * @property {number} swipeVelocityCutoff
 * @property {number} pointerSensitivity
 * @property {number} pointerAcceleration
 * @property {boolean} hapticFeedback
 * @property {boolean} tapToClick
 * @property {boolean} twoFingerBack
 * @property {boolean} threeFingerHome
 * @property {number} dimDisplayAfterSec
 * @property {string} theme
 * @property {string} mode
 */

export const ContentCategories = Object.freeze({
  HOME: 'home',
  MOVIES: 'movies',
  SHOWS: 'shows',
  APPS: 'apps',
  GAMES: 'games',
  MUSIC: 'music',
  SETTINGS: 'settings'
});

export const TVViews = Object.freeze({
  LAUNCHER: 'launcher',
  SEARCH: 'search',
  PLAYER: 'player',
  SETTINGS: 'settings',
  PAIRING_MODAL: 'pairing_modal',
  DETAIL_MODAL: 'detail_modal'
});
