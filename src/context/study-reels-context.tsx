import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
} from 'react';
import {
  getJSON,
  MAX_WATCH_HISTORY,
  remove,
  setJSON,
  STORAGE_KEYS,
  subscribeStorageError,
} from '@/storage/local';
import {
  AppSettings,
  DEFAULT_SETTINGS,
  WatchHistoryEntry,
} from '@/types/video';

interface StudyReelsState {
  likes: string[];
  bookmarks: string[];
  watchHistory: WatchHistoryEntry[];
  settings: AppSettings;
  hydrated: boolean;
  storageError: boolean;
}

type Action =
  | {
      type: 'HYDRATE';
      payload: {
        likes: string[];
        bookmarks: string[];
        watchHistory: WatchHistoryEntry[];
        settings: AppSettings;
      };
    }
  | { type: 'SET_LIKES'; payload: string[] }
  | { type: 'SET_BOOKMARKS'; payload: string[] }
  | { type: 'SET_HISTORY'; payload: WatchHistoryEntry[] }
  | { type: 'SET_SETTINGS'; payload: AppSettings }
  | { type: 'SET_STORAGE_ERROR'; payload: boolean }
  | { type: 'CLEAR_ALL' };

const initialState: StudyReelsState = {
  likes: [],
  bookmarks: [],
  watchHistory: [],
  settings: DEFAULT_SETTINGS,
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
  };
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
    case 'SET_BOOKMARKS':
      return { ...state, bookmarks: action.payload };
    case 'SET_HISTORY':
      return { ...state, watchHistory: action.payload };
    case 'SET_SETTINGS':
      return { ...state, settings: action.payload };
    case 'SET_STORAGE_ERROR':
      return { ...state, storageError: action.payload };
    case 'CLEAR_ALL':
      return {
        ...state,
        likes: [],
        bookmarks: [],
        watchHistory: [],
        settings: DEFAULT_SETTINGS,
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
  watchHistory: WatchHistoryEntry[];
  settings: AppSettings;
  hydrated: boolean;
  storageError: boolean;
  toggleLike: (videoId: string) => boolean;
  ensureLiked: (videoId: string) => boolean;
  toggleBookmark: (videoId: string) => boolean;
  recordWatch: (videoId: string) => void;
  updateSetting: <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => void;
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
    (async () => {
      const [rawLikes, rawBookmarks, rawHistory, rawSettings] = await Promise.all([
        getJSON<unknown>(STORAGE_KEYS.likes),
        getJSON<unknown>(STORAGE_KEYS.bookmarks),
        getJSON<unknown>(STORAGE_KEYS.watchHistory),
        getJSON<unknown>(STORAGE_KEYS.settings),
      ]);

      if (!active) return;
      dispatch({
        type: 'HYDRATE',
        payload: {
          likes: sanitizeStringArray(rawLikes),
          bookmarks: sanitizeStringArray(rawBookmarks),
          watchHistory: sanitizeHistory(rawHistory),
          settings: sanitizeSettings(rawSettings),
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
    const next = exists ? current.filter((id) => id !== videoId) : [videoId, ...current];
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

  const toggleBookmark = useCallback((videoId: string): boolean => {
    const current = stateRef.current.bookmarks;
    const exists = current.includes(videoId);
    const next = exists ? current.filter((id) => id !== videoId) : [videoId, ...current];
    dispatch({ type: 'SET_BOOKMARKS', payload: next });
    void setJSON(STORAGE_KEYS.bookmarks, next);
    return !exists;
  }, []);

  const recordWatch = useCallback((videoId: string): void => {
    const current = stateRef.current.watchHistory;
    // Skip duplicate consecutive entry within 10 seconds
    if (current[0]?.id === videoId && Date.now() - current[0].watchedAt < 10_000) {
      return;
    }
    const filtered = current.filter((entry) => entry.id !== videoId);
    const next: WatchHistoryEntry[] = [
      { id: videoId, watchedAt: Date.now() },
      ...filtered,
    ].slice(0, MAX_WATCH_HISTORY);
    dispatch({ type: 'SET_HISTORY', payload: next });
    void setJSON(STORAGE_KEYS.watchHistory, next);
  }, []);

  const updateSetting = useCallback(
    <K extends keyof AppSettings>(key: K, value: AppSettings[K]): void => {
      const next: AppSettings = { ...stateRef.current.settings, [key]: value };
      dispatch({ type: 'SET_SETTINGS', payload: next });
      void setJSON(STORAGE_KEYS.settings, next);
    },
    []
  );

  const clearWatchHistory = useCallback(async (): Promise<void> => {
    dispatch({ type: 'SET_HISTORY', payload: [] });
    await remove(STORAGE_KEYS.watchHistory);
  }, []);

  const clearAllData = useCallback(async (): Promise<void> => {
    dispatch({ type: 'CLEAR_ALL' });
    await Promise.all([
      remove(STORAGE_KEYS.likes),
      remove(STORAGE_KEYS.bookmarks),
      remove(STORAGE_KEYS.watchHistory),
      remove(STORAGE_KEYS.settings),
    ]);
  }, []);

  const likedSet = useMemo(() => new Set(state.likes), [state.likes]);
  const bookmarkedSet = useMemo(() => new Set(state.bookmarks), [state.bookmarks]);

  const value = useMemo<StudyReelsContextValue>(
    () => ({
      likes: state.likes,
      likedSet,
      bookmarks: state.bookmarks,
      bookmarkedSet,
      watchHistory: state.watchHistory,
      settings: state.settings,
      hydrated: state.hydrated,
      storageError: state.storageError,
      toggleLike,
      ensureLiked,
      toggleBookmark,
      recordWatch,
      updateSetting,
      clearWatchHistory,
      clearAllData,
    }),
    [
      state.likes,
      likedSet,
      state.bookmarks,
      bookmarkedSet,
      state.watchHistory,
      state.settings,
      state.hydrated,
      state.storageError,
      toggleLike,
      ensureLiked,
      toggleBookmark,
      recordWatch,
      updateSetting,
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
    throw new Error('useStudyReelsContext must be used within StudyReelsProvider');
  }
  return ctx;
}
