# StudyReels — AGENTS.md

Rules for every coding session in this repository so the project does not drift.

## Stack & Hard Rules
- Use **Expo SDK 54 + React Native 0.81 + React 19 + TypeScript strict mode**.
- **No backend, no login, no auth, no cloud database, no API keys in source.**
- **No paid services or credit-card-required tools.** Everything runs on free tiers.
- **YouTube playback only via the official IFrame embed** (`react-native-youtube-iframe` v2.x, or `react-native-youtube-bridge` v2.x fallback). Never extract direct video stream URLs.
- **Never add a client-side YouTube API key or call YouTube Data API v3** (`search`, `playlistItems`, etc.). Zero-key oEmbed (`https://www.youtube.com/oembed?url=...&format=json`) is allowed only for optional cached metadata enrichment.
- **Every video ID in `src/data/videos.ts` must pass the YouTube oEmbed HTTP 200 check before commit.**
- **Use `@shopify/flash-list` (v2.x) for the vertical feed**; do not switch to `FlatList` for full-screen video paging unless a physical device test proves FlashList v2 paging is unreliable (in which case document the exception and rationale in `README.md`).
- **Only one video plays at a time.** Mount players only within the directional preload window (active + up to 3 ahead + 1 behind, max 5 total).
- **Persist likes, bookmarks, watch history, settings, and oEmbed cache in AsyncStorage only** via `src/storage/local.ts`.
- **Keep dependencies minimal**; do not add a UI kit, bottom-sheet library, state library (Redux/Zustand/MobX), Tailwind/NativeWind, Axios, or `react-native-video` without explicit approval.
- **Any package that fails or warns under React 19 must be reported verbatim, not worked around with `--legacy-peer-deps` or `--force`.**

## Navigation & Config
- Routes live in `src/app/` (Expo Router). Non-route code lives outside `src/app/`.
- Filtered feeds from Subjects and Saved push onto the shared `src/app/feed.tsx` stack route reusing `ReelFeed`. Never duplicate the feed component.
- Always install Expo-compatible packages with `npx expo install <package>`.
- `babel.config.js` uses `babel-preset-expo` only (it manages Reanimated v4 / `react-native-worklets` automatically).
- If `ios/` and `android/` do not exist, they are generated (CNG). Configure native behavior in `app.json`.

## Accessibility & Performance
- Respect `AccessibilityInfo.isReduceMotionEnabled`: disable heart burst animation, 300ms play/pause flash, and haptics when enabled.
- Every interactive control must have `accessibilityRole`, `accessibilityLabel`, and minimum 44x44 touch target.
- Poll YouTube `getCurrentTime()` / `getDuration()` at ~4 Hz while active and playing; stop polling when paused, inactive, or backgrounded.

## Verification
- Run `npx expo-doctor` and `npx tsc --noEmit` before marking work complete.
- Explicitly note which acceptance criteria require physical-device verification in Expo Go; never claim static checks prove runtime behavior.
