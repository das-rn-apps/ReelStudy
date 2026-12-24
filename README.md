# StudyReels

A compact, TikTok/Reels-style vertical feed for students to watch short educational YouTube videos filtered by class (1–12), entrance exam, subject, and quick topic. Built with **Expo SDK 58**, **React Native 0.88**, **React 19.3**, and **TypeScript (strict, `~6.0.3`)** — version **1.1.0** (`android.versionCode: 2`).

- **No backend, no server, no cloud database**
- **No login, no accounts, no authentication**
- **No credit card or paid services required**
- **YouTube Data API v3 `search.list` only** for feed discovery + **official IFrame embed** for playback
- **Local-only persistence and caching** via AsyncStorage

---

## Prerequisites

- **Node.js** 22.13+ / 24.3+ / 26+ (tested with Node v24.13.0 / npm 11.6.2)
- **Expo Go** or a development/preview build installed on a physical Android or iOS device
- **Google Cloud project** (free tier, no credit card required) with **YouTube Data API v3** enabled and an API key

---

## Commands

### 1. Install dependencies
```bash
npm install
```
> If adding Expo-compatible packages later, always use `npx expo install <package>` so SDK 58 versions stay aligned. Keep `@react-native-async-storage/async-storage` on `2.x` (`2.2.0`).

### 2. Configure the YouTube API key
Copy `.env.example` to `.env` (`.env` is gitignored — never commit it) and set your key:
```bash
cp .env.example .env
# Edit .env:
EXPO_PUBLIC_YOUTUBE_API_KEY=your_restricted_api_key_here
```

If launched without a key and with no cache, the app displays:
> YouTube API key not configured. Add EXPO_PUBLIC_YOUTUBE_API_KEY to .env and restart Expo with: npx expo start -c

### 3. Start development server
```bash
npx expo start -c
```
Use `-c` after editing `.env` so Metro picks up `EXPO_PUBLIC_YOUTUBE_API_KEY`.

- **Device testing note (SDK 58 / Expo Go)**: If store Expo Go does not yet support SDK 58 on your device, use a development build:
  ```bash
  npx eas-cli@latest build --platform android --profile development
  ```
  (Or run `npx expo run:android` / `npx expo run:ios` locally when native toolchains are installed.)

### 4. Static checks
```bash
npx tsc --noEmit
npx expo-doctor@latest
npm ls react react-dom
```

### 5. Android APK build (EAS free tier)
`eas.json` includes `development`, `preview` (Android APK), and `production` profiles.
```bash
npx eas-cli@latest login
npx eas-cli@latest build --platform android --profile preview --non-interactive
```

### 6. iOS notes
- **Development**: Use Expo Go (when SDK 58 is available) or a development build on a physical iPhone.
- **Standalone iOS build**: Use `npx eas-cli@latest build --platform ios --local` on a Mac, or sign locally in Xcode with a free Apple ID.

---

## API Key Restrictions & Security Warning

In **Google Cloud Console → APIs & Services → Credentials → your API key**:
1. **Application restrictions**: Restrict the key to **Android apps** (package name `com.studyreels.app` + your SHA-1 fingerprint) and/or **iOS apps** (bundle ID `com.studyreels.app`).
2. **API restrictions**: Select **Restrict key** and allow **YouTube Data API v3** only.

> **Security warning**: Any `EXPO_PUBLIC_*` variable is embedded in the client app bundle and can still be extracted by a determined user. This is acceptable only for a small MVP/personal build protected by the restrictions above. The upgrade path for production is a free serverless proxy (e.g., Cloudflare Workers / Vercel Edge) that holds the key server-side and enforces rate limits — out of scope for this MVP.

---

## Quota, Caching, Filters & Ranking

