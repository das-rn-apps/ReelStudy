import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, AppStateStatus } from 'react-native';
import { useStudyReelsContext } from '@/context/study-reels-context';
import { useNetworkStatus } from '@/hooks/use-network-status';
import { fetchSearchReels, getYouTubeApiKey } from '@/lib/youtube-api';
import {
  getCacheTtlMs,
  getPacificDayKey,
  YOUTUBE_DAILY_CALL_CEILING,
} from '@/lib/youtube-config';
import { buildSearchQuery, getSubjectCacheKey } from '@/lib/youtube-query';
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
} from '@/types/video';

export interface UseApiFeedResult {
  videos: StudyReel[];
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
 * Per-filter YouTube Data API v3 search feed hook.
 * Enforces 6h/12h AsyncStorage caching, stale-while-revalidate, PT daily
 * quota ceiling (90/100), and AbortController cancellation on filter changes.
 */
export function useApiFeed(
  examFilter: ExamFilter,
  subject?: Subject,
  enabled = true
): UseApiFeedResult {
  const {
    hydrated,
    selectedContentLanguage,
    recordApiCallAttempt,
    latchDailyQuotaReached,
    refreshApiCallsToday,
  } = useStudyReelsContext();
  const { isOffline } = useNetworkStatus();

  const subjectKey = getSubjectCacheKey(subject);
  const feedKey = `${examFilter.id}:${subjectKey}:${selectedContentLanguage}`;
  const storageKey = getApiFeedStorageKey(
    examFilter.id,
    subjectKey,
    selectedContentLanguage
  );
  const ttlMs = getCacheTtlMs(examFilter.id);

  const [videos, setVideos] = useState<StudyReel[]>([]);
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

      // Clear immediately on filter/subject switch so old player unmounts cleanly
      if (!isSameKey || (!options.isForegroundCheck && !options.isRetry)) {
        activeFeedKeyRef.current = targetFeedKey;
        lastFetchedAtRef.current = null;
        hasVideosRef.current = false;
        setVideos([]);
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
        setVideos(validCache.items);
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
          setVideos([]);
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

      const query = buildSearchQuery(examFilter, subject);
      const result = await fetchSearchReels({
        query,
        examFilter,
        subject,
        contentLanguage: selectedContentLanguage,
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
        setVideos(result.items);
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
      selectedContentLanguage,
      cancelInFlight,
      recordApiCallAttempt,
      latchDailyQuotaReached,
      refreshApiCallsToday,
    ]
  );

  // Load whenever filter/subject/hydration changes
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

  return {
    videos,
    loading,
    error,
    fromCache,
    cacheAgeMs,
    quotaReached,
    feedKey,
    retry,
  };
}
