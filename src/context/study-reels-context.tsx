import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
} from 'react';
import { DEFAULT_EXAM_FILTER, getExamFilterById } from '@/data/filters';
import { getPacificDayKey } from '@/lib/youtube-config';
import {
  getApiCallsStorageKey,
  getApiQuotaLatchedStorageKey,
  getJSON,
  MAX_WATCH_HISTORY,
  remove,
  removeByPrefixes,
  setJSON,
  STORAGE_KEYS,
  subscribeStorageError,
} from '@/storage/local';
import {
  AppSettings,
  BlockedVideoEntry,
  BlockReason,
  ContentLanguage,
  DEFAULT_SETTINGS,
  ExamFilter,
  getYouTubeThumbnailUrl,
  getYouTubeWatchUrl,
  HistoryMetaEntry,
  StudyReel,
  WatchHistoryEntry,
} from '@/types/video';

interface StudyReelsState {
  likes: string[];
  bookmarks: string[];
  savedReelsMeta: Record<string, StudyReel>;
  watchHistory: WatchHistoryEntry[];
  historyMeta: Record<string, HistoryMetaEntry>;
  blockedVideos: Record<string, BlockedVideoEntry>;
  settings: AppSettings;
  selectedExamFilter: ExamFilter;
  onboardingSeen: boolean;
  feedRefreshNonce: number;
  apiCallsToday: number;
  apiCallsDayKey: string;
  hydrated: boolean;
  storageError: boolean;
}

type Action =
  | {
      type: 'HYDRATE';
      payload: {
        likes: string[];
        bookmarks: string[];
        savedReelsMeta: Record<string, StudyReel>;
        watchHistory: WatchHistoryEntry[];
        historyMeta: Record<string, HistoryMetaEntry>;
        blockedVideos: Record<string, BlockedVideoEntry>;
        settings: AppSettings;
        selectedExamFilter: ExamFilter;
        onboardingSeen: boolean;
        apiCallsToday: number;
        apiCallsDayKey: string;
      };
    }
  | { type: 'SET_LIKES'; payload: string[] }
  | {
      type: 'SET_BOOKMARKS_AND_META';
      payload: { bookmarks: string[]; savedReelsMeta: Record<string, StudyReel> };
    }
  | { type: 'UPSERT_SAVED_META'; payload: { id: string; reel: StudyReel } }
  | {
      type: 'SET_HISTORY_AND_META';
      payload: {
        watchHistory: WatchHistoryEntry[];
        historyMeta: Record<string, HistoryMetaEntry>;
      };
    }
  | { type: 'SET_BLOCKED_VIDEOS'; payload: Record<string, BlockedVideoEntry> }
  | { type: 'SET_SETTINGS'; payload: AppSettings }
  | { type: 'SET_EXAM_FILTER'; payload: ExamFilter }
  | { type: 'SET_ONBOARDING_SEEN'; payload: boolean }
  | { type: 'BUMP_FEED_REFRESH_NONCE' }
  | { type: 'SET_API_CALLS'; payload: { count: number; dayKey: string } }
  | { type: 'SET_STORAGE_ERROR'; payload: boolean }
  | { type: 'CLEAR_ALL'; payload: { dayKey: string } };

const initialState: StudyReelsState = {
  likes: [],
  bookmarks: [],
  savedReelsMeta: {},
  watchHistory: [],
  historyMeta: {},
  blockedVideos: {},
  settings: DEFAULT_SETTINGS,
  selectedExamFilter: DEFAULT_EXAM_FILTER,
  // Default true prior to hydration so returning users never see a flicker
  onboardingSeen: true,
  feedRefreshNonce: 0,
  apiCallsToday: 0,
  apiCallsDayKey: getPacificDayKey(),
  hydrated: false,
  storageError: false,
};

function sanitizeStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of value) {
    if (typeof item === 'string' && !seen.has(item)) {
      seen.add(item);
      out.push(item);
    }
  }
  return out;
}