- **Single endpoint**: Feed loading calls `GET https://www.googleapis.com/youtube/v3/search` (`part=snippet`, `type=video`, `maxResults=50`, `order=relevance`, `videoEmbeddable=true`, `safeSearch=moderate`, `regionCode=IN`, `videoCategoryId=27` on every filter including `"all"`). `relevanceLanguage` is omitted for `both` (Hindi + English), `hi` for `hindi`, and `en` for `english`. `videoDuration` is omitted so short and medium lectures both appear. No `videos.list`, no `channels.list`, and no infinite scroll / pagination.
- **Daily ceiling & per-PT-day latch**: YouTube's default `search.list` limit is 100 calls/day. StudyReels tracks calls globally under `studyreels:apiCalls:v1:{YYYY-MM-DD}` (incremented **before** issuing `fetch()`) and stops network calls at **90 / day**, showing `Daily quota reached — showing cached reels`. On HTTP `403 quotaExceeded`, `studyreels:apiQuotaLatched:v1:{YYYY-MM-DD}` is set to `true` so it automatically resets on the next Pacific day without overwriting the call counter.
- **Quota day is Pacific Time, matching Google's reset.** (`America/Los_Angeles` via `getPacificDayKey()` in `src/lib/youtube-config.ts`).
- **Cache-first `missing_key` behavior**: Cache is always read before checking `EXPO_PUBLIC_YOUTUBE_API_KEY`. Valid or stale cached reels continue rendering without showing the key error UI; the `YouTube API key not configured` EmptyState appears only when no cache exists and no key is set.
- **Canonical v6 cache key**: Shared `getApiFeedStorageKey(filterId, subjectKey, topicKey, contentLanguage)` in `src/storage/local.ts` (used by both `useApiFeed` and **Subjects → Refresh reels**) builds:
  `studyreels:apifeed:v6:{filterId}:{subjectKey}:{topicKey}:{contentLanguage}`
  (empty subject normalizes to `'all'`, empty topic normalizes to `'none'`).
  - `all` filter TTL: **12 hours**
  - All class / entrance-exam filters TTL: **6 hours**
  - Stale-while-revalidate: cached items render immediately while refreshing silently in the background; if a refresh fails, cached items stay visible.
  - All v1 user keys (`likes`, `bookmarks`, `savedMeta`, `watchHistory`, `historyMeta`, `settings`, `examFilter`) remain unchanged.
- **Force Refresh current filter**: **Subjects → Refresh reels** checks `missing_key`, PT quota counter/latch (`>= 90`), and offline status, prompts `"Refresh uses 1 API call. Today: X / 90 used. Continue?"`, increments via `recordApiCallAttempt()` **before** `fetch()`, bypasses TTL for the selected exam filter (`subject='all'`, `topic='none'`), writes the canonical v6 cache key, and increments `feedRefreshNonce` so the Feed reloads immediately from cache.
- **19 Class / Exam Filters** (`EXAM_FILTERS` in `src/data/filters.ts`): `All`, `Class 1` through `Class 12`, `JEE`, `NEET`, `UPSC`, `CUET`, `Coding`, `English` (all subject-neutral cores with `videoCategoryId: "27"`).
- **17 Subjects** (`SUBJECTS` in `src/types/video.ts`): `Math`, `Physics`, `Chemistry`, `Biology`, `Science`, `EVS`, `English`, `Hindi`, `History`, `Geography`, `Polity`, `Economics`, `Computer`, `Coding`, `GK`, `Reasoning`, `Exam Prep`.
- **8 Quick Topics** (`TOPIC_FILTERS` in `src/data/filters.ts`): `One Shot`, `Revision`, `NCERT`, `PYQ`, `Formula`, `Doubt Solving`, `MCQ`, `Numericals`. Topic filters are query-only (no strict client-side topic rejection). When a topic query returns zero results, the EmptyState shows **Try without topic**.
- **Strict Class/Subject matching & script filtering** (`src/lib/content-filter.ts`):
  - `CLASS_PATTERNS` covers `class1`–`class12` (English/Roman/Devanagari) with `(?!\d)` (and `(?!\d|[\u0966-\u096F])` for Devanagari digits) so `Class 1` never matches `Class 10/11/12`.
  - `EXAM_PATTERNS` includes `jee`, `neet`, `upsc`, `cuet`, `coding`, `english`.
  - `SUBJECT_PATTERNS` covers all 17 subjects including `EVS`, `Science`, `Hindi`, `Geography`, `Polity`, `Economics`, `Computer`, `GK`, `Reasoning`, and expanded NCERT/CBSE Math/Physics/Chemistry/Biology chapters.
  - `isLanguageAllowed()` blocks disallowed regional/foreign scripts while allowing Latin (English/Hinglish) and Devanagari (Hindi) according to `Settings → Content Language` (`both` | `hindi` | `english`).
  - `isStudyContent()` keeps the narrowed v4 non-study/lifestyle/motivation blacklist (never excluding `notes`, `tips`, `tricks`, `hacks`, `shortcuts`, `shorts`, `#study`).
  - `snippet.description` is used only for matching/ranking and stripped before returning/caching.
