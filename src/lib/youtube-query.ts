import { ExamFilter, Subject } from '@/types/video';

const MAX_QUERY_LENGTH = 200;

export const NEGATIVE_QUERY_TERMS: readonly string[] = [
  '-motivation',
  '-motivational',
  '-vlog',
  '-vlogs',
  '-blog',
  '-lifestyle',
  '-routine',
  '-"day in my life"',
  '-"my day"',
  '-prank',
  '-challenge',
  '-reaction',
  '-unboxing',
  '-"story time"',
  '-travel',
  '-fashion',
  '-makeup',
  '-beauty',
  '-comedy',
  '-funny',
  '-status',
  '-attitude',
  '-love',
  '-relationship',
  '-wedding',
  '-festival',
  '-celebration',
  '-holiday',
  '-vacation',
  '-trip',
  '-shopping',
  '-haul',
  '-grwm',
] as const;

export function buildSearchQuery(
  examFilter: ExamFilter,
  subject?: Subject
): string {
  const base = (
    subject ? `${examFilter.query} ${subject}` : examFilter.query
  )
    .trim()
    .replace(/\s+/g, ' ');

  let result = base.slice(0, MAX_QUERY_LENGTH).trim();

  // Append priority negative keywords in order, trimming the tail cleanly at token boundaries
  for (const term of NEGATIVE_QUERY_TERMS) {
    const candidate = `${result} ${term}`;
    if (candidate.length > MAX_QUERY_LENGTH) {
      break;
    }
    result = candidate;
  }

  return result;
}

export function getSubjectCacheKey(subject?: Subject): string {
  if (!subject) return 'all';
  return subject.toLowerCase().replace(/\s+/g, '-');
}
