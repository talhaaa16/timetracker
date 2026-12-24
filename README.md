# 🕒 Timetracker

A modern, multi-platform productivity suite for developers. Track your shift, manage breaks, and visualize your work patterns across **Desktop** and **Mobile**.

![Version](https://img.shields.io/badge/version-1.1.0-blue.svg)
![Desktop](https://img.shields.io/badge/platform-desktop%20(electron)-lightgrey.svg)
![Mobile](https://img.shields.io/badge/platform-mobile%20(flutter)-lightgrey.svg)
![API](https://img.shields.io/badge/platform-api%20(node.js)-lightgrey.svg)

---

## 💻 Desktop Application (Electron)

A sleek, professional dark-themed application designed for your primary workstation.

### ✨ Key Features
*   **Smart Timer:** Track work remaining based on configurable shifts (Full-Day/Half-Day).
*   **Precision Break Management:** Dedicated "Add" and "Reduce" controls to manually adjust break time on the fly.
*   **Automatic ETA:** Real-time calculation of exactly when your workday will end, including all break offsets.
*   **Dev Scratchpad:** Built-in notes area for snippets, todos, and daily logs (Auto-saved).
*   **Activity Logging:** Every punch-in, break, and adjustment is logged locally in SQLite. Email accounts also sync to MongoDB; Google sign-ins stay on your computer.
*   **Auto-Updates:** Seamless background updates delivered via GitHub Releases.

---

## 📱 Mobile Application (Flutter · Android)

A full Material You time tracker for your phone. Works on its own (offline) or synced with the desktop app through the backend API.

### ✨ Key Features
*   **Live shift timer:** Punch in (full day, half day, custom length or "I punched in earlier"), progress ring, leave-at ETA, remaining time and overtime counter.
*   **Breaks:** Start/end breaks, ±5m/+15m quick adjustments with undo, break allowance tracking.
*   **Edit on the fly:** Change punch-in time or shift length mid-day; resume after ending the day.
*   **Notifications:** Live ongoing notification with a running chronometer and *Start break / End break / End day* buttons, "shift complete" alert, heads-up before the shift ends, overtime warning, long-break reminder, daily punch-in reminder on chosen weekdays, focus-session alerts. Exact alarms supported.
*   **Focus timer:** Pomodoro sessions (15–60 min) and short breaks; finished sessions are logged as `FOCUS_DONE`.
*   **Tasks & notes:** Daily checklist (swipe to delete, undo, completed tasks logged as `TASK_DONE`) and an auto-saving scratchpad.
*   **History:** Calendar with goal markers, per-day stats and timeline, search across all activity with event-type filters, delete mistaken entries.
*   **Insights:** 7/14/30-day hours chart with goal line, totals, averages, average punch-in time, best day, streaks, focus and task counts, activity mix.
*   **Daily goal & streaks**, **CSV export** via the share sheet.
*   **Sync:** Offline queue that uploads mobile events (with their original time) and pulls desktop/Mewurk history; configurable server address.
*   **Android-native UI:** Material 3 with Material You wallpaper colors (or a chosen accent), light/dark/system theme, predictive back, app shortcuts (long-press the icon: Punch in, Start/End break, Focus), haptics.

---

## 🚀 Getting Started

### 1. Backend API (Node.js)
The mobile app and desktop app sync using this API.
1. **Prerequisites:** Node.js (v18+) and a MongoDB Cluster URL.
2. **Setup:** Create a `.env` file in the root directory with `MONGODB_CLUSTER_URL=your_url`.
3. **Run:**
   ```bash
   cd backend
   npm install
   npm start
   ```

### 2. Desktop App (Electron)
1. **Run:**
   ```bash
   npm install
   npm start
   ```

### 📦 Releasing the Desktop App
The installer must never contain secrets. Releases read the database URL from `app-config.json` (git-ignored), which should use a **restricted** MongoDB user (only `find`/`insert` on `users`, `insert` on `logs`).
1. Copy `app-config.example.json` to `app-config.json` and set `mongodbUrl`.
2. Bump `version` in `package.json` (and the two version labels in `index.html`).
3. Run `npm run publish` — it uses your `gh` login for the GitHub token, verifies no env files are inside the package, then uploads a **draft** release.
4. Publish the draft on GitHub to ship the auto-update.

### 3. Mobile App (Flutter)
1. **Prerequisites:** Flutter SDK
2. **Run:**
   ```bash
   cd timetracker_mobile
   flutter pub get
   flutter run
   ```
3. **Build an APK:** `flutter build apk --release` → `build/app/outputs/flutter-apk/app-release.apk`
4. **Sync:** on the sign-in screen enter the address of your backend (e.g. `192.168.1.20:3000` on the same Wi-Fi, or an `https://` URL), or choose *Use on this phone only*.

---

## 🛠️ Built With
*   **Desktop:** Electron.js, SQLite, Vanilla JS.
*   **Mobile:** Flutter, Dart, Shared Preferences, http.
*   **Backend:** Node.js, Express, MongoDB, Mongoose.