- **Local ranking heuristic** (`rankReels()` in `src/lib/content-filter.ts`, re-exported from `src/lib/youtube-api.ts`):
  - `+3` if title matches target class pattern (class filters) or exam pattern (`jee`/`neet`/`upsc`/`cuet`)
  - `+2` if subject provided and matches `title`/`description`/`author`
  - `+2` if title contains `lecture`, `explained`, `tutorial`, `chapter`, `lesson`, `one shot`, or `full chapter`
  - `+1` if channel title contains `academy`, `classes`, `school`, `education`, `learn`, `coaching`, or `study`
  - `-2` soft penalty if title contains `#shorts` or `shorts`
  - Sorted descending, preserving YouTube search order on ties. Never drops reels due to score.
- **Local blocked list (`studyreels:blockedVideos:v1`)**: Stores `{ reason: 'not_interested' | 'embed_error', at }`. Excluded during fetch and filtered live from displayed API feeds (zero API cost). **Saved** and **History** feeds are intentionally **not** filtered by blocked list, language, class, subject, or topic.
- **HTTP error handling** (`src/lib/youtube-api.ts`):
  - `429` (rate limit): transient; does **not** latch `quotaReached`; Retry allowed.
  - `403` with reason `quotaExceeded` / `dailyLimitExceeded`: latches `quotaReached` for the current PT day key.
  - `400/403` with reason `keyInvalid` or `403` with `accessNotConfigured`: shows API key setup/invalid empty state; does **not** latch.
  - Generic `403`: shows HTTP 403 error state; does **not** latch.
- **Deterministic thumbnails**: Always uses `https://img.youtube.com/vi/{videoId}/hqdefault.jpg` (zero extra API calls).

### How to Change Filters or Region
- Edit `EXAM_FILTERS` or `TOPIC_FILTERS` in [`src/data/filters.ts`](./src/data/filters.ts).
- Edit `YOUTUBE_SEARCH_REGION_CODE` (`'IN'`) in [`src/lib/youtube-config.ts`](./src/lib/youtube-config.ts).

---

## Architecture Notes

- **Safe areas & status bar**: All screens use `react-native-safe-area-context` (`SafeAreaProvider`, `SafeAreaView`, `useSafeAreaInsets`), never `SafeAreaView` from `react-native`.
  - Feed tab (`src/app/(tabs)/index.tsx`) wraps `ReelFeed` in `<SafeAreaView edges={['top']}>` and measures exact container height via `onLayout` for FlashList `snapToInterval` / paging. Because `<Tabs>` uses a docked (non-absolute) tab bar below the screen container, `tabBarHeight` (`useBottomTabBarHeight()` from `expo-router/js-tabs`) is already excluded from `ReelFeed`'s measured height; `overlayBottomInset` adds `insets.bottom` without double-padding.
  - Secondary `/feed` (`src/app/feed.tsx`) wraps `ReelFeed` in `<SafeAreaView edges={['top', 'bottom']}>`, places the back button cleanly below the status bar (`spacing.sm` inside safe area, `left: insets.left + 12`), and gives bottom overlays `>= insets.bottom + 16` clearance.
  - **Subjects**, **Saved**, and **Settings** wrap in `<SafeAreaView edges={['top', 'left', 'right']}>` and apply `insets.bottom + 24` scroll bottom padding.
  - `expo-status-bar@58.0.6` enforces Android edge-to-edge automatically (removed `translucent` and `backgroundColor` props).
