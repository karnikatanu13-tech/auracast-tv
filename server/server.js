/**
 * High-performance, zero-fluff local WebSocket and HTTP coordinator.
 * Binds to 0.0.0.0 for real LAN phone connections.
 */

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { WebSocketServer, WebSocket } from 'ws';

import { EventTypes, parseMessage, serializeMessage } from '../shared/protocol/protocol.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

const PORT = parseInt(process.env.PORT || '3000', 10);
const HOST = '0.0.0.0';

// Detect local LAN IPv4 address
function getLocalLANAddress() {
  const interfaces = os.networkInterfaces();
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name] || []) {
      if (iface.family === 'IPv4' && !iface.internal) {
        return iface.address;
      }
    }
  }
  return '127.0.0.1';
}

const localIp = getLocalLANAddress();
const TV_NAME = 'LIVING ROOM TV';
let currentPin = '4721';
const pairedTokens = new Set();
const pairedDeviceNames = new Map();

// Active sockets
const tvSockets = new Set();
const phoneSockets = new Map(); // ws -> { paired, token, device }

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.mp4': 'video/mp4'
};

// Load local .env safely without external dependencies
function loadEnv() {
  const envPaths = [path.join(ROOT_DIR, '.env'), path.join(os.homedir(), '.env')];
  for (const envPath of envPaths) {
    if (fs.existsSync(envPath)) {
      try {
        const content = fs.readFileSync(envPath, 'utf8');
        for (const line of content.split('\n')) {
          const trimmed = line.trim();
          if (!trimmed || trimmed.startsWith('#')) continue;
          const eqIdx = trimmed.indexOf('=');
          if (eqIdx !== -1) {
            const key = trimmed.slice(0, eqIdx).trim();
            const val = trimmed.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, '');
            if (!process.env[key]) {
              process.env[key] = val;
            }
          }
        }
      } catch (err) {}
    }
  }
}
loadEnv();

const YT_CONFIG_FILE = path.join(ROOT_DIR, 'server', 'yt-config.json');

function getYtConfig() {
  try {
    if (fs.existsSync(YT_CONFIG_FILE)) {
      const data = JSON.parse(fs.readFileSync(YT_CONFIG_FILE, 'utf8'));
      return {
        apiKey: data.apiKey || process.env.YOUTUBE_API_KEY || '',
        masterPin: data.masterPin || currentPin || '4721'
      };
    }
  } catch (err) {}
  return {
    apiKey: process.env.YOUTUBE_API_KEY || '',
    masterPin: currentPin || '4721'
  };
}

function saveYtConfig(config) {
  try {
    fs.writeFileSync(YT_CONFIG_FILE, JSON.stringify(config, null, 2), 'utf8');
    return true;
  } catch (err) {
    return false;
  }
}

// Candidate static roots, in resolution order. Files are only ever served from
// inside one of these roots, which keeps path traversal from escaping the app.
const STATIC_ROOTS = [
  { prefix: '/assets/', base: path.join(ROOT_DIR, 'screensaver', 'dist', 'public', 'assets') },
  { prefix: '/screensaver/dist/public/', base: path.join(ROOT_DIR, 'screensaver', 'dist', 'public') },
  { prefix: '/wlpr/', base: path.join(ROOT_DIR, 'downloads', 'wlpr') },
  { prefix: '/downloads/', base: path.join(ROOT_DIR, 'downloads') },
  { prefix: '/apps/', base: path.join(ROOT_DIR, 'apps') },
  { prefix: '/tv/', base: path.join(ROOT_DIR, 'apps', 'tv') },
  { prefix: '/controller/', base: path.join(ROOT_DIR, 'apps', 'controller') },
  { prefix: '/shared/', base: path.join(ROOT_DIR, 'shared') },
  { prefix: '', base: ROOT_DIR }
];

const APP_SHELL_FILE = path.join(ROOT_DIR, 'screensaver', 'dist', 'public', 'index.html');

/**
 * Map a URL pathname to a candidate file on disk.
 * Returns null when the path would escape every static root.
 */
function resolveStaticFile(pathname) {
  for (const { prefix, base } of STATIC_ROOTS) {
    const candidates = [];
    const rel = pathname.startsWith(prefix) ? pathname.slice(prefix.length) : pathname;
    if (!rel) continue;
    // "rel" and "rel/" both address the file or a directory index beneath it.
    if (!rel.endsWith('/')) candidates.push(rel);
    candidates.push(path.posix.join(rel, 'index.html'));
    for (const rel of candidates) {
      const resolved = path.resolve(base, rel);
      if (resolved !== base && !resolved.startsWith(base + path.sep)) continue;
      try {
        if (fs.statSync(resolved).isFile()) return resolved;
      } catch {}
    }
  }
  return null;
}

