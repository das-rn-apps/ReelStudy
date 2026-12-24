import { ExamFilter, Subject } from '@/types/video';

const MAX_QUERY_LENGTH = 200;

export const SUBJECT_QUERY_TERMS: Record<Subject, string> = {
  Math: 'maths mathematics algebra geometry',
  Physics: 'physics mechanics electricity optics',
  Chemistry: 'chemistry organic chemistry',
  Biology: 'biology botany zoology',
  Coding: 'programming coding python javascript',
  History: 'history ancient medieval modern',
  English: 'english grammar vocabulary',
  'Exam Prep': 'exam preparation previous year questions',
};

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

function getGenericTail(filterId: string): string {
  if (filterId === 'jee' || filterId === 'neet' || filterId === 'upsc') {
    return 'lecture problem solving explained';
  }
  if (filterId === 'coding' || filterId === 'english') {
    return 'tutorial explained';
  }
  return 'lecture tutorial explained';
}

function dedupeTokens(raw: string): string {
  const seen = new Set<string>();
  const tokens: string[] = [];
  for (const token of raw.trim().split(/\s+/)) {
    if (!token) continue;
    const key = token.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    tokens.push(token);
  }
  return tokens.join(' ');
}

export function buildSearchQuery(
  examFilter: ExamFilter,
  subject?: Subject
): string {
  const parts: string[] = [];
  if (examFilter.query.trim()) {
    parts.push(examFilter.query.trim());
  }
  if (subject) {
    parts.push(SUBJECT_QUERY_TERMS[subject]);
  }
  parts.push(getGenericTail(examFilter.id));

  let result = dedupeTokens(parts.join(' ')).slice(0, MAX_QUERY_LENGTH).trim();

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
