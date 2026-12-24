import AsyncStorage from '@react-native-async-storage/async-storage';

export const STORAGE_KEYS = {
  likes: 'studyreels:likes:v1',
  bookmarks: 'studyreels:bookmarks:v1',
  watchHistory: 'studyreels:watchHistory:v1',
  settings: 'studyreels:settings:v1',
  oembedPrefix: 'studyreels:oembed:v1:',
} as const;

export const OEMBED_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const MAX_WATCH_HISTORY = 200;

export function getOEmbedStorageKey(videoId: string): string {
  return `${STORAGE_KEYS.oembedPrefix}${videoId}`;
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
    // Attempt cleanup of corrupted entry without failing the read flow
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
