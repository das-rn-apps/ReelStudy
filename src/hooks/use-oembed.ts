import { useEffect, useState } from 'react';
import { getJSON, getOEmbedStorageKey, OEMBED_TTL_MS, setJSON } from '@/storage/local';
import { getYouTubeWatchUrl, OEmbedMetadata, StudyReel } from '@/types/video';

interface OEmbedApiResponse {
  title?: unknown;
  author_name?: unknown;
  thumbnail_url?: unknown;
}

const memoryCache = new Map<string, OEmbedMetadata>();
const inFlight = new Set<string>();

function isFresh(entry: OEmbedMetadata | null): entry is OEmbedMetadata {
  if (!entry) return false;
  return (
    typeof entry.title === 'string' &&
    typeof entry.author === 'string' &&
    typeof entry.thumbnailUrl === 'string' &&
    typeof entry.fetchedAt === 'number' &&
    Date.now() - entry.fetchedAt < OEMBED_TTL_MS
  );
}

export interface ResolvedMetadata {
  title: string;
  author: string;
  thumbnailUrl: string;
}

/**
 * Optional zero-key YouTube oEmbed metadata enrichment.
 * Always returns catalog metadata synchronously and never blocks playback.
 */
export function useOEmbed(
  reel: StudyReel,
  shouldFetch: boolean,
  isOffline: boolean
): ResolvedMetadata {
  const cachedMem = memoryCache.get(reel.id);
  const [enriched, setEnriched] = useState<OEmbedMetadata | null>(
    isFresh(cachedMem ?? null) ? cachedMem! : null
  );

  useEffect(() => {
    const existing = memoryCache.get(reel.id);
    if (isFresh(existing ?? null)) {
      setEnriched(existing!);
      return;
    }

    if (!shouldFetch) return;

    let cancelled = false;
    const storageKey = getOEmbedStorageKey(reel.id);

    (async () => {
      const stored = await getJSON<OEmbedMetadata>(storageKey);
      if (isFresh(stored)) {
        memoryCache.set(reel.id, stored);
        if (!cancelled) setEnriched(stored);
        return;
      }

      if (isOffline || inFlight.has(reel.id)) return;
      inFlight.add(reel.id);

      try {
        const endpoint = `https://www.youtube.com/oembed?url=${encodeURIComponent(
          getYouTubeWatchUrl(reel.id)
        )}&format=json`;
        const response = await fetch(endpoint);
        if (!response.ok) return;

        const data = (await response.json()) as OEmbedApiResponse;
        if (
          typeof data.title !== 'string' ||
          typeof data.author_name !== 'string' ||
          typeof data.thumbnail_url !== 'string'
        ) {
          return;
        }

        const entry: OEmbedMetadata = {
          title: data.title,
          author: data.author_name,
          thumbnailUrl: data.thumbnail_url,
          fetchedAt: Date.now(),
        };
        memoryCache.set(reel.id, entry);
        await setJSON(storageKey, entry);
        if (!cancelled) setEnriched(entry);
      } catch {
        // Silent fallback to local catalog metadata
      } finally {
        inFlight.delete(reel.id);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [reel.id, shouldFetch, isOffline]);

  return {
    title: enriched?.title ?? reel.title,
    author: enriched?.author ?? reel.author,
    thumbnailUrl: enriched?.thumbnailUrl ?? reel.thumbnailUrl,
  };
}