function maskApiKey(key) {
  if (!key || key.length < 8) return '';
  return key.slice(0, 6) + '••••••••' + key.slice(-4);
}

function readJsonBody(req) {
  return new Promise((resolve) => {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      try {
        resolve(JSON.parse(body || '{}'));
      } catch {
        resolve({});
      }
    });
  });
}

// HTTP Static Server
const server = http.createServer(async (req, res) => {
  let pathname = '/';
  let queryParams = new URLSearchParams();
  try {
    const parsedUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    pathname = decodeURIComponent(parsedUrl.pathname);
    queryParams = parsedUrl.searchParams;
  } catch {
    try {
      pathname = req.url ? req.url.split('?')[0] : '/';
      if (req.url && req.url.includes('?')) {
        queryParams = new URLSearchParams(req.url.split('?')[1]);
      }
    } catch {
      pathname = '/';
    }
  }

  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  // --- YouTube Data API v3 Proxy & Password-Locked Config ---
  if (pathname.startsWith('/api/yt/')) {
    const config = getYtConfig();

    if (pathname === '/api/yt/config') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        hasKey: Boolean(config.apiKey),
        hasEnvKey: Boolean(process.env.YOUTUBE_API_KEY),
        isLocked: true,
        quotaStatus: 'ready'
      }));
      return;
    }

    if (pathname === '/api/yt/unlock' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const pin = String(body.pin || '').trim();
      if (pin === config.masterPin || pin === currentPin) {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          success: true,
          hasKey: Boolean(config.apiKey),
          maskedKey: maskApiKey(config.apiKey)
        }));
      } else {
        res.writeHead(401, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, message: 'Invalid Master PIN' }));
      }
      return;
    }

    if (pathname === '/api/yt/save-key' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const pin = String(body.pin || '').trim();
      if (pin === config.masterPin || pin === currentPin) {
        const newKey = String(body.apiKey || '').trim();
        const newPin = String(body.newPin || '').trim();
        config.apiKey = newKey;
        if (newPin) config.masterPin = newPin;
        saveYtConfig(config);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          success: true,
          message: 'YouTube API Key securely locked & active!',
          hasKey: Boolean(newKey),
          maskedKey: maskApiKey(newKey)
        }));
      } else {
        res.writeHead(401, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, message: 'Invalid Master PIN' }));
      }
      return;
    }

    // Proxy routes automatically use the server's locked key or client override key
    const activeKey = queryParams.get('key') || config.apiKey || process.env.YOUTUBE_API_KEY || '';

    if (!activeKey) {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ items: [], fallback: true, message: 'No API key provided. Using local catalog.' }));
      return;
    }

    try {
      let targetUrl = '';
      if (pathname === '/api/yt/videos') {
        const videoId = queryParams.get('id');
        const maxResults = queryParams.get('maxResults') || '24';
        if (videoId) {
          targetUrl = `https://www.googleapis.com/youtube/v3/videos?part=snippet,contentDetails,statistics&id=${encodeURIComponent(videoId)}&key=${encodeURIComponent(activeKey)}`;
        } else {
          targetUrl = `https://www.googleapis.com/youtube/v3/videos?part=snippet,contentDetails,statistics&chart=mostPopular&regionCode=US&maxResults=${maxResults}&key=${encodeURIComponent(activeKey)}`;
        }
      } else if (pathname === '/api/yt/search') {
        const q = queryParams.get('q') || '';
        targetUrl = `https://www.googleapis.com/youtube/v3/search?part=snippet&maxResults=24&q=${encodeURIComponent(q)}&type=video,channel&key=${encodeURIComponent(activeKey)}`;
      } else if (pathname === '/api/yt/comments') {
        const videoId = queryParams.get('videoId') || '';
        targetUrl = `https://www.googleapis.com/youtube/v3/commentThreads?part=snippet&videoId=${encodeURIComponent(videoId)}&maxResults=20&key=${encodeURIComponent(activeKey)}`;
      } else if (pathname === '/api/yt/channels') {
        const channelId = queryParams.get('id') || '';
        targetUrl = `https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics&id=${encodeURIComponent(channelId)}&key=${encodeURIComponent(activeKey)}`;
      }

      if (targetUrl) {
        const ytRes = await fetch(targetUrl);
        const data = await ytRes.json();
        res.writeHead(ytRes.status, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(data));
        return;
      }
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: err.message, fallback: true }));
      return;
    }
  }

  // API endpoints
  if (pathname === '/api/info') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
      tvName: TV_NAME,
      pin: currentPin,
      lanIp: localIp,
      port: PORT,
      tvUrl: `http://${localIp}:${PORT}/tv`,
      controllerUrl: `http://${localIp}:${PORT}/controller?pin=${currentPin}`,
      hasConnectedPhone: Array.from(phoneSockets.values()).some(p => p.paired)
    }));
    return;
  }

  if (pathname === '/api/refresh-pin') {
    currentPin = String(Math.floor(1000 + Math.random() * 9000));
    broadcastToTV({ type: 'pin_update', pin: currentPin });
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ pin: currentPin }));
    return;
  }

  if (pathname === '/api/wallpapers') {
    const wlprDir = path.join(ROOT_DIR, 'downloads', 'wlpr');
    fs.readdir(wlprDir, (err, files) => {
      if (err) {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ wallpapers: [] }));
        return;
      }
      const valid = files.filter(f => /\.(jpe?g|png|webp)$/i.test(f)).map(f => `/downloads/wlpr/${encodeURIComponent(f)}`);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ wallpapers: valid }));
    });
    return;
  }

  // File resolution
  // Project flow: splash (/) -> slideshow (/screensaver) -> hub (/next).
  // Default route is the splash page, NOT the TV home (that's /tv or /home).
  let filePath = '';
  // Pages the client app renders on its own; always fall through to the app shell
  // so deep links survive a refresh instead of hitting a plain-text 404.
  const APP_ROUTES = new Set(['/cinema', '/storage', '/index.html']);
  const stripSlash = p => (p.length > 1 && p.endsWith('/') ? p.slice(0, -1) : p);
  const bare = stripSlash(pathname);
  if (APP_ROUTES.has(pathname) || APP_ROUTES.has(bare) || APP_ROUTES.has(pathname + '/')) {
    filePath = APP_SHELL_FILE;
  } else if (pathname === '/' || pathname === '/splash' || pathname === '/splash/') {
    filePath = path.join(ROOT_DIR, 'screensaver', 'dist', 'public', 'index.html');
  } else if (pathname === '/tv' || pathname === '/tv/' || pathname === '/home.html' || pathname === '/home') {
    filePath = path.join(ROOT_DIR, 'apps', 'tv', 'index.html');
  } else if (pathname === '/youtube' || pathname === '/youtube/' || pathname === '/yt' || pathname === '/yt/' || pathname === '/youtube-splash' || pathname === '/youtube-splash/' || pathname === '/livetv' || pathname === '/livetv/') {
    filePath = path.join(ROOT_DIR, 'screensaver', 'dist', 'public', 'index.html');
  } else if (pathname === '/youtube-classic' || pathname === '/youtube.html') {
    filePath = path.join(ROOT_DIR, 'apps', 'youtube', 'index.html');
  } else if (pathname === '/sample' || pathname === '/sample/' || pathname === '/sample.html') {
    filePath = path.join(ROOT_DIR, 'sample.html');
  } else if (pathname === '/controller' || pathname === '/controller/') {
    filePath = path.join(ROOT_DIR, 'apps', 'controller', 'index.html');
  } else {
    // Serve a real file when one exists (assets, images, wallpapers, the TV and
    // controller sub-apps). SPA routes fall back to the app shell so the client
    // router can decide what to render.
    filePath = resolveStaticFile(pathname) || APP_SHELL_FILE;
  }

  fs.stat(filePath, (err, stats) => {
    if (err || !stats.isFile()) {
      if (filePath !== APP_SHELL_FILE) {
        // The app shell is missing from disk; this is a real server fault.
        res.writeHead(500, { 'Content-Type': 'text/plain' });
        res.end('500 App shell unavailable: ' + path.relative(ROOT_DIR, APP_SHELL_FILE));
        return;
      }
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('404 Not Found: ' + pathname);
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';

    res.writeHead(200, {
      'Content-Type': contentType,
      'Cache-Control': 'no-cache',
      'Content-Length': stats.size
    });

    fs.createReadStream(filePath).pipe(res);
  });
});

