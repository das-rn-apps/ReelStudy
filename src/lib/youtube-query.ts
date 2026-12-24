import { ExamFilter, Subject } from '@/types/video';

const MAX_QUERY_LENGTH = 79;

export function buildSearchQuery(
  examFilter: ExamFilter,
  subject?: Subject
): string {
  const combined = subject
    ? `${examFilter.query} ${subject}`
    : examFilter.query;
  const normalized = combined.trim().replace(/\s+/g, ' ').toLowerCase();
  return normalized.length > MAX_QUERY_LENGTH
    ? normalized.slice(0, MAX_QUERY_LENGTH).trim()
    : normalized;
}

export function getSubjectCacheKey(subject?: Subject): string {
  if (!subject) return 'all';
  return subject.toLowerCase().replace(/\s+/g, '-');
}
