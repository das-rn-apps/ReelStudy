# StudyReels

A compact, TikTok/Reels-style vertical feed for students to watch short educational YouTube videos filtered by class or entrance exam. Built with **Expo SDK 58**, **React Native 0.88**, **React 19.3**, and **TypeScript (strict, `~6.0.3`)**.

- **No backend, no server, no cloud database**
- **No login, no accounts, no authentication**
- **No credit card or paid services required**
- **YouTube Data API v3 `search.list` only** for feed discovery + **official IFrame embed** for playback
- **Local-only persistence and caching** via AsyncStorage

---

## Prerequisites

- **Node.js** 18+ (tested with Node v24.13.0 / npm 11.6.2)
- **Expo Go** app installed on a physical Android or iOS device
- **Google Cloud project** (free tier, no credit card required) with **YouTube Data API v3** enabled and an API key

---

## Commands

### 1. Install dependencies
```bash
npm install
```
> If adding Expo-compatible packages later, always use `npx expo install <package>` so SDK 58 versions stay aligned. Keep `@react-native-async-storage/async-storage` on `2.x`.

### 2. Configure the YouTube API key
Copy `.env.example` to `.env` (`.env` is gitignored — never commit it) and set your key:
```bash
cp .env.example .env
# Edit .env:
EXPO_PUBLIC_YOUTUBE_API_KEY=your_restricted_api_key_here
```

If launched without a key and with no cache, the app displays:
> YouTube API key not configured. Add EXPO_PUBLIC_YOUTUBE_API_KEY to .env and restart Expo with: npx expo start -c

### 3. Start development server (Development build / Expo Go)
```bash
npx expo start -c
```
Use `-c` after editing `.env` so Metro picks up `EXPO_PUBLIC_YOUTUBE_API_KEY`.

- **Device testing note (SDK 58 / Expo Go)**: Store Expo Go may not yet support SDK 58 on your device. Use a development build until SDK 58 Expo Go ships:
  ```bash
  npx eas-cli@latest build --platform android --profile development
  ```
  (Or run `npx expo run:android` / `npx expo run:ios` locally when native toolchains are installed.) Once SDK 58 Expo Go is available in the store, scan the QR code directly.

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
npx eas-cli@latest build --platform android --profile preview
```

### 6. iOS notes
- **Development**: Use **Expo Go** on a physical iPhone (no Mac or paid Apple Developer account required).
- **Standalone iOS build**: Use `npx eas-cli@latest build --platform ios --local` on a Mac, or sign locally in Xcode with a free Apple ID.

---

## API Key Restrictions & Security Warning

In **Google Cloud Console → APIs & Services → Credentials → your API key**:
1. **Application restrictions**: Restrict the key to **Android apps** (package name `com.studyreels.app` + your SHA-1 fingerprint) and/or **iOS apps** (bundle ID `com.studyreels.app`).
2. **API restrictions**: Select **Restrict key** and allow **YouTube Data API v3** only.

> **Security warning**: Any `EXPO_PUBLIC_*` variable is embedded in the client app bundle and can still be extracted by a determined user. This is acceptable only for a small MVP/personal build protected by the restrictions above. The upgrade path for production is a free serverless proxy (e.g., Cloudflare Workers / Vercel Edge) that holds the key server-side and enforces rate limits — out of scope for this MVP.

---

## Quota, Caching & Filters

- **Single endpoint**: Feed loading calls `GET https://www.googleapis.com/youtube/v3/search` (`part=snippet`, `type=video`, `maxResults=50`, `order=relevance`, `videoEmbeddable=true`, `safeSearch=moderate`, `regionCode=IN`, `videoCategoryId=27` on every filter including `"all"`). `relevanceLanguage` is omitted for `both` (Hindi + English), `hi` for `hindi`, and `en` for `english`. `videoDuration` is omitted so short and medium (4–20 min) lectures both appear. No `videos.list`, no `channels.list`, and no infinite scroll / pagination.
- **Daily ceiling & per-PT-day latch**: YouTube's default `search.list` limit is 100 calls/day. StudyReels tracks calls globally under `studyreels:apiCalls:v1:{YYYY-MM-DD}` (incremented **before** issuing `fetch()`) and stops network calls at **90 / day**, showing `Daily quota reached — showing cached reels`. On HTTP `403 quotaExceeded`, a separate per-PT-day latch `studyreels:apiQuotaLatched:v1:{YYYY-MM-DD}` is set to `true` so it automatically resets on the next Pacific day without overwriting the call counter.
- **Quota day is Pacific Time, matching Google's reset.** (`America/Los_Angeles` via `getPacificDayKey()` in `src/lib/youtube-config.ts`).
- **Cache-first `missing_key` behavior**: Cache is always read before checking `EXPO_PUBLIC_YOUTUBE_API_KEY`. Valid or stale cached reels continue rendering without showing the key error UI; the `YouTube API key not configured` EmptyState appears only when no cache exists and no key is set.
- **Zero-results state**: A fresh successful `search.list` response returning `0` items (`loading === false`, `error === null`, `fromCache === false`) shows `"No reels found for this filter"` / `"Try another Class/Exam or subject."` with a reset/back action. Offline cache misses keep `"Connect to internet to load reels"` + Retry.
- **Per-filter cache TTL** (`studyreels:apifeed:v5:{filterKey}:{subjectKey}:{contentLanguage}`):
  - `all` filter: **12 hours**
  - All class / entrance-exam filters: **6 hours**
  - Stale-while-revalidate: cached items render immediately while refreshing silently in the background; if a refresh fails, cached items stay visible.
  - Bumped to `v5` (including `contentLanguage` in the key) so Hindi+English, strict class/subject, and language-scoped feeds cache independently; `bookmarks`, `likes`, `savedMeta`, `watchHistory`, `historyMeta`, and `examFilter` keys remain unchanged.