// WebSocket Server
const wss = new WebSocketServer({ server, path: '/ws' });

function broadcastToTV(message) {
  const payload = serializeMessage(message);
  for (const tv of tvSockets) {
    if (tv.readyState === WebSocket.OPEN) {
      tv.send(payload);
    }
  }
}

function broadcastToPhones(message) {
  const payload = serializeMessage(message);
  for (const [ws, info] of phoneSockets.entries()) {
    if (ws.readyState === WebSocket.OPEN && info.paired) {
      ws.send(payload);
    }
  }
}

wss.on('connection', (ws, req) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const clientType = url.searchParams.get('client') || 'unknown';

  let clientInfo = {
    type: clientType,
    paired: false,
    token: null,
    device: 'Unknown Device'
  };

  if (clientType === 'tv') {
    tvSockets.add(ws);
    const hasPaired = Array.from(phoneSockets.values()).some(p => p.paired);
    ws.send(serializeMessage({
      type: 'init_tv',
      tvName: TV_NAME,
      pin: currentPin,
      lanIp: localIp,
      port: PORT,
      connected: hasPaired
    }));
  } else {
    phoneSockets.set(ws, clientInfo);
  }

  ws.on('message', (raw) => {
    const msg = parseMessage(raw);
    if (!msg || !msg.type) return;

    // Real Ping/Pong latency measurement
    if (msg.type === EventTypes.PING) {
      ws.send(serializeMessage({ type: EventTypes.PONG, t: msg.t }));
      return;
    }

    // TV initiated events (e.g. text request, media state)
    if (clientType === 'tv') {
      if (msg.type === EventTypes.TEXT_REQUEST || msg.type === EventTypes.TEXT_DISMISS || msg.type === EventTypes.MEDIA_STATE) {
        broadcastToPhones(msg);
      }
      return;
    }

    // Phone Pairing
    if (msg.type === EventTypes.PAIR) {
      const pin = String(msg.pin || '').trim();
      if (pin === currentPin) {
        const token = crypto.randomBytes(16).toString('hex');
        pairedTokens.add(token);
        clientInfo.paired = true;
        clientInfo.token = token;
        clientInfo.device = msg.device || 'Phone Controller';
        pairedDeviceNames.set(token, clientInfo.device);

        ws.send(serializeMessage({
          type: EventTypes.PAIR_RESULT,
          success: true,
          token,
          tvName: TV_NAME
        }));

        broadcastToTV({
          type: EventTypes.STATUS,
          state: 'CONNECTED',
          device: clientInfo.device
        });
      } else {
        ws.send(serializeMessage({
          type: EventTypes.PAIR_RESULT,
          success: false,
          error: 'Invalid PIN. Check TV screen.'
        }));
      }
      return;
    }

    // Phone Reconnect with Token
    if (msg.type === EventTypes.AUTH) {
      if (msg.token && pairedTokens.has(msg.token)) {
        clientInfo.paired = true;
        clientInfo.token = msg.token;
        clientInfo.device = msg.device || pairedDeviceNames.get(msg.token) || 'Phone Controller';

        ws.send(serializeMessage({
          type: EventTypes.AUTH_RESULT,
          success: true,
          tvName: TV_NAME
        }));

        broadcastToTV({
          type: EventTypes.STATUS,
          state: 'CONNECTED',
          device: clientInfo.device
        });
      } else {
        ws.send(serializeMessage({
          type: EventTypes.AUTH_RESULT,
          success: false,
          error: 'Session expired. Enter PIN.'
        }));
      }
      return;
    }

    // Forward actual input events if phone is paired
    if (clientInfo.paired) {
      broadcastToTV(msg);
    }
  });

  ws.on('close', () => {
    if (clientType === 'tv') {
      tvSockets.delete(ws);
    } else {
      const wasPaired = clientInfo.paired;
      phoneSockets.delete(ws);
      if (wasPaired) {
        const anyRemaining = Array.from(phoneSockets.values()).some(p => p.paired);
        if (!anyRemaining) {
          broadcastToTV({
            type: EventTypes.STATUS,
            state: 'DISCONNECTED'
          });
        }
      }
    }
  });
});

export { server, wss, TV_NAME, currentPin };

export function closeServer() {
  return new Promise((resolve) => {
    wss.close(() => {
      server.close(() => resolve());
    });
  });
}

server.on('clientError', (err, socket) => {
  if (socket && socket.writable) {
    socket.end('HTTP/1.1 400 Bad Request\r\n\r\n');
  }
});

process.on('uncaughtException', (err) => {
  console.error('[AuraCast Server] Uncaught error handled:', err.message);
});

// Start listener
if (process.argv[1] === fileURLToPath(import.meta.url) || !process.env.NO_AUTO_START) {
  server.listen(PORT, HOST, () => {
    console.log(`
==================================================================
  ✦ AURACAST TV & CONTROLLER
==================================================================
  TV NAME     : ${TV_NAME}
  PAIR PIN    : ${currentPin}
  LAN ADDRESS : http://${localIp}:${PORT}

  TV APP      : http://${localIp}:${PORT}/tv
  CONTROLLER  : http://${localIp}:${PORT}/controller
==================================================================
`);
  });
}
