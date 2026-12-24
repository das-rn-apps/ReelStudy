import {
  YOUTUBE_SEARCH_LANGUAGE,
  YOUTUBE_SEARCH_MAX_RESULTS,
  YOUTUBE_SEARCH_REGION_CODE,
} from '@/lib/youtube-config';
import {
  ApiFeedError,
  getYouTubeThumbnailUrl,
  StudyReel,
  Subject,
} from '@/types/video';

interface YouTubeSearchErrorPayload {
  error?: {
    code?: number;
    message?: string;
    errors?: Array<{ reason?: string; message?: string }>;
  };
}

interface YouTubeSearchItem {
  id?: {
    videoId?: string;
  };
  snippet?: {
    title?: string;
    channelTitle?: string;
  };
}

interface YouTubeSearchResponse {
  items?: YouTubeSearchItem[];
}

const HTML_ENTITIES: Record<string, string> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
  '&apos;': "'",
  '&nbsp;': ' ',
};

export const STUDY_CONTENT_BLACKLIST: readonly string[] = [
  'motivation',
  'motivational',
  'vlog',
  'vlogs',
  'blog',
  'lifestyle',
  'day in my life',
  'my day',
  'daily routine',
  'morning routine',
  'night routine',
  'grwm',
  'get ready',
  'prank',
  'challenge',
  'reaction',
  'unboxing',
  'story time',
  'travel',
  'food',
  'fashion',
  'makeup',
  'beauty',
  'comedy',
  'funny',
  'status',
  'attitude',
  'love',
  'relationship',
  'family',
  'wedding',
  'festival',
  'celebration',
  'holiday',
  'vacation',
  'trip',
  'shopping',
  'haul',
  'diary',
  'daily vlog',
  'hack',
  'hacks',
  'study hack',
  'study hacks',
  'tips',
  'tricks',
  'study tips',
  'smart study',
  'timetable',
  'planner',
  'aesthetic',
  'study with me',
  'notes',
  'stationery',
  'desk setup',
  'productivity',
  'how to study',
  'shortcut',
  'shortcuts',
  'shorts',
  '#shorts',
  '#study',
  '#motivation',
  'exam motivation',
  'board exam motivation',
  'groupexa',
  'gronexa',
] as const;