- **Onboarding**: Dismissible welcome card shown once on the Feed tab and persisted under `studyreels:onboardingSeen:v1`.
- **Vertical feed paging**: Uses `@shopify/flash-list` `2.3.3` (`pagingEnabled`, `snapToInterval={viewport.height}`, `decelerationRate="fast"`, `disableIntervalMomentum`, `drawDistance={viewport.height * 3}`, `getItemType={() => "video"}`). Waits for `onLayout` measurement before mounting `FlashList` so `snapToInterval` matches the safe-area viewport 1:1.
- **Instant play & smooth transitions**: `useActiveReel` uses `preloadDebounceMs = 0` (immediate preload mount), `VIEWABILITY_CONFIG.itemVisiblePercentThreshold = 50`, `LoadingSkeleton` fades out over `180ms` (instant when Reduce Motion is enabled), `ReelPlayerSurface` triggers `play()` on `ready` and `CUED`, handles `autoplayBlocked` immediately, and uses a `250ms` muted-autoplay fallback.
- **Focus, pause, and reset rules**: `ReelFeed` uses `useIsFocused()` from `expo-router` + `AppState` (`'active'`) so players pause immediately on tab switch, push to `/feed`, or app backgrounding. Changing `selectedExamFilter`, `selectedContentLanguage`, `subject`, `topic`, or `feedRefreshNonce` changes `feedKey`, resets scroll to `0`, pauses/unmounts the outgoing player, and loads the new v6 cache/fetch.
- **Skip & Not interested**: The **More** modal (plain RN `Modal`) contains **`Copy link`** and **`Not interested`** (blocks locally and advances; empty blocked list shows `"No more reels"`). Error cards contain **`Tap to retry`**, **`Open on YouTube`**, and **`Skip`** (advances without blocking).
- **YouTube player (`react-native-youtube-bridge` v2.2.5)**: Inline HTML (`useInlineHtml`) with default `https://localhost/` origin, full-screen `width`/`height`, native `autoplay`/`playsinline`/`controls`/`rel`/`muted`, direct `player.*` controls, and error cards only on real player/embed/HTTP/network errors (no fixed idle timeout).
- **Saved reels & Watch History**: `studyreels:bookmarks:v1` + `studyreels:savedMeta:v1` (orphans remain visible with raw ID + **Remove** + oEmbed **Refresh info**). `studyreels:watchHistory:v1` (cap 200) + `studyreels:historyMeta:v1`. **Saved** tab offers a **`Saved` | `History`** segmented control with counts and `"Browse reels"` empty-state CTA.
- **Settings**: Grouped into **Playback**, **Appearance**, **Content Language**, **Data & Quota** (`API calls today`, **Clear API cache**, `Blocked videos: N`, **Clear blocked videos**, **Clear watch history**, **Clear all saved data**), and **About**.
- **AsyncStorage**: Pinned at `2.2.0` (`2.x` safe default on SDK 58; do not bump to `3.x`).
- **Offline banner**: Uses `@react-native-community/netinfo` (`12.0.1`).
- **Repository rules**: See [AGENTS.md](./AGENTS.md) for all enforced session constraints.

---

## Known Limitations

- One page per filter (`maxResults=50`); no infinite scroll or "load more" (protects the 100/day `search.list` bucket).
- `search.list` (`part=snippet`) does not return exact video duration labels; `durationLabel` is omitted on API-fetched reels.
- No user accounts or cross-device sync (all state stays on device).
- Client-side API key is extractable from the app bundle (mitigate with Google Cloud restrictions).
- `videoEmbeddable=true` reduces embed failures but does not guarantee every returned video plays in WebView; blocked/unavailable videos show thumbnail + **Tap to retry** + **Open on YouTube** + **Skip**.
- Android WebView may block *unmuted* autoplay without a prior user gesture; the `250ms` muted-autoplay fallback mutes + plays and displays **Tap to unmute**. Turn on **Settings → Muted start** for guaranteed unblocked autoplay from frame 0.
- A system-level floating button from Android Accessibility settings can overlap the top-right UI; this is outside the app's control.

---

## Verification

### Checks executed statically
- See the latest verification output from `npx tsc --noEmit`, `npx expo-doctor@latest`, `npm ls react react-dom`, and `AIza` scan in the session build report.

### Manual verification required on a physical device with a real API key
- Status bar overlap on Feed, `/feed`, Subjects, Saved, and Settings (no header/button/video under status bar).
- FlashList v2.3.3 single-swipe paging after `SafeAreaView` container height measurement.
- `Class 1 + Math`, `Class 5 + EVS`, `Class 10 + Math`, `CUET + Economics` accuracy (and `Class 1` rejecting `Class 10`).
- Changing Content Language in Settings or Class in Subjects resets Feed to index `0` and pauses old player.
- Quick Topics open `/feed?topic=<id>` with uppercase context chip; **Try without topic** CTA works on zero results; **Shuffle Reels** uses zero API calls.
- **Subjects → Refresh reels** shows quota confirm, uses 1 call, updates Feed cache, and respects 90/day + PT latch.
- Error card **Skip** advances next; **More → Not interested** blocks and advances; Settings blocked count + **Clear blocked videos** works; Saved/History keep previously saved reels even if blocked.
- Hindi/English script filtering, Watch History, onboarding dismiss persistence, fullscreen bridge playback, autoplay/muted pill, `250ms` fallback sensitivity on slow networks, and tab-switch/background pause.