function sanitizeSavedMeta(value: unknown): Record<string, StudyReel> {
  if (typeof value !== 'object' || value === null) return {};
  const out: Record<string, StudyReel> = {};
  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    if (
      typeof entry === 'object' &&
      entry !== null &&
      typeof (entry as StudyReel).id === 'string' &&
      typeof (entry as StudyReel).title === 'string' &&
      typeof (entry as StudyReel).author === 'string'
    ) {
      const reel = entry as StudyReel;
      out[key] = {
        id: reel.id,
        title: reel.title,
        author: reel.author,
        subject: reel.subject ?? 'General',
        filterId: typeof reel.filterId === 'string' ? reel.filterId : 'all',
        durationLabel: reel.durationLabel,
        thumbnailUrl:
          typeof reel.thumbnailUrl === 'string'
            ? reel.thumbnailUrl
            : getYouTubeThumbnailUrl(reel.id),
      };
    }
  }
  return out;
}

function sanitizeHistoryMeta(
  value: unknown
): Record<string, HistoryMetaEntry> {
  if (typeof value !== 'object' || value === null) return {};
  const out: Record<string, HistoryMetaEntry> = {};
  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    if (
      typeof entry === 'object' &&
      entry !== null &&
      typeof (entry as HistoryMetaEntry).id === 'string' &&
      typeof (entry as HistoryMetaEntry).title === 'string' &&
      typeof (entry as HistoryMetaEntry).author === 'string' &&
      typeof (entry as HistoryMetaEntry).watchedAt === 'number'
    ) {
      const meta = entry as HistoryMetaEntry;
      out[key] = {
        id: meta.id,
        title: meta.title,
        author: meta.author,
        subject: meta.subject ?? 'General',
        filterId: typeof meta.filterId === 'string' ? meta.filterId : 'all',
        durationLabel: meta.durationLabel,
        thumbnailUrl:
          typeof meta.thumbnailUrl === 'string'
            ? meta.thumbnailUrl
            : getYouTubeThumbnailUrl(meta.id),
        watchedAt: meta.watchedAt,
      };
    }
  }
  return out;
}

function sanitizeBlockedVideos(
  value: unknown
): Record<string, BlockedVideoEntry> {
  if (typeof value !== 'object' || value === null) return {};
  const out: Record<string, BlockedVideoEntry> = {};
  for (const [id, entry] of Object.entries(value as Record<string, unknown>)) {
    if (!id || typeof entry !== 'object' || entry === null) continue;
    const candidate = entry as Partial<BlockedVideoEntry>;
    if (
      (candidate.reason === 'not_interested' ||
        candidate.reason === 'embed_error') &&
      typeof candidate.at === 'number'
    ) {
      out[id] = { reason: candidate.reason, at: candidate.at };
    }
  }
  return out;
}

function sanitizeHistory(value: unknown): WatchHistoryEntry[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter(
      (entry): entry is WatchHistoryEntry =>
        typeof entry === 'object' &&
        entry !== null &&
        typeof (entry as WatchHistoryEntry).id === 'string' &&
        typeof (entry as WatchHistoryEntry).watchedAt === 'number'
    )
    .slice(0, MAX_WATCH_HISTORY);
}

function sanitizeContentLanguage(value: unknown): ContentLanguage {
  if (value === 'both' || value === 'hindi' || value === 'english') {
    return value;
  }
  return DEFAULT_SETTINGS.contentLanguage;
}

function sanitizeSettings(value: unknown): AppSettings {
  if (typeof value !== 'object' || value === null) return DEFAULT_SETTINGS;
  const candidate = value as Partial<AppSettings>;
  return {
    autoplayNext:
      typeof candidate.autoplayNext === 'boolean'
        ? candidate.autoplayNext
        : DEFAULT_SETTINGS.autoplayNext,
    mutedStart:
      typeof candidate.mutedStart === 'boolean'
        ? candidate.mutedStart
        : DEFAULT_SETTINGS.mutedStart,
    darkMode:
      typeof candidate.darkMode === 'boolean'
        ? candidate.darkMode
        : DEFAULT_SETTINGS.darkMode,
    contentLanguage: sanitizeContentLanguage(candidate.contentLanguage),
  };
}