export function decodeHtmlEntities(input: string): string {
  return input.replace(
    /&(?:amp|lt|gt|quot|#39|apos|nbsp);/g,
    (entity) => HTML_ENTITIES[entity] ?? entity
  );
}

/**
 * Rejects non-academic content (vlogs, motivation, hacks, tips, shorts, etc.)
 * and entries missing title or channelTitle before caching.
 */
export function isStudyContent(
  reel: Pick<StudyReel, 'title' | 'author'>
): boolean {
  const title = reel.title.trim().toLowerCase();
  const channelTitle = reel.author.trim().toLowerCase();

  if (!title || !channelTitle) {
    return false;
  }

  for (const term of STUDY_CONTENT_BLACKLIST) {
    if (title.includes(term) || channelTitle.includes(term)) {
      return false;
    }
  }

  return true;
}

export function getYouTubeApiKey(): string | null {
  const key = process.env.EXPO_PUBLIC_YOUTUBE_API_KEY?.trim();
  return key && key.length > 0 ? key : null;
}

export interface FetchSearchReelsOptions {
  query: string;
  filterId: string;
  subject?: Subject;
  videoCategoryId?: string;
  signal?: AbortSignal;
}

export type FetchSearchReelsResult =
  | { ok: true; items: StudyReel[] }
  | { ok: false; error: ApiFeedError };

function extractErrorReasons(payload: YouTubeSearchErrorPayload | null): string[] {
  const entries = payload?.error?.errors;
  if (!Array.isArray(entries)) return [];
  return entries
    .map((entry) => entry?.reason)
    .filter((reason): reason is string => typeof reason === 'string');
}

function classifyHttpError(
  status: number,
  payload: YouTubeSearchErrorPayload | null
): ApiFeedError {
  const reasons = extractErrorReasons(payload);

  if (status === 429) {
    return {
      kind: 'rate_limited',
      status: 429,
      message: 'YouTube is rate-limiting requests — try again in a few minutes.',
    };
  }

  if (status === 403) {
    if (
      reasons.includes('quotaExceeded') ||
      reasons.includes('dailyLimitExceeded')
    ) {
      return {
        kind: 'quota_exceeded',
        status: 403,
        message: 'Daily quota reached — showing cached reels.',
      };
    }

    if (
      reasons.includes('keyInvalid') ||
      reasons.includes('accessNotConfigured')
    ) {
      return {
        kind: 'key_invalid',
        status: 403,
        message:
          'API key not configured or invalid. Check EXPO_PUBLIC_YOUTUBE_API_KEY in .env and README instructions.',
      };
    }

    // Do NOT latch quotaReached on generic 403 (e.g. IP/OEM/referrer restrictions)
    return {
      kind: 'http',
      status: 403,
      message:
        payload?.error?.message ||
        'YouTube rejected the request (HTTP 403). Check key restrictions and try again.',
    };
  }

  if (status === 400 && reasons.includes('keyInvalid')) {
    return {
      kind: 'key_invalid',
      status: 400,
      message:
        'API key not configured or invalid. Check EXPO_PUBLIC_YOUTUBE_API_KEY in .env and README instructions.',
    };
  }

  return {
    kind: 'http',
    status,
    message: `Could not load reels from YouTube (HTTP ${status}).`,
  };
}

/**
 * Calls YouTube Data API v3 search.list ONLY (no videos.list, no channels.list,
 * no pagination). Filters out non-study results via isStudyContent before returning.
 */
export async function fetchSearchReels({
  query,
  filterId,
  subject,
  videoCategoryId,
  signal,
}: FetchSearchReelsOptions): Promise<FetchSearchReelsResult> {
  const apiKey = getYouTubeApiKey();
  if (!apiKey) {
    return {
      ok: false,
      error: {
        kind: 'missing_key',
        message:
          'YouTube API key not configured. Add EXPO_PUBLIC_YOUTUBE_API_KEY to .env and restart Expo with: npx expo start -c',
      },
    };
  }

  const queryEntries: Array<[string, string]> = [
    ['part', 'snippet'],
    ['type', 'video'],
    ['q', query],
    ['maxResults', String(YOUTUBE_SEARCH_MAX_RESULTS)],
    ['order', 'relevance'],
    ['videoDuration', 'short'],
    ['videoEmbeddable', 'true'],
    ['safeSearch', 'moderate'],
    ['regionCode', YOUTUBE_SEARCH_REGION_CODE],
    ['relevanceLanguage', YOUTUBE_SEARCH_LANGUAGE],
    ['key', apiKey],
  ];

  if (videoCategoryId) {
    queryEntries.push(['videoCategoryId', videoCategoryId]);
  }

  const queryString = queryEntries
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
    .join('&');

  const url = `https://www.googleapis.com/youtube/v3/search?${queryString}`;

  let response: Response;
  try {
    response = await fetch(url, { signal });
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      return {
        ok: false,
        error: { kind: 'aborted', message: 'Request cancelled.' },
      };
    }
    return {
      ok: false,
      error: {
        kind: 'network',
        message: 'Connect to internet to load reels',
      },
    };
  }

  if (!response.ok) {
    let payload: YouTubeSearchErrorPayload | null = null;
    try {
      payload = (await response.json()) as YouTubeSearchErrorPayload;
    } catch {
      payload = null;
    }
    return { ok: false, error: classifyHttpError(response.status, payload) };
  }

  let data: YouTubeSearchResponse;
  try {
    data = (await response.json()) as YouTubeSearchResponse;
  } catch {
    return {
      ok: false,
      error: {
        kind: 'http',
        status: response.status,
        message: 'Received an invalid response from YouTube.',
      },
    };
  }

  const seen = new Set<string>();
  const items: StudyReel[] = [];
  const rawItems = Array.isArray(data.items) ? data.items : [];

  for (const item of rawItems) {
    const videoId = item.id?.videoId;
    if (typeof videoId !== 'string' || videoId.length === 0 || seen.has(videoId)) {
      continue;
    }
    seen.add(videoId);

    const title = decodeHtmlEntities(item.snippet?.title ?? '').trim();
    const author = decodeHtmlEntities(item.snippet?.channelTitle ?? '').trim();

    const reel: StudyReel = {
      id: videoId,
      title,
      author,
      subject: subject ?? 'General',
      filterId,
      thumbnailUrl: getYouTubeThumbnailUrl(videoId),
    };

    if (!isStudyContent(reel)) {
      continue;
    }

    items.push(reel);
  }

  return { ok: true, items };
}
