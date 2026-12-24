# StudyReels

A compact, TikTok/Reels-style vertical feed for students to watch curated short educational YouTube videos. Built with **Expo SDK 54**, **React Native 0.81**, **React 19**, and **TypeScript (strict)**.

- **No backend, no server, no cloud database**
- **No login, no accounts, no authentication**
- **No API keys and no credit card required**
- **Local-only persistence** via AsyncStorage

---

## Prerequisites

- **Node.js** 18+ (tested with Node v24.13.0 / npm 11.6.2)
- **Expo Go** app installed on a physical Android or iOS device
- **Free Expo account** (only needed if you run EAS cloud builds)

---

## Commands

### Install dependencies
```bash
npm install
```

> If adding Expo-compatible packages later, always use `npx expo install <package>` so SDK 54 versions stay aligned.

### Start development server (Expo Go)
```bash
npx expo start
```
Scan the QR code with Expo Go (Android) or the Camera app (iOS). To clear Metro cache after config changes:
```bash
npx expo start -c
```

### Static checks
```bash
npx tsc --noEmit
npx expo-doctor
```

### Android APK build (EAS free tier)
`eas.json` includes `development`, `preview` (Android APK), and `production` profiles.
```bash
npx eas-cli@latest login
npx eas-cli@latest build --platform android --profile preview
```
Download and install the generated APK directly on an Android device (no Play Store account needed).

### iOS notes
- **Development**: Use **Expo Go** on a physical iPhone (no Mac or paid Apple Developer account required).
- **Standalone iOS build**: Use `npx eas-cli@latest build --platform ios --local` on a Mac, or sign locally in Xcode with a free Apple ID.

---

## How to Add a New Reel

