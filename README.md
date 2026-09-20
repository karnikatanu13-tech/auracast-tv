# ✦ AuraCast TV & Invisible Phone Controller

A functional, cross-platform web application that turns any smartphone (Android or iPhone) into an **invisible touchscreen trackpad / controller** for a **TV-side streaming stick interface**.

Built strictly around:
**FUNCTION → INPUT LATENCY → NAVIGATION → REAL UI → POLISH**

- Zero cloud dependencies.
- Zero fake animations or decorative placeholders.
- Real local WebSocket communication bound to `0.0.0.0` (LAN).
- Real 2D spatial focus navigation engine.
- Real PIN pairing and session token auto-reconnect.
- Real ping/pong RTT latency measurement.
- Real fullscreen media player and phone-to-TV search input.

---

## 🏗️ Architecture

```text
        PHONE CONTROLLER
   ┌─────────────────────────┐
   │                         │
   │  [ INVISIBLE TRACKPAD ] │
   │                         │
   └────────────┬────────────┘
                │
     WebSocket (Local Wi-Fi LAN)
     {"type":"swipe","direction":"right"}
     {"type":"tap"}
     {"type":"pointer_move","dx":12,"dy":-4}
                │
                ▼
   ┌─────────────────────────┐
   │      TV APPLICATION     │
   │                         │
   │  STATUS & TELEMETRY BAR │
   │  2D SPATIAL FOCUS ENGINE│
   │  CONTENT ROWS & HERO    │
   │  MEDIA PLAYER & SEARCH  │
   └─────────────────────────┘
```

---

## 🚀 Setup & Launch Instructions

### 1. Install & Run
```bash
cd /Users/tanutripathi/auracast-tv

# Install ws (only lightweight dependency)
npm install

# Start server
npm start
```

### 2. Live Addresses
Upon startup, the server logs:
```text
==================================================================
  ✦ AURACAST TV & CONTROLLER
==================================================================
  TV NAME     : LIVING ROOM TV
  PAIR PIN    : 4721
  LAN ADDRESS : http://192.168.1.5:3000

  TV APP      : http://192.168.1.5:3000/tv
  CONTROLLER  : http://192.168.1.5:3000/controller
==================================================================
```

- **TV Screen / Display**: Open `http://localhost:3000/tv` (or `http://<your-lan-ip>:3000/tv`).
- **Phone Controller**: Open `http://<your-lan-ip>:3000/controller` on your smartphone browser.

---

## 📱 Gesture Controls on the Invisible Trackpad

| Gesture | Action on TV |
| :--- | :--- |
| **1-Finger Swipe Right** | Move focus right |
| **1-Finger Swipe Left** | Move focus left |
| **1-Finger Swipe Down** | Move focus down to next row |
| **1-Finger Swipe Up** | Move focus up to row above |
| **1-Finger Tap** | Select / Activate focused item |
| **2-Finger Tap** | Back (`↩`) / Exit media player |
| **3-Finger Tap** | Home (`⌂`) / Jump to top launcher |
| **Left Edge Swipe** | Back (`↩`) |
| **1-Finger Drag** | Raw pointer movement (`pointer_move`) |

---

## 🧪 Verification & Acceptance Tests

Run the full automated test suite:
```bash
npm test
```

### Passing Tests:
1. `test/acceptance.test.js`: **Exact 19-Step Acceptance Test Sequence**:
   - Step 1: Start TV application
   - Step 2: TV displays pairing code (`4721`)
   - Step 3: Open controller on phone
   - Step 4: Phone connects with PIN
   - Step 5: TV changes to `CONNECTED`
   - Step 6: Phone swipe `RIGHT`
   - Step 7: TV focus moves right (`nav-home` → `nav-movies`)
   - Step 8: Phone swipe `DOWN`
   - Step 9: TV focus moves down (`nav-movies` → `card-2`)
   - Step 10: Phone `TAP`
   - Step 11: TV activates selected item (card clicked)
   - Step 12: Phone two-finger `TAP`
   - Step 13: TV goes back
   - Step 14: Phone three-finger `TAP`
   - Step 15: TV returns home
   - Step 16: Disconnect phone
   - Step 17: TV detects disconnection (`DISCONNECTED`)
   - Step 18: Reconnect phone with saved token
   - Step 19: TV resumes control (`CONNECTED`)
2. `test/step1-verify.js`: Core WebSocket protocol, input routing, real ping RTT, disconnect, token reconnect.
3. `test/step2-focus.test.js`: 2D geometric spatial focus engine grid navigation (`A → B → C → G → K → J → F → B → A`), boundaries, and click dispatch.

---

## ⌨️ Desktop Testing Shortcuts
When testing on a computer without a touch device:
- `Arrow Keys`: Move focus (Up / Down / Left / Right)
- `Enter`: Select item
- `Backspace / Escape`: Back
- `H`: Home
- `Space`: Play / Pause media player
- `/`: Open Search
- Mouse Click: Click directly on any card or button

---

## 🖼️ Wallpaper & Media Collection
The repository includes a curated collection of ultra-high-definition wallpapers located in [`downloads/wlpr`](file:///Users/tanutripathi/auracast-tv/downloads/wlpr).
These can be queried via the built-in REST endpoint:
```bash
curl http://localhost:3000/api/wallpapers
```
Or accessed directly via `/downloads/wlpr/<filename>` for background customization and screensavers.
