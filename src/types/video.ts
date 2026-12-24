export const SUBJECTS = [
  'Math',
  'Physics',
  'Chemistry',
  'Biology',
  'Science',
  'EVS',
  'English',
  'Hindi',
  'History',
  'Geography',
  'Polity',
  'Economics',
  'Computer',
  'Coding',
  'GK',
  'Reasoning',
  'Exam Prep',
] as const;

export type Subject = (typeof SUBJECTS)[number];

export interface ExamFilter {
  id: string;
  label: string;
  query: string;
  videoCategoryId?: string;
}

export interface TopicFilter {
  id: string;
  label: string;
  query: string;
}

export type ContentLanguage = 'both' | 'hindi' | 'english';

export type BlockReason = 'not_interested' | 'embed_error';

export interface BlockedVideoEntry {
  reason: BlockReason;
  at: number;
}

export interface StudyReel {
  /** 11-character YouTube video ID */
  id: string;
  title: string;
  author: string;
  subject: Subject | 'General';
  filterId: string;
  durationLabel?: string;
  thumbnailUrl: string;
  /** Mapped from snippet.description for matching/ranking only; never cached or rendered */
  description?: string;
}

export interface WatchHistoryEntry {
  id: string;
  watchedAt: number;
}

export interface HistoryMetaEntry extends StudyReel {
  watchedAt: number;
}

export interface AppSettings {
  autoplayNext: boolean;
  mutedStart: boolean;
  darkMode: boolean;
  contentLanguage: ContentLanguage;
}

export interface OEmbedMetadata {
  title: string;
  author: string;
  thumbnailUrl: string;
  fetchedAt: number;
}

export interface ApiFeedCacheEntry {
  fetchedAt: number;
  items: StudyReel[];
}

export type ApiFeedErrorKind =
  | 'missing_key'
  | 'key_invalid'
  | 'quota_exceeded'
  | 'rate_limited'
  | 'network'
  | 'http'
  | 'aborted';

export interface ApiFeedError {
  kind: ApiFeedErrorKind;
  status?: number;
  message: string;
}

export const DEFAULT_SETTINGS: AppSettings = {
  autoplayNext: true,
  mutedStart: false,
  darkMode: true,
  contentLanguage: 'both',
};

export function isSubject(value: string | undefined): value is Subject {
  return value !== undefined && (SUBJECTS as readonly string[]).includes(value);
}

export function getYouTubeWatchUrl(videoId: string): string {
  return `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`;
}

export function getYouTubeThumbnailUrl(videoId: string): string {
  return `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`;
}