1. Open `src/data/videos.ts`.
2. Pick a YouTube video and copy its 11-character video ID from the URL (`https://www.youtube.com/watch?v=<ID>`).
3. Verify every video ID in the catalog allows embedding by running the repo script (which checks uniqueness, 11-character ID format, and YouTube's zero-key oEmbed HTTP 200 response, and exits non-zero if any ID fails):
   ```bash
   node scripts/verify-catalog.mjs
   ```
   Videos returning HTTP 401, 403, or 404 (deleted, private, or embedding disabled) or an invalid JSON payload must not be added.
4. Append an entry to `STUDY_REELS` using `getYouTubeThumbnailUrl('<ID>')` and one of the 8 subjects (`Math`, `Physics`, `Chemistry`, `Biology`, `Coding`, `History`, `English`, `Exam Prep`).
5. Subject counts on the Subjects tab update automatically.

---

## Zero-Key YouTube Strategy

StudyReels never uses YouTube Data API v3 or a client-side API key:
- YouTube Data API v3 `search` has a separate 100-call/day bucket (other endpoints share 10,000 units/day), and any key bundled into a mobile app can be extracted and abused.
- The feed reads from the static local catalog in `src/data/videos.ts` — **zero YouTube API calls are required** to browse or render the feed.
- Video playback uses the official YouTube IFrame Player API via `react-native-youtube-iframe` v2.x inside `react-native-webview` (no direct stream extraction, no native YouTube app dependency).
- Optional metadata enrichment (`src/hooks/use-oembed.ts`) uses the public zero-key oEmbed endpoint (`https://www.youtube.com/oembed?url=...&format=json`) and caches responses in AsyncStorage for 7 days (`studyreels:oembed:v1:{videoId}`). Playback never waits on oEmbed, and failures fall back silently to catalog metadata.
- If a search or related-videos feature is ever added later, isolate it behind a feature flag and route it through a quota-protected proxy rather than embedding an API key in the client.

---

## Architecture Notes

- **Vertical feed paging**: Uses `@shopify/flash-list` v2.0.2 (`pagingEnabled`, `snapToInterval`, `decelerationRate="fast"`, `disableIntervalMomentum`, `drawDistance={viewportHeight * 3}`, `getItemType={() => "video"}`). FlashList v2 removes `estimatedItemSize` and uses synchronous New Architecture layout measurement instead of `overrideItemLayout` for item sizing.
  - **Device check required**: Verify single-swipe snapping on a physical Android device. If FlashList v2 paging overshoots or settles mid-item on hardware, switch `src/components/reel-feed.tsx` to `FlatList` (`pagingEnabled`, `getItemLayout`, `windowSize={3}`, `removeClippedSubviews`) and document the exception here.
- **Preload window & single player**: `src/hooks/use-active-reel.ts` tracks the active index and scroll direction, mounting players only for the active reel + 1 behind + up to 3 ahead (max 5 total), with a 120ms settle debounce so rapid flinging cancels stale preloads.
- **Progress bar**: Polls `getCurrentTime()` and `getDuration()` on the active player at ~4 Hz (250ms) and stops immediately when paused, inactive, or backgrounded.
- **Shared filtered feed**: Subjects and Saved push onto `src/app/feed.tsx`, which wraps the same `ReelFeed` component and preserves the main Feed tab's scroll position.
- **Offline banner**: Implemented using `@react-native-community/netinfo` (`11.4.1` in `package.json`, not `expo-network`) via `src/hooks/use-network-status.ts` (`NetInfo.fetch()` + `addEventListener` checking `isConnected` and `isInternetReachable`).
- **React 19 dependency pinning**: `react-dom` is pinned to `19.1.0` in `package.json` to match `react@19.1.0` so `expo-router@6.0.24`'s optional `@radix-ui/*` web peer does not pull in `react-dom@19.3.1` and trigger an `ERESOLVE` peer conflict (no `--legacy-peer-deps` or `--force` used).
- **More menu**: Uses a plain React Native `Modal` with two actions: `Copy link` (via `expo-clipboard`) and `Report` (opens the native OS share sheet via `Share.share` with a pre-filled template containing the video title, YouTube ID, watch URL, and a `Reason:` line — no placeholder `mailto:` address and no backend). No bottom-sheet library is used.
- **Repository rules**: See [AGENTS.md](./AGENTS.md) for enforced session constraints (no direct YouTube stream extraction, no client-side YouTube API key, every catalog ID must pass oEmbed HTTP 200 before commit, and no `--legacy-peer-deps`/`--force` workarounds).
- **Accessibility**: All controls meet the 44x44 minimum touch target and provide `accessibilityRole`/`accessibilityLabel`. When `AccessibilityInfo.isReduceMotionEnabled` is on, heart burst animation, 300ms play/pause flash, and haptics are disabled.
- **Storage keys** (`src/storage/local.ts`):
  - `studyreels:likes:v1`
  - `studyreels:bookmarks:v1`
  - `studyreels:watchHistory:v1` (capped at 200 entries)
  - `studyreels:settings:v1`
  - `studyreels:oembed:v1:{videoId}` (7-day TTL)

---

## Known Limitations

- No search or recommendation engine (by design — keeps the MVP zero-key and zero-backend).
- No user accounts or cross-device sync (all state is stored locally on the device).
- YouTube embed availability depends on the video owner's settings and WebView Referer/Origin policies; blocked/unavailable videos show a thumbnail fallback with **Tap to retry** and **Open on YouTube**.
- Reporting opens the native share sheet with a pre-filled report template (`Title`, `YouTube ID`, `URL`, `Reason: `) rather than submitting to a backend or hardcoded email inbox.

---

## Verification

### Checks executed during build
- **Catalog oEmbed verification** (`node scripts/verify-catalog.mjs`, exit code `0`):
  `Summary: 28/28 unique video IDs passed oEmbed HTTP 200 (0 failure(s)).`
- **React / React DOM alignment** (`npm ls react react-dom`, exit code `0`):
  All resolved entries are deduped to `react@19.1.0` and `react-dom@19.1.0` with zero invalid peers.
- **TypeScript** (`npx tsc --noEmit`, exit code `0`):
  PASS — 0 errors (no output).
- **Expo diagnostics** (`npx expo-doctor`, exit code `0`):
  `Running 18 checks on your project...` / `18/18 checks passed. No issues detected!`
- **API key check** (case-sensitive scan for `AIza` across `src/` and `package.json`):
  PASS — 0 matches (`NO_MATCHES_FOUND`).

### Manual verification required on a physical device (Expo Go)
Static checks cannot verify runtime behavior. Test these on Android/iOS in Expo Go before shipping:
1. **Single-swipe paging (FlashList v2)**: Swipe up/down across 10 reels; confirm each swipe snaps cleanly to exactly one reel with no overshoot or mid-item settle.
2. **One active player**: Listen while scrolling quickly; confirm the previous video stops immediately and only the final resting reel plays audio.
3. **Gestures & Reduce Motion**: Single-tap toggles play/pause with 300ms flash; double-tap likes with heart burst + haptic. Enable OS Reduce Motion and confirm heart burst, flash, and haptics stop while state still updates.
4. **Progress bar accuracy**: Watch a reel for ~15 seconds and pause; confirm the bottom bar advances smoothly with playback position (~4 Hz) and freezes when paused.
5. **Background / tab-switch pause**: Play a reel, switch to Subjects tab and/or background the app; confirm audio stops immediately and resumes only when returning while that reel is active.
6. **Persistence across restart**: Like and bookmark a reel, change Settings toggles (`Autoplay next reel`, `Muted start`, `Dark mode`), force-close Expo Go, reopen, and verify all state persists.
7. **Subjects & Saved filtered feeds**: Open a subject and a saved reel; confirm `/feed` opens at the right reel, back returns to the tab, and the main Feed tab kept its scroll position.
8. **Offline & error fallbacks**: Enable Airplane Mode and confirm the offline banner appears and failed videos show the thumbnail fallback + **Tap to retry** + **Open on YouTube** (never a blank black screen). Temporarily test an embed-disabled ID (e.g., `kBTd9--9VMI`, which returned oEmbed 403 during build) to confirm the error card appears.
9. **Share & More modal**: Tap **Share** (native share sheet shows YouTube link), tap **More → Copy link** (pastes valid URL), and **More → Report** (opens native share sheet with the pre-filled report template).
