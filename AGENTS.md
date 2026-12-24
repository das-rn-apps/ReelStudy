# StudyReels — AGENTS.md

Rules for every coding session in this repository so the project does not drift.

## Stack & Hard Rules
- Use **Expo SDK 58 + React Native 0.88 + React 19.3 + TypeScript strict mode (`~6.0.3`)**.
- **No backend, no login, no auth, no cloud database.**
- **No paid services or credit-card-required tools.** Everything runs on free tiers.
- **YouTube playback only via the official IFrame embed** (`react-native-youtube-bridge` v2.x). Never extract direct video stream URLs.
- **Feed metadata uses YouTube Data API v3 `search.list` ONLY** — do **not** call `videos.list`, `channels.list`, or any other YouTube Data API v3 endpoint, and do **not** implement infinite scroll / pagination (`maxResults=50`, one page per filter; omit `videoDuration` so short and medium lectures both appear).
- **Strict study queries only**: all `EXAM_FILTERS` queries in `src/data/filters.ts` (19 entries: `All`, `Class 1`–`Class 12`, `JEE`, `NEET`, `UPSC`, `CUET`, `Coding`, `English`) must be **subject-neutral** (never list multiple subjects in class filters) and set `videoCategoryId: "27"` on every filter including `"all"`. Subject terms (`SUBJECT_QUERY_TERMS`, 17 subjects incl. EVS), Quick Topic terms (`TOPIC_FILTERS`, 8 topics), and generic academic tails are composed in `src/lib/youtube-query.ts`.
- **Negative keyword suffix, language script filter, client-side matching, and local ranking are mandatory**: keep `NEGATIVE_QUERY_TERMS` in `src/lib/youtube-query.ts` and `isReelAllowed()` / `isLanguageAllowed()` / `matchesExamFilter()` / `matchesSubject()` / `isStudyContent()` / `rankReels()` in `src/lib/content-filter.ts` (re-exported from `src/lib/youtube-api.ts`) applied before caching. `rankReels()` sorts locally without dropping reels.
- **Never hardcode a YouTube API key in any `.ts`, `.tsx`, or `.json` file.** Read it strictly from `process.env.EXPO_PUBLIC_YOUTUBE_API_KEY` (keep `.env` gitignored; commit `.env.example` only).
- **Use deterministic thumbnails** (`https://img.youtube.com/vi/{videoId}/hqdefault.jpg`) so no extra API calls are needed.
- Zero-key oEmbed (`https://www.youtube.com/oembed?url=...&format=json`) is allowed only for optional cached metadata enrichment and refreshing orphaned saved-bookmark metadata.
- **Use `@shopify/flash-list` (v2.x) for the vertical feed**; do not switch to `FlatList` for full-screen video paging unless a physical device test proves FlashList v2 paging is unreliable (in which case document the exception and rationale in `README.md`).
- **Only one video plays at a time.** Mount players only within the directional preload window (active + up to 3 ahead + 1 behind, max 5 total). Pause immediately on blur (`useIsFocused()`), app background (`AppState`), skip, or block. Reset scroll to `0` and pause/unmount when `selectedExamFilter`, `subject`, `topic`, `selectedContentLanguage`, or `feedRefreshNonce` changes (even when changed from another tab).
- **Persist all local data in AsyncStorage only** via `src/storage/local.ts`: likes, bookmarks, saved metadata snapshots, watch history + history metadata snapshots, blocked videos (`studyreels:blockedVideos:v1`), onboarding flag (`studyreels:onboardingSeen:v1`), settings, selected exam filter, API cache, call counters, quota latches, and oEmbed cache.
- **Keep dependencies minimal**; do not add a UI kit, bottom-sheet library, state library (Redux/Zustand/MobX), Tailwind/NativeWind, Axios, or `react-native-video` without explicit approval.
- **Keep `@react-native-async-storage/async-storage` on `2.x` (`2.2.0`).** Do not bump to `3.x` without explicit approval.
- **Latch daily quota exhaustion per Pacific Time day** under `studyreels:apiQuotaLatched:v1:{YYYY-MM-DD}` (`true` on HTTP `403 quotaExceeded`); never use a single global boolean latch.
- **Increment `studyreels:apiCalls:v1:{YYYY-MM-DD}` BEFORE issuing `fetch()`** (skip network if `>= 90` or today's latch is `true`). Keep it incremented on failure. This applies to both `useApiFeed` and the Subjects **Refresh reels** button.
- **Check cache before `missing_key`.** Only show the `API key not configured` EmptyState when no valid or stale cache exists and no key is configured.
- **Use `StyleSheet.absoluteFill`**, never `StyleSheet.absoluteFillObject` (removed in React Native 0.88).
- **Use `react-native-safe-area-context` only** (`SafeAreaProvider`, `SafeAreaView`, `useSafeAreaInsets`), never `SafeAreaView` from `react-native`. Measure `ReelFeed` height via `onLayout` (never `useWindowDimensions` height) so FlashList paging matches the safe-area container.
- **Root/stack layouts use `unstable_settings = { anchor: '<route>' }`** in Expo Router 58 (no `initialRouteName`).
- **Any package that fails or warns under React 19 must be reported verbatim, not worked around with `--legacy-peer-deps` or `--force`.**

## Quota & Caching Rules
- Default `search.list` quota is **100 calls/day** (each call costs 1 from that bucket). Treat 100 as the absolute ceiling.
- Track global daily call count in `studyreels:apiCalls:v1:{YYYY-MM-DD}` using **Pacific Time (`America/Los_Angeles`)**, matching Google's midnight PT quota reset.
- Before any fetch, if count `>= 90`, skip the network call, use cache only, and show `QuotaBanner`.
- Cache per filter + subject + topic + language using the canonical shared builder `getApiFeedStorageKey(filterId, subjectKey, topicKey, contentLanguage)` under `studyreels:apifeed:v6:{filterId}:{subjectKey}:{topicKey}:{contentLanguage}` (empty subject=`'all'`, empty topic=`'none'`). TTL is **6 hours** for class/exam filters and **12 hours** for `"all"`.
- Use stale-while-revalidate: render stale cache immediately and refresh silently in the background; keep cache on fetch error.
- Exclude `blockedVideos` IDs (`studyreels:blockedVideos:v1`) from API feeds during fetch and live display; never filter Saved/History modes by language/class/subject/topic/blocked list.
- Distinguish HTTP errors: `429` is transient (do NOT latch `quotaReached`), `403 quotaExceeded` latches for the current PT day, `400/403 keyInvalid` or `403 accessNotConfigured` shows key error state (do NOT latch), and generic `403` does NOT latch.
- Detect `missing_key` before any fetch and show the dedicated API key setup EmptyState.

## Navigation & Config
- Routes live in `src/app/` (Expo Router). Non-route code lives outside `src/app/`.
- Filtered feeds from Subjects, Quick Topics, Saved, History, and Shuffle push onto the shared `src/app/feed.tsx` stack route reusing `ReelFeed`. Never duplicate the feed component. Shuffle must reorder locally (zero extra `search.list` calls).
- Class/Exam filter chips, **Refresh reels** (with quota confirm), Subjects grid, Quick Topics, and **Shuffle Reels** belong on the **Subjects** tab (`src/app/(tabs)/subjects.tsx`), never overlaid on the Feed screen or inside Settings.
- Do not add an API key input field to Settings.
- Current app version is `1.1.0` (`android.versionCode: 2`) in `app.json`; preserve `extra.eas.projectId` and `owner`.
- Always install Expo-compatible packages with `npx expo install <package>`.
- `babel.config.js` uses `babel-preset-expo` only (it manages Reanimated v4 / `react-native-worklets` automatically).
- If `ios/` and `android/` do not exist, they are generated (CNG). Configure native behavior in `app.json`.

## Accessibility & Performance
- Respect `AccessibilityInfo.isReduceMotionEnabled`: disable heart burst animation, 300ms play/pause flash, thumbnail fade animation, and haptics when enabled.
- Every interactive control must have `accessibilityRole`, `accessibilityLabel`, and minimum 44x44 touch target.
- Poll YouTube `getCurrentTime()` / `getDuration()` at ~4 Hz while active and playing; stop polling when paused, inactive, or backgrounded.
- More modal contains **Copy link** and **Not interested** (blocks locally and advances). Error card contains **Tap to retry**, **Open on YouTube**, and **Skip** (advances without blocking).

## Verification
- Run `npx expo-doctor@latest`, `npx tsc --noEmit`, `npm ls react react-dom`, and scan `src/ package.json .env.example` for `AIza` before marking work complete.
- Explicitly note which acceptance criteria require physical-device verification with a real API key; never claim static checks prove runtime behavior.