- **Hindi + English script filtering & `contentLanguage` setting**:
  - `Settings → Content Language` (`Hindi + English` | `Hindi` | `English`, default `'both'`, stored in `studyreels:settings:v1`).
  - `isLanguageAllowed()` in `src/lib/content-filter.ts` blocks non-Latin/non-Devanagari scripts (Tamil, Telugu, Kannada, Malayalam, Gujarati, Gurmukhi, Odia, Bengali, Arabic/Urdu, Thai, CJK, Hiragana/Katakana, Hangul). `hindi` requires Devanagari; `english` requires Latin and rejects Devanagari in titles (Hinglish Latin allowed); `both` accepts Latin and/or Devanagari.
- **Subject-neutral queries & strict Class/Subject matching**:
  - All class entries in `src/data/filters.ts` are subject-neutral cores (`class 9`, `class 10`, `class 11`, `class 12`, `""` for `all`) with `videoCategoryId: "27"` on all filters.
  - `buildSearchQuery()` appends `SUBJECT_QUERY_TERMS`, deduplicates overlapping tokens, adds the exam/class generic academic tail, and appends trimmed `NEGATIVE_QUERY_TERMS` (`<= 200` chars).
  - `isReelAllowed()` in `src/lib/content-filter.ts` enforces non-empty title/author, narrowed `isStudyContent()` blacklist (never excluding `notes`, `tips`, `tricks`, `hacks`, `shortcuts`, `shorts`, `#study`), `isLanguageAllowed()`, `matchesExamFilter()` (regex patterns for Classes 9–12 in English/Roman/Devanagari plus JEE/NEET/UPSC/Coding/English), and `matchesSubject()` using `title`, `author`, and `snippet.description` (description is used for matching only and never stored or rendered).
