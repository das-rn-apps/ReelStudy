import AsyncStorage from '@react-native-async-storage/async-storage';

export const STORAGE_KEYS = {
  likes: 'studyreels:likes:v1',
  bookmarks: 'studyreels:bookmarks:v1',
  savedMeta: 'studyreels:savedMeta:v1',
  watchHistory: 'studyreels:watchHistory:v1',
  historyMeta: 'studyreels:historyMeta:v1',
  settings: 'studyreels:settings:v1',
  examFilter: 'studyreels:examFilter:v1',
  onboardingSeen: 'studyreels:onboardingSeen:v1',
  blockedVideos: 'studyreels:blockedVideos:v1',
  oembedPrefix: 'studyreels:oembed:v1:',
  apiFeedPrefix: 'studyreels:apifeed:v6:',
  apiCallsPrefix: 'studyreels:apiCalls:v1:',
  apiQuotaLatchedPrefix: 'studyreels:apiQuotaLatched:v1:',
} as const;

export const OEMBED_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const MAX_WATCH_HISTORY = 200;

export function getOEmbedStorageKey(videoId: string): string {
  return `${STORAGE_KEYS.oembedPrefix}${videoId}`;
}

/**
 * Canonical shared cache-key builder used by both useApiFeed and Subjects Refresh reels.
 * Empty subject normalizes to 'all'; empty topic normalizes to 'none'.
 */
export function getApiFeedStorageKey(
  filterId: string,
  subjectKey: string | undefined,
  topicKey: string | undefined,
  contentLanguage: string
): string {
  const normalizedSubject =
    subjectKey && subjectKey.trim().length > 0 ? subjectKey.trim() : 'all';
  const normalizedTopic =
    topicKey && topicKey.trim().length > 0 ? topicKey.trim() : 'none';
  return `${STORAGE_KEYS.apiFeedPrefix}${filterId}:${normalizedSubject}:${normalizedTopic}:${contentLanguage}`;
}

export function getApiCallsStorageKey(dayKey: string): string {
  return `${STORAGE_KEYS.apiCallsPrefix}${dayKey}`;
}

export function getApiQuotaLatchedStorageKey(dayKey: string): string {
  return `${STORAGE_KEYS.apiQuotaLatchedPrefix}${dayKey}`;
}

type StorageErrorListener = (hasError: boolean) => void;
const errorListeners = new Set<StorageErrorListener>();

function notifyStorageError(hasError: boolean): void {
  errorListeners.forEach((listener) => listener(hasError));
}

export function subscribeStorageError(listener: StorageErrorListener): () => void {
  errorListeners.add(listener);
  return () => {
    errorListeners.delete(listener);
  };
}

export async function getJSON<T>(key: string): Promise<T | null> {
  let raw: string | null;
  try {
    raw = await AsyncStorage.getItem(key);
  } catch (err) {
    if (__DEV__) {
      console.warn(`[storage] Failed to read key "${key}"`, err);
    }
    notifyStorageError(true);
    return null;
  }

  if (raw === null) {
    return null;
  }

  try {
    return JSON.parse(raw) as T;
  } catch (err) {
    if (__DEV__) {
      console.warn(`[storage] Corrupted JSON at key "${key}", clearing`, err);
    }
    AsyncStorage.removeItem(key).catch(() => undefined);
    return null;
  }
}

export async function setJSON<T>(key: string, value: T): Promise<boolean> {
  try {
    const serialized = JSON.stringify(value);
    await AsyncStorage.setItem(key, serialized);
    return true;
  } catch (err) {
    if (__DEV__) {
      console.warn(`[storage] Failed to write key "${key}"`, err);
    }
    notifyStorageError(true);
    return false;
  }
}

export async function remove(key: string): Promise<boolean> {
  try {
    await AsyncStorage.removeItem(key);
    return true;
  } catch (err) {
    if (__DEV__) {
      console.warn(`[storage] Failed to remove key "${key}"`, err);
    }
    notifyStorageError(true);
    return false;
  }
}

export async function removeByPrefixes(prefixes: readonly string[]): Promise<number> {
  try {
    const allKeys = await AsyncStorage.getAllKeys();
    const matched = allKeys.filter((key) =>
      prefixes.some((prefix) => key.startsWith(prefix))
    );
    if (matched.length > 0) {
      await AsyncStorage.multiRemove(matched);
    }
    return matched.length;
  } catch (err) {
    if (__DEV__) {
      console.warn('[storage] Failed to remove keys by prefix', err);
    }
    notifyStorageError(true);
    return 0;
  }
}