function sanitizeCount(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
    ? Math.floor(value)
    : 0;
}

function reducer(state: StudyReelsState, action: Action): StudyReelsState {
  switch (action.type) {
    case 'HYDRATE':
      return {
        ...state,
        ...action.payload,
        hydrated: true,
      };
    case 'SET_LIKES':
      return { ...state, likes: action.payload };
    case 'SET_BOOKMARKS_AND_META':
      return {
        ...state,
        bookmarks: action.payload.bookmarks,
        savedReelsMeta: action.payload.savedReelsMeta,
      };
    case 'UPSERT_SAVED_META':
      return {
        ...state,
        savedReelsMeta: {
          ...state.savedReelsMeta,
          [action.payload.id]: action.payload.reel,
        },
      };
    case 'SET_HISTORY_AND_META':
      return {
        ...state,
        watchHistory: action.payload.watchHistory,
        historyMeta: action.payload.historyMeta,
      };
    case 'SET_BLOCKED_VIDEOS':
      return { ...state, blockedVideos: action.payload };
    case 'SET_SETTINGS':
      return { ...state, settings: action.payload };
    case 'SET_EXAM_FILTER':
      return { ...state, selectedExamFilter: action.payload };
    case 'SET_ONBOARDING_SEEN':
      return { ...state, onboardingSeen: action.payload };
    case 'BUMP_FEED_REFRESH_NONCE':
      return { ...state, feedRefreshNonce: state.feedRefreshNonce + 1 };
    case 'SET_API_CALLS':
      return {
        ...state,
        apiCallsToday: action.payload.count,
        apiCallsDayKey: action.payload.dayKey,
      };
    case 'SET_STORAGE_ERROR':
      return { ...state, storageError: action.payload };
    case 'CLEAR_ALL':
      return {
        ...state,
        likes: [],
        bookmarks: [],
        savedReelsMeta: {},
        watchHistory: [],
        historyMeta: {},
        blockedVideos: {},
        settings: DEFAULT_SETTINGS,
        selectedExamFilter: DEFAULT_EXAM_FILTER,
        onboardingSeen: false,
        feedRefreshNonce: state.feedRefreshNonce + 1,
        apiCallsToday: 0,
        apiCallsDayKey: action.payload.dayKey,
      };
    default:
      return state;
  }
}

export interface StudyReelsContextValue {
  likes: string[];
  likedSet: ReadonlySet<string>;
  bookmarks: string[];
  bookmarkedSet: ReadonlySet<string>;
  savedReelsMeta: Record<string, StudyReel>;
  watchHistory: WatchHistoryEntry[];
  historyMeta: Record<string, HistoryMetaEntry>;
  blockedVideos: Record<string, BlockedVideoEntry>;
  blockedIds: ReadonlySet<string>;
  blockedCount: number;
  settings: AppSettings;
  selectedExamFilter: ExamFilter;
  selectedContentLanguage: ContentLanguage;
  onboardingSeen: boolean;
  feedRefreshNonce: number;
  apiCallsToday: number;
  hydrated: boolean;
  storageError: boolean;
  toggleLike: (videoId: string) => boolean;
  ensureLiked: (videoId: string) => boolean;
  toggleBookmark: (videoId: string, snapshot?: StudyReel) => boolean;
  refreshSavedMetaViaOEmbed: (videoId: string) => Promise<boolean>;
  recordWatch: (reel: StudyReel) => void;
  removeHistoryItem: (videoId: string) => void;
  blockVideo: (videoId: string, reason: BlockReason) => void;
  clearBlockedVideos: () => Promise<void>;
  updateSetting: <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => void;
  setExamFilter: (filter: ExamFilter) => void;
  setContentLanguage: (language: ContentLanguage) => void;
  dismissOnboarding: () => void;
  bumpFeedRefreshNonce: () => void;
  refreshApiCallsToday: () => Promise<number>;
  recordApiCallAttempt: () => Promise<number>;
  latchDailyQuotaReached: () => Promise<void>;
  clearApiCache: () => Promise<void>;
  clearWatchHistory: () => Promise<void>;
  clearAllData: () => Promise<void>;
}

