import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, AppStateStatus } from 'react-native';
import { useStudyReelsContext } from '@/context/study-reels-context';
import { useNetworkStatus } from '@/hooks/use-network-status';
import { fetchSearchReels, getYouTubeApiKey } from '@/lib/youtube-api';
import {
  getCacheTtlMs,
  getPacificDayKey,
  YOUTUBE_DAILY_CALL_CEILING,
} from '@/lib/youtube-config';
import {
  buildSearchQuery,
  getSubjectCacheKey,
  getTopicCacheKey,
} from '@/lib/youtube-query';
import {
  getApiCallsStorageKey,
  getApiFeedStorageKey,
  getApiQuotaLatchedStorageKey,
  getJSON,
  setJSON,
} from '@/storage/local';
import {
  ApiFeedCacheEntry,
  ApiFeedError,
  ExamFilter,
  StudyReel,
  Subject,
  TopicFilter,
} from '@/types/video';

export interface UseApiFeedResult {
  videos: StudyReel[];
  allBlocked: boolean;
  loading: boolean;
  error: ApiFeedError | null;
  fromCache: boolean;
  cacheAgeMs: number | null;
  quotaReached: boolean;
  feedKey: string;
  retry: () => void;
}

function isValidCacheEntry(value: unknown): value is ApiFeedCacheEntry {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as Partial<ApiFeedCacheEntry>;
  return (
    typeof candidate.fetchedAt === 'number' &&
    Array.isArray(candidate.items)
  );
}

/**
 * Per-filter YouTube Data API v3 search feed hook (v6 cache).
 * Enforces 6h/12h AsyncStorage caching, stale-while-revalidate, PT daily
 * quota ceiling (90/100), live blockedIds filtering, and AbortController
 * cancellation on filter/subject/topic/language changes.
 */
