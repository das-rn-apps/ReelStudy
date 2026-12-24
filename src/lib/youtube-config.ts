export const YOUTUBE_SEARCH_REGION_CODE = 'IN';
export const YOUTUBE_SEARCH_LANGUAGE = 'en';
export const YOUTUBE_SEARCH_MAX_RESULTS = 50;
export const YOUTUBE_DAILY_CALL_CEILING = 90;
export const YOUTUBE_QUOTA_TIMEZONE = 'America/Los_Angeles';

export const CACHE_TTL_EXAM_MS = 6 * 60 * 60 * 1000; // 6 hours
export const CACHE_TTL_ALL_MS = 12 * 60 * 60 * 1000; // 12 hours

export function getCacheTtlMs(filterId: string): number {
  return filterId === 'all' ? CACHE_TTL_ALL_MS : CACHE_TTL_EXAM_MS;
}

/**
 * Returns YYYY-MM-DD in Pacific Time (America/Los_Angeles), matching Google's
 * midnight PT YouTube Data API quota reset.
 */
export function getPacificDayKey(date: Date = new Date()): string {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: YOUTUBE_QUOTA_TIMEZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(date);
    const year = parts.find((p) => p.type === 'year')?.value;
    const month = parts.find((p) => p.type === 'month')?.value;
    const day = parts.find((p) => p.type === 'day')?.value;
    if (year && month && day) {
      return `${year}-${month}-${day}`;
    }
  } catch {
    // Fall back to en-CA locale formatting if formatToParts is unavailable
  }
  return date.toLocaleDateString('en-CA', {
    timeZone: YOUTUBE_QUOTA_TIMEZONE,
  });
}