- **HTTP error handling** (`src/lib/youtube-api.ts`):
  - `429` (rate limit): transient; does **not** latch `quotaReached`; Retry allowed.
  - `403` with reason `quotaExceeded` / `dailyLimitExceeded`: latches `quotaReached` for the current PT day key.
  - `400/403` with reason `keyInvalid` or `403` with `accessNotConfigured`: shows API key setup/invalid empty state; does **not** latch.
  - Generic `403` (e.g., IP/OEM/referrer block): shows HTTP 403 error state; does **not** latch.
- **Deterministic thumbnails**: Always uses `https://img.youtube.com/vi/{videoId}/hqdefault.jpg` (zero extra API calls).
- **Debug row & cache control**: Settings shows `API calls today: X / 90 (resets midnight PT)` and a **Clear API cache** button (clears `studyreels:apifeed:v5:*`, `studyreels:apiCalls:v1:*`, and `studyreels:apiQuotaLatched:v1:*` locally; does **not** reset Google's server-side quota).

### How to Change Filters or Region
- Edit `EXAM_FILTERS` in [`src/data/filters.ts`](./src/data/filters.ts) to add, rename, or adjust queries and `videoCategoryId`. If `videoCategoryId: "27"` filters out too many results for a specific exam during real-device testing, remove it for that filter entry and note why here.
- Edit `YOUTUBE_SEARCH_REGION_CODE` (`'IN'`) and `YOUTUBE_SEARCH_LANGUAGE` (`'en'`) in [`src/lib/youtube-config.ts`](./src/lib/youtube-config.ts) to change region or language in one place.

---

## Architecture Notes

- **Vertical feed paging**: Uses `@shopify/flash-list` `2.3.3` (`pagingEnabled`, `snapToInterval`, `decelerationRate="fast"`, `disableIntervalMomentum`, `drawDistance={viewportHeight * 3}`, `getItemType={() => "video"}`). FlashList v2 removes `estimatedItemSize` and uses synchronous New Architecture layout measurement instead of `overrideItemLayout` for item sizing.
  - **Device check required**: Verify single-swipe snapping on a physical Android device after the SDK 58 bump. If FlashList v2 paging overshoots or settles mid-item on hardware, switch `src/components/reel-feed.tsx` to `FlatList` (`pagingEnabled`, `getItemLayout`, `windowSize={3}`, `removeClippedSubviews`) and document the exception here.
- **YouTube player (`react-native-youtube-bridge` v2.2.5)**: Replaced `react-native-youtube-iframe@2.4.1` because its remote `iframe_v2.html` locked the player to a 16:9 `padding-bottom: 56.25%` box and expected raw string `postMessage` commands instead of JSON. Uses inline HTML (`useInlineHtml`) with the library's documented default `baseUrl`/`origin` (`https://localhost/` / `https://localhost`, no custom fake domain), `#player { width: 100%; height: 100vh }`, native `autoplay`/`playsinline`/`controls`/`rel`/`muted` params, direct `player.*` controller calls, and `autoplayBlocked` event handling. Error cards render only on real player/embed/HTTP/network errors (no fixed idle→error timeout). If inline HTML hits Error 153 on a specific Android WebView, switching to `useInlineHtml={false}` is the documented fallback. Must be verified on a physical device.
- **AsyncStorage**: Pinned at `2.2.0` (`2.x` safe default on SDK 58; do not bump to `3.x`).
- **Expo Router 58**: Root layout (`src/app/_layout.tsx`) exports `unstable_settings = { anchor: '(tabs)' }` so deep links into `/feed` keep `(tabs)` as the anchor back destination.
- **Clean Feed & two-step Subjects tab**: Feed (`src/app/(tabs)/index.tsx`) displays pure full-screen vertical reels with no top filter bar and no top `"Cached"` badge; the bottom-left chip shows real context (`Class 10 • Math`, `Class 10`, or fallback `reel.subject` / `GENERAL` on saved/history). The secondary `/feed` route shows only a clean top-left back button. In `src/app/(tabs)/subjects.tsx`, Step 1 (**Choose Class / Exam**) updates `selectedExamFilter` without auto-navigating and displays the active summary pill; Step 2 (**Choose Subject**) offers **All Subjects**, the 8 subject cards, and **Shuffle Reels**. Saved/History modes are never filtered by language/class/subject at render time.
- **Per-filter status (not global)**: `fromCache`, `cacheAgeMs`, and `quotaReached` are returned per call by `src/hooks/use-api-feed.ts` rather than stored as single global values in context.
- **Saved reels & Watch History durability**: `studyreels:bookmarks:v1` stays a `string[]` of video IDs with snapshots in `studyreels:savedMeta:v1` (orphans stay visible with raw ID + **Remove** + zero-quota oEmbed **Refresh info**). Watch history records once a reel reaches `PLAYING`, storing IDs/timestamps in `studyreels:watchHistory:v1` (capped at 200, deduped, newest first) and snapshots in `studyreels:historyMeta:v1`. The **Saved** tab provides a **`Saved` | `History`** segmented control with relative timestamps, per-item remove, and **Clear history** (also cleared from **Settings**).
- **Shuffle (zero API cost)**: The **Subjects** tab includes a **Shuffle Reels** button that pushes `/feed?shuffle=1` using the current `selectedExamFilter` cache (or fetches normally if empty) and shuffles locally with a per-mount stable seed starting at index `0`.
- **Offline banner**: Implemented using `@react-native-community/netinfo` (`12.0.1` in `package.json`, not `expo-network`) via `src/hooks/use-network-status.ts`.
- **Preload window & progress bar**: Mounts players only for active + 1 behind + up to 3 ahead (max 5 total, 120ms debounce on rapid scroll). Polls `getCurrentTime()`/`getDuration()` at ~4 Hz (250ms) only while active, playing, ready, and foregrounded.
- **More menu**: Plain React Native `Modal` with a single action: **`Copy link`** (via `expo-clipboard`). No Report action and no bottom-sheet library.
- **React 19.3 dependency alignment**: `react` and `react-dom` are aligned at `19.3.0` (`@types/react` `~19.3.0`) to match Expo SDK 58 / React Native `0.88.2`.
- **Repository rules**: See [AGENTS.md](./AGENTS.md) for all enforced session constraints.

---

## Known Limitations

- One page per filter (`maxResults=50`); no infinite scroll or "load more" (protects the 100/day `search.list` bucket).
- `search.list` (`part=snippet`) does not return exact video duration labels; `durationLabel` is omitted on API-fetched reels.
- No user accounts or cross-device sync (all state stays on device).
- Client-side API key is extractable from the app bundle (mitigate with Google Cloud restrictions; serverless proxy is the future upgrade path).
- `videoEmbeddable=true` reduces embed failures but does not guarantee every returned video plays in WebView; blocked/unavailable videos show thumbnail + **Tap to retry** + **Open on YouTube**. Slow-loading embeds stay on the thumbnail/skeleton instead of timing out prematurely.
- `STUDY_CONTENT_BLACKLIST` uses substring matching targeting unambiguous non-study/vlog/motivation fluff; tune the single array in `src/lib/content-filter.ts` if needed.
- The **More** menu provides `Copy link` only (no Report action and no backend).
- A system-level floating button from Android Accessibility settings can overlap the filter bar; this is outside the app's control.

---

## Verification

### Checks executed statically (no API key or physical device in this environment)
- `npx tsc --noEmit` — PASS (exit code `0`, 0 errors on TypeScript `~6.0.3` / RN `0.88.2`)
- `npx expo-doctor@latest` — PASS (`20/20 checks passed. No issues detected!`, exit code `0`, after removing `newArchEnabled`/`edgeToEdgeEnabled` and migrating `splash` to the `expo-splash-screen` plugin)
- `npm ls react react-dom` — PASS (all entries aligned to `react@19.3.0` and `react-dom@19.3.0`)
- `npm ls expo react-native @shopify/flash-list expo-router` — PASS (`expo@58.1.5`, `react-native@0.88.2`, `@shopify/flash-list@2.3.3`, `expo-router@58.1.2`)
- `AIza` scan (`src/`, `package.json`, `.env.example`) — PASS (`NO_MATCHES_FOUND`)
- `absoluteFillObject` scan (`src/`) — PASS (`NO_MATCHES_FOUND`)
- `unstable-native-tabs` scan (`src/`) — PASS (`NO_MATCHES_FOUND`)

### Manual verification required on a physical device with a real API key
1. **SDK 58 dev runtime path**: Run via development build (`eas build --profile development` or local `npx expo run:android`) if store Expo Go does not yet support SDK 58.
2. **`react-native-youtube-bridge@2.2.5` on RN 0.88**: Confirm inline HTML default origin (`https://localhost/`) plays, pauses, mutes, autoplays, and reports `getCurrentTime()`/`getDuration()` on hardware (and no Error 153); if inline HTML hits Error 153, test `useInlineHtml={false}`.
3. **High-recall v5 results & language filtering**: Confirm `maxResults=50` without `videoDuration` returns accurate Class/Subject matches (e.g., Class 10 + Math returns Math only, Class 9 does not leak Class 10), and `Hindi + English` / `Hindi` / `English` in Settings filter scripts accurately.
4. **Two-step Subjects tab**: Confirm tapping a Class/Exam chip stays on the tab and updates the summary pill & subtitles without auto-navigating; **All Subjects**, individual subjects, and **Shuffle Reels** launch `/feed` with the right context chip.
4. **Watch History & Shuffle**: Confirm reels record to History only once playback reaches `PLAYING`, appear under **Saved → History** with relative time and survive **Clear API cache**, **Clear history** clears both `watchHistory` and `historyMeta`, and **Shuffle Reels** reorders locally with zero extra API calls.
3. **FlashList v2.3.3 single-swipe paging**: Swipe across 10+ reels on physical Android and confirm each swipe snaps cleanly to exactly one item (fall back to `FlatList` only if unreliable).
4. **RNGH 3.3.0 gestures**: Confirm single-tap play/pause (300ms flash), double-tap like (heart burst + haptic), and Reduce Motion suppression work cleanly alongside vertical FlashList scrolling.
5. **Fix 1 — Zero-results empty state**: Trigger a fresh `search.list` response returning `0` items and confirm `"No reels found for this filter"` / `"Try another Class/Exam or subject."` appears (distinct from offline `"Connect to internet to load reels"`).
6. **Fix 2 — `missing_key` with cache present**: Populate cache for `"all"`, remove `EXPO_PUBLIC_YOUTUBE_API_KEY` from `.env`, restart `npx expo start -c`, and confirm cached reels still render with no key error UI; clear API cache and confirm the `YouTube API key not configured` EmptyState appears.
7. **Fix 3 — Per-PT-day quota latch**: Trigger HTTP `403 quotaExceeded` and confirm `studyreels:apiQuotaLatched:v1:{PT-day}` latches `QuotaBanner` without overwriting `studyreels:apiCalls:v1:{PT-day}`, and clears automatically when the PT day rolls over.
8. **Fix 4 — Counter increment before fetch**: Confirm `studyreels:apiCalls:v1:{PT-day}` increments before network requests complete and stays incremented on failures/timeouts, blocking at `90 / day`.
9. **Fix 5 — More menu**: Open **More** on any reel and confirm only **Copy link** appears (no Report row) and copies a valid YouTube watch URL.
10. **Other core flows**: Live `search.list` (`>= 10` decoded reels for `"All"`), exam filter persistence, 6h/12h cache reuse, `429` transient message without latching, invalid-key state, Airplane Mode (cached vs uncached), Subjects + exam filter combo, Saved durability + orphan oEmbed **Refresh info**, ~4 Hz progress bar, background/tab-switch pause, and Share sheet.