export function useApiFeed(
  examFilter: ExamFilter,
  subject?: Subject,
  topic?: TopicFilter | null,
  enabled = true
): UseApiFeedResult {
  const {
    hydrated,
    selectedContentLanguage,
    blockedIds,
    feedRefreshNonce,
    recordApiCallAttempt,
    latchDailyQuotaReached,
    refreshApiCallsToday,
  } = useStudyReelsContext();
  const { isOffline } = useNetworkStatus();

  const subjectKey = getSubjectCacheKey(subject);
  const topicKey = getTopicCacheKey(topic);
  const baseFeedKey = `${examFilter.id}:${subjectKey}:${topicKey}:${selectedContentLanguage}`;
  const feedKey = `${baseFeedKey}:${feedRefreshNonce}`;
  const storageKey = getApiFeedStorageKey(
    examFilter.id,
    subjectKey,
    topicKey,
    selectedContentLanguage
  );
  const ttlMs = getCacheTtlMs(examFilter.id);

  const [rawVideos, setRawVideos] = useState<StudyReel[]>([]);
  const [loading, setLoading] = useState<boolean>(enabled);
  const [error, setError] = useState<ApiFeedError | null>(null);
  const [fromCache, setFromCache] = useState<boolean>(false);
  const [cacheAgeMs, setCacheAgeMs] = useState<number | null>(null);
  const [quotaReached, setQuotaReached] = useState<boolean>(false);

  const abortRef = useRef<AbortController | null>(null);
  const requestIdRef = useRef<number>(0);
  const activeFeedKeyRef = useRef<string>(feedKey);
  const lastFetchedAtRef = useRef<number | null>(null);
  const hasVideosRef = useRef<boolean>(false);
  const isOfflineRef = useRef<boolean>(isOffline);
  isOfflineRef.current = isOffline;
  const blockedIdsRef = useRef<ReadonlySet<string>>(blockedIds);
  blockedIdsRef.current = blockedIds;

  const cancelInFlight = useCallback(() => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
  }, []);

  const loadFeed = useCallback(
    async (options: { isRetry?: boolean; isForegroundCheck?: boolean } = {}) => {
      if (!enabled || !hydrated) return;

      const reqId = ++requestIdRef.current;
      const targetFeedKey = feedKey;
      const isSameKey = activeFeedKeyRef.current === targetFeedKey;

      cancelInFlight();

      // Clear immediately on filter/subject/topic/language/refresh change so old player unmounts cleanly
      if (!isSameKey || (!options.isForegroundCheck && !options.isRetry)) {
        activeFeedKeyRef.current = targetFeedKey;
        lastFetchedAtRef.current = null;
        hasVideosRef.current = false;
        setRawVideos([]);
        setFromCache(false);
        setCacheAgeMs(null);
        setError(null);
        setQuotaReached(false);
        setLoading(true);
      } else if (options.isRetry) {
        setError(null);
        if (!hasVideosRef.current) {
          setLoading(true);
        }
      }

      const cached = await getJSON<unknown>(storageKey);
      if (requestIdRef.current !== reqId) return;

      const validCache = isValidCacheEntry(cached) ? cached : null;
      const hasCachedItems = validCache !== null && validCache.items.length > 0;
      const ageMs = validCache ? Math.max(0, Date.now() - validCache.fetchedAt) : null;
      const cacheIsFresh = hasCachedItems && ageMs !== null && ageMs < ttlMs;

      if (hasCachedItems && validCache) {
        lastFetchedAtRef.current = validCache.fetchedAt;
        hasVideosRef.current = true;
        setRawVideos(validCache.items);
        setFromCache(true);
        setCacheAgeMs(ageMs);
        setError(null);
        setLoading(false);
      }

      // Fresh cache: zero network calls; check PT-day latch/counter for banner only
      if (cacheIsFresh) {
        const dayKey = getPacificDayKey();
        const [storedCalls, latchedRaw] = await Promise.all([
          getJSON<number>(getApiCallsStorageKey(dayKey)),
          getJSON<boolean>(getApiQuotaLatchedStorageKey(dayKey)),
        ]);
        if (requestIdRef.current !== reqId) return;
        const calls = typeof storedCalls === 'number' ? storedCalls : 0;
        const latched = latchedRaw === true;
        setQuotaReached(latched || calls >= YOUTUBE_DAILY_CALL_CEILING);
        return;
      }

      // Check key AFTER cache read so valid/stale cache still works when key is missing
      const apiKey = getYouTubeApiKey();
      if (!apiKey) {
        if (!hasCachedItems) {
          setRawVideos([]);
          setFromCache(false);
          setCacheAgeMs(null);
          setError({
            kind: 'missing_key',
            message:
              'YouTube API key not configured. Add EXPO_PUBLIC_YOUTUBE_API_KEY to .env and restart Expo with: npx expo start -c',
          });
        }
        setLoading(false);
        return;
      }

      // Check per-PT-day quota latch and global daily counter BEFORE any network call
      const dayKey = getPacificDayKey();
      const todayLatchKey = getApiQuotaLatchedStorageKey(dayKey);
      const [storedCalls, latchedRaw] = await Promise.all([
        getJSON<number>(getApiCallsStorageKey(dayKey)),
        getJSON<boolean>(todayLatchKey),
      ]);
      if (requestIdRef.current !== reqId) return;

      const latched = latchedRaw === true;
      const callsCount =
        typeof storedCalls === 'number' && Number.isFinite(storedCalls)
          ? storedCalls
          : 0;
      if (latched || callsCount >= YOUTUBE_DAILY_CALL_CEILING) {
        setQuotaReached(true);
        void refreshApiCallsToday();
        if (!hasCachedItems) {
          setError({
            kind: 'quota_exceeded',
            status: 403,
            message: 'Daily quota reached — try again after midnight Pacific Time.',
          });
        }
        setLoading(false);
        return;
      }

      setQuotaReached(false);

      // Offline check before incrementing quota counter
      if (isOfflineRef.current) {
        if (!hasCachedItems) {
          setError({
            kind: 'network',
            message: 'Connect to internet to load reels',
          });
        }
        setLoading(false);
        return;
      }

      const controller = new AbortController();
      abortRef.current = controller;

      // Increment local PT counter before issuing request so rapid taps cannot exceed 90
      const updatedCount = await recordApiCallAttempt();
      if (requestIdRef.current !== reqId) return;
      if (updatedCount >= YOUTUBE_DAILY_CALL_CEILING) {
        setQuotaReached(true);
      }

      const query = buildSearchQuery(examFilter, subject, topic);
      const result = await fetchSearchReels({
        query,
        examFilter,
        subject,
        topic,
        contentLanguage: selectedContentLanguage,
        blockedIds: blockedIdsRef.current,
        signal: controller.signal,
      });

      if (abortRef.current === controller) {
        abortRef.current = null;
      }
      if (requestIdRef.current !== reqId) return;

      if (result.ok) {
        const fetchedAt = Date.now();
        const entry: ApiFeedCacheEntry = {
          fetchedAt,
          items: result.items,
        };
        await setJSON(storageKey, entry);
        if (requestIdRef.current !== reqId) return;

        lastFetchedAtRef.current = fetchedAt;
        hasVideosRef.current = result.items.length > 0;
        setRawVideos(result.items);
        setFromCache(false);
        setCacheAgeMs(0);
        setError(null);
        setLoading(false);
        return;
      }

      if (result.error.kind === 'aborted') {
        return;
      }

      if (result.error.kind === 'quota_exceeded') {
        await latchDailyQuotaReached();
        if (requestIdRef.current !== reqId) return;
        setQuotaReached(true);
      }

      // Stale-while-revalidate: keep showing cached items if background fetch fails
      if (!hasCachedItems) {
        setError(result.error);
      }
      setLoading(false);
    },
    [
      enabled,
      hydrated,
      feedKey,
      storageKey,
      ttlMs,
      examFilter,
      subject,
      topic,
      selectedContentLanguage,
      cancelInFlight,
      recordApiCallAttempt,
      latchDailyQuotaReached,
      refreshApiCallsToday,
    ]
  );

  // Load whenever filter/subject/topic/language/refreshNonce/hydration changes
  useEffect(() => {
    if (!enabled) {
      cancelInFlight();
      setLoading(false);
      return;
    }
    if (!hydrated) return;

    void loadFeed();

    return () => {
      cancelInFlight();
    };
  }, [enabled, hydrated, feedKey, loadFeed, cancelInFlight]);

  // Refetch silently on foreground ONLY if cache is older than TTL
  useEffect(() => {
    if (!enabled || !hydrated) return;

    const subscription = AppState.addEventListener(
      'change',
      (nextState: AppStateStatus) => {
        if (nextState !== 'active') return;
        const lastFetched = lastFetchedAtRef.current;
        if (lastFetched !== null && Date.now() - lastFetched < ttlMs) {
          return;
        }
        void loadFeed({ isForegroundCheck: true });
      }
    );

    return () => subscription.remove();
  }, [enabled, hydrated, ttlMs, loadFeed]);

  const retry = useCallback(() => {
    void loadFeed({ isRetry: true });
  }, [loadFeed]);

  // Subscribe to blockedIds so newly blocked items vanish immediately with zero API calls
  const videos = useMemo(
    () =>
      blockedIds.size === 0
        ? rawVideos
        : rawVideos.filter((reel) => !blockedIds.has(reel.id)),
    [rawVideos, blockedIds]
  );

  const allBlocked = rawVideos.length > 0 && videos.length === 0;

  return {
    videos,
    allBlocked,
    loading,
    error,
    fromCache,
    cacheAgeMs,
    quotaReached,
    feedKey,
    retry,
  };
}