const StudyReelsContext = createContext<StudyReelsContextValue | null>(null);

export function StudyReelsProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(reducer, initialState);
  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    const unsubscribe = subscribeStorageError((hasError) => {
      dispatch({ type: 'SET_STORAGE_ERROR', payload: hasError });
    });

    let active = true;
    const dayKey = getPacificDayKey();

    (async () => {
      const [
        rawLikes,
        rawBookmarks,
        rawSavedMeta,
        rawHistory,
        rawHistoryMeta,
        rawBlockedVideos,
        rawSettings,
        rawExamFilterId,
        rawOnboardingSeen,
        rawCalls,
      ] = await Promise.all([
        getJSON<unknown>(STORAGE_KEYS.likes),
        getJSON<unknown>(STORAGE_KEYS.bookmarks),
        getJSON<unknown>(STORAGE_KEYS.savedMeta),
        getJSON<unknown>(STORAGE_KEYS.watchHistory),
        getJSON<unknown>(STORAGE_KEYS.historyMeta),
        getJSON<unknown>(STORAGE_KEYS.blockedVideos),
        getJSON<unknown>(STORAGE_KEYS.settings),
        getJSON<unknown>(STORAGE_KEYS.examFilter),
        getJSON<unknown>(STORAGE_KEYS.onboardingSeen),
        getJSON<unknown>(getApiCallsStorageKey(dayKey)),
      ]);

      if (!active) return;
      dispatch({
        type: 'HYDRATE',
        payload: {
          likes: sanitizeStringArray(rawLikes),
          bookmarks: sanitizeStringArray(rawBookmarks),
          savedReelsMeta: sanitizeSavedMeta(rawSavedMeta),
          watchHistory: sanitizeHistory(rawHistory),
          historyMeta: sanitizeHistoryMeta(rawHistoryMeta),
          blockedVideos: sanitizeBlockedVideos(rawBlockedVideos),
          settings: sanitizeSettings(rawSettings),
          selectedExamFilter: getExamFilterById(
            typeof rawExamFilterId === 'string' ? rawExamFilterId : undefined
          ),
          onboardingSeen: rawOnboardingSeen === true,
          apiCallsToday: sanitizeCount(rawCalls),
          apiCallsDayKey: dayKey,
        },
      });
    })();

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const toggleLike = useCallback((videoId: string): boolean => {
    const current = stateRef.current.likes;
    const exists = current.includes(videoId);
    const next = exists
      ? current.filter((id) => id !== videoId)
      : [videoId, ...current];
    dispatch({ type: 'SET_LIKES', payload: next });
    void setJSON(STORAGE_KEYS.likes, next);
    return !exists;
  }, []);

  const ensureLiked = useCallback((videoId: string): boolean => {
    const current = stateRef.current.likes;
    if (current.includes(videoId)) return true;
    const next = [videoId, ...current];
    dispatch({ type: 'SET_LIKES', payload: next });
    void setJSON(STORAGE_KEYS.likes, next);
    return true;
  }, []);

  const toggleBookmark = useCallback(
    (videoId: string, snapshot?: StudyReel): boolean => {
      const currentBookmarks = stateRef.current.bookmarks;
      const currentMeta = stateRef.current.savedReelsMeta;
      const exists = currentBookmarks.includes(videoId);

      if (exists) {
        const nextBookmarks = currentBookmarks.filter((id) => id !== videoId);
        const nextMeta = { ...currentMeta };
        delete nextMeta[videoId];
        dispatch({
          type: 'SET_BOOKMARKS_AND_META',
          payload: { bookmarks: nextBookmarks, savedReelsMeta: nextMeta },
        });
        void setJSON(STORAGE_KEYS.bookmarks, nextBookmarks);
        void setJSON(STORAGE_KEYS.savedMeta, nextMeta);
        return false;
      }

      const nextBookmarks = [videoId, ...currentBookmarks];
      const nextMeta = snapshot
        ? { ...currentMeta, [videoId]: snapshot }
        : currentMeta;
      dispatch({
        type: 'SET_BOOKMARKS_AND_META',
        payload: { bookmarks: nextBookmarks, savedReelsMeta: nextMeta },
      });
      void setJSON(STORAGE_KEYS.bookmarks, nextBookmarks);
      if (snapshot) {
        void setJSON(STORAGE_KEYS.savedMeta, nextMeta);
      }
      return true;
    },
    []
  );

  /**
   * Zero-quota oEmbed metadata refresh for orphaned bookmarked IDs missing from savedMeta.
   */
  const refreshSavedMetaViaOEmbed = useCallback(
    async (videoId: string): Promise<boolean> => {
      try {
        const endpoint = `https://www.youtube.com/oembed?url=${encodeURIComponent(
          getYouTubeWatchUrl(videoId)
        )}&format=json`;
        const response = await fetch(endpoint);
        if (!response.ok) return false;

        const data = (await response.json()) as {
          title?: unknown;
          author_name?: unknown;
        };
        if (
          typeof data.title !== 'string' ||
          typeof data.author_name !== 'string'
        ) {
          return false;
        }

        const reel: StudyReel = {
          id: videoId,
          title: data.title,
          author: data.author_name,
          subject: 'General',
          filterId: stateRef.current.selectedExamFilter.id,
          thumbnailUrl: getYouTubeThumbnailUrl(videoId),
        };

        const nextMeta = { ...stateRef.current.savedReelsMeta, [videoId]: reel };
        dispatch({ type: 'UPSERT_SAVED_META', payload: { id: videoId, reel } });
        await setJSON(STORAGE_KEYS.savedMeta, nextMeta);
        return true;
      } catch {
        return false;
      }
    },
    []
  );

  const recordWatch = useCallback((reel: StudyReel): void => {
    const now = Date.now();
    const current = stateRef.current.watchHistory;
    if (current[0]?.id === reel.id && now - current[0].watchedAt < 10_000) {
      return;
    }

    const filtered = current.filter((entry) => entry.id !== reel.id);
    const nextHistory: WatchHistoryEntry[] = [
      { id: reel.id, watchedAt: now },
      ...filtered,
    ].slice(0, MAX_WATCH_HISTORY);

    const activeIds = new Set(nextHistory.map((entry) => entry.id));
    const nextMeta: Record<string, HistoryMetaEntry> = {};
    for (const [id, meta] of Object.entries(stateRef.current.historyMeta)) {
      if (activeIds.has(id)) {
        nextMeta[id] = meta;
      }
    }
    nextMeta[reel.id] = {
      id: reel.id,
      title: reel.title,
      author: reel.author,
      subject: reel.subject,
      filterId: reel.filterId,
      durationLabel: reel.durationLabel,
      thumbnailUrl: reel.thumbnailUrl,
      watchedAt: now,
    };

    dispatch({
      type: 'SET_HISTORY_AND_META',
      payload: { watchHistory: nextHistory, historyMeta: nextMeta },
    });
    void setJSON(STORAGE_KEYS.watchHistory, nextHistory);
    void setJSON(STORAGE_KEYS.historyMeta, nextMeta);
  }, []);

  const removeHistoryItem = useCallback((videoId: string): void => {
    const nextHistory = stateRef.current.watchHistory.filter(
      (entry) => entry.id !== videoId
    );
    const nextMeta = { ...stateRef.current.historyMeta };
    delete nextMeta[videoId];
    dispatch({
      type: 'SET_HISTORY_AND_META',
      payload: { watchHistory: nextHistory, historyMeta: nextMeta },
    });
    void setJSON(STORAGE_KEYS.watchHistory, nextHistory);
    void setJSON(STORAGE_KEYS.historyMeta, nextMeta);
  }, []);

  const blockVideo = useCallback(
    (videoId: string, reason: BlockReason): void => {
      if (!videoId) return;
      const next: Record<string, BlockedVideoEntry> = {
        ...stateRef.current.blockedVideos,
        [videoId]: { reason, at: Date.now() },
      };
      dispatch({ type: 'SET_BLOCKED_VIDEOS', payload: next });
      void setJSON(STORAGE_KEYS.blockedVideos, next);
    },
    []
  );

  const clearBlockedVideos = useCallback(async (): Promise<void> => {
    dispatch({ type: 'SET_BLOCKED_VIDEOS', payload: {} });
    await remove(STORAGE_KEYS.blockedVideos);
  }, []);

  const updateSetting = useCallback(
    <K extends keyof AppSettings>(key: K, value: AppSettings[K]): void => {
      const next: AppSettings = { ...stateRef.current.settings, [key]: value };
      dispatch({ type: 'SET_SETTINGS', payload: next });
      void setJSON(STORAGE_KEYS.settings, next);
    },
    []
  );

  const setExamFilter = useCallback((filter: ExamFilter): void => {
    if (stateRef.current.selectedExamFilter.id === filter.id) return;
    dispatch({ type: 'SET_EXAM_FILTER', payload: filter });
    void setJSON(STORAGE_KEYS.examFilter, filter.id);
  }, []);

  const setContentLanguage = useCallback(
    (language: ContentLanguage): void => {
      if (stateRef.current.settings.contentLanguage === language) return;
      const next: AppSettings = {
        ...stateRef.current.settings,
        contentLanguage: language,
      };
      dispatch({ type: 'SET_SETTINGS', payload: next });
      void setJSON(STORAGE_KEYS.settings, next);
    },
    []
  );

  const dismissOnboarding = useCallback((): void => {
    dispatch({ type: 'SET_ONBOARDING_SEEN', payload: true });
    void setJSON(STORAGE_KEYS.onboardingSeen, true);
  }, []);

  const bumpFeedRefreshNonce = useCallback((): void => {
    dispatch({ type: 'BUMP_FEED_REFRESH_NONCE' });
  }, []);

  const refreshApiCallsToday = useCallback(async (): Promise<number> => {
    const dayKey = getPacificDayKey();
    const raw = await getJSON<unknown>(getApiCallsStorageKey(dayKey));
    const count = sanitizeCount(raw);
    dispatch({ type: 'SET_API_CALLS', payload: { count, dayKey } });
    return count;
  }, []);

  const recordApiCallAttempt = useCallback(async (): Promise<number> => {
    const dayKey = getPacificDayKey();
    const key = getApiCallsStorageKey(dayKey);
    const existing = sanitizeCount(await getJSON<unknown>(key));
    const next = existing + 1;
    dispatch({ type: 'SET_API_CALLS', payload: { count: next, dayKey } });
    await setJSON(key, next);
    return next;
  }, []);

  const latchDailyQuotaReached = useCallback(async (): Promise<void> => {
    const todayKey = getApiQuotaLatchedStorageKey(getPacificDayKey());
    await setJSON(todayKey, true);
  }, []);

  const clearApiCache = useCallback(async (): Promise<void> => {
    await removeByPrefixes([
      'studyreels:apifeed:',
      STORAGE_KEYS.apiCallsPrefix,
      STORAGE_KEYS.apiQuotaLatchedPrefix,
    ]);
    dispatch({
      type: 'SET_API_CALLS',
      payload: { count: 0, dayKey: getPacificDayKey() },
    });
    dispatch({ type: 'BUMP_FEED_REFRESH_NONCE' });
  }, []);

  const clearWatchHistory = useCallback(async (): Promise<void> => {
    dispatch({
      type: 'SET_HISTORY_AND_META',
      payload: { watchHistory: [], historyMeta: {} },
    });
    await Promise.all([
      remove(STORAGE_KEYS.watchHistory),
      remove(STORAGE_KEYS.historyMeta),
    ]);
  }, []);

  const clearAllData = useCallback(async (): Promise<void> => {
    dispatch({ type: 'CLEAR_ALL', payload: { dayKey: getPacificDayKey() } });
    await Promise.all([
      remove(STORAGE_KEYS.likes),
      remove(STORAGE_KEYS.bookmarks),
      remove(STORAGE_KEYS.savedMeta),
      remove(STORAGE_KEYS.watchHistory),
      remove(STORAGE_KEYS.historyMeta),
      remove(STORAGE_KEYS.blockedVideos),
      remove(STORAGE_KEYS.settings),
      remove(STORAGE_KEYS.examFilter),
      remove(STORAGE_KEYS.onboardingSeen),
      removeByPrefixes([
        'studyreels:apifeed:',
        STORAGE_KEYS.apiCallsPrefix,
        STORAGE_KEYS.apiQuotaLatchedPrefix,
      ]),
    ]);
  }, []);

  const likedSet = useMemo(() => new Set(state.likes), [state.likes]);
  const bookmarkedSet = useMemo(
    () => new Set(state.bookmarks),
    [state.bookmarks]
  );
  const blockedIds = useMemo(
    () => new Set(Object.keys(state.blockedVideos)),
    [state.blockedVideos]
  );
  const blockedCount = blockedIds.size;

  const value = useMemo<StudyReelsContextValue>(
    () => ({
      likes: state.likes,
      likedSet,
      bookmarks: state.bookmarks,
      bookmarkedSet,
      savedReelsMeta: state.savedReelsMeta,
      watchHistory: state.watchHistory,
      historyMeta: state.historyMeta,
      blockedVideos: state.blockedVideos,
      blockedIds,
      blockedCount,
      settings: state.settings,
      selectedExamFilter: state.selectedExamFilter,
      selectedContentLanguage: state.settings.contentLanguage,
      onboardingSeen: state.onboardingSeen,
      feedRefreshNonce: state.feedRefreshNonce,
      apiCallsToday: state.apiCallsToday,
      hydrated: state.hydrated,
      storageError: state.storageError,
      toggleLike,
      ensureLiked,
      toggleBookmark,
      refreshSavedMetaViaOEmbed,
      recordWatch,
      removeHistoryItem,
      blockVideo,
      clearBlockedVideos,
      updateSetting,
      setExamFilter,
      setContentLanguage,
      dismissOnboarding,
      bumpFeedRefreshNonce,
      refreshApiCallsToday,
      recordApiCallAttempt,
      latchDailyQuotaReached,
      clearApiCache,
      clearWatchHistory,
      clearAllData,
    }),
    [
      state.likes,
      likedSet,
      state.bookmarks,
      bookmarkedSet,
      state.savedReelsMeta,
      state.watchHistory,
      state.historyMeta,
      state.blockedVideos,
      blockedIds,
      blockedCount,
      state.settings,
      state.selectedExamFilter,
      state.onboardingSeen,
      state.feedRefreshNonce,
      state.apiCallsToday,
      state.hydrated,
      state.storageError,
      toggleLike,
      ensureLiked,
      toggleBookmark,
      refreshSavedMetaViaOEmbed,
      recordWatch,
      removeHistoryItem,
      blockVideo,
      clearBlockedVideos,
      updateSetting,
      setExamFilter,
      setContentLanguage,
      dismissOnboarding,
      bumpFeedRefreshNonce,
      refreshApiCallsToday,
      recordApiCallAttempt,
      latchDailyQuotaReached,
      clearApiCache,
      clearWatchHistory,
      clearAllData,
    ]
  );

  return (
    <StudyReelsContext.Provider value={value}>
      {children}
    </StudyReelsContext.Provider>
  );
}

export function useStudyReelsContext(): StudyReelsContextValue {
  const ctx = useContext(StudyReelsContext);
  if (!ctx) {
    throw new Error(
      'useStudyReelsContext must be used within StudyReelsProvider'
    );
  }
  return ctx;
}
