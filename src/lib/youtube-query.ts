import { ExamFilter, Subject, TopicFilter } from '@/types/video';

const MAX_QUERY_LENGTH = 200;

export const SUBJECT_QUERY_TERMS: Record<Subject, string> = {
  Math: 'maths mathematics algebra geometry trigonometry',
  Physics: 'physics mechanics electricity optics',
  Chemistry: 'chemistry organic chemistry physical chemistry',
  Biology: 'biology botany zoology life processes',
  Science: 'science physics chemistry biology ncert science',
  EVS: 'EVS environmental studies science primary school',
  English: 'english grammar vocabulary comprehension',
  Hindi: 'hindi vyakaran grammar nibandh साहित्य',
  History: 'history ancient medieval modern',
  Geography: 'geography earth climate resources map',
  Polity: 'polity civics constitution parliament',
  Economics: 'economics economy demand supply gdp',
  Computer: 'computer fundamentals ms office internet networking',
  Coding: 'programming coding python javascript',
  GK: 'general knowledge current affairs static gk',
  Reasoning: 'reasoning logical reasoning puzzle series',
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

const PRIMARY_CLASS_IDS = new Set([
  'class1',
  'class2',
  'class3',
  'class4',
  'class5',
]);

function getGenericTail(filterId: string): string {
  if (PRIMARY_CLASS_IDS.has(filterId)) {
    return 'lesson explained';
  }
  if (
    filterId === 'jee' ||
    filterId === 'neet' ||
    filterId === 'upsc' ||
    filterId === 'cuet'
  ) {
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
  subject?: Subject,
  topic?: TopicFilter | null
): string {
  const parts: string[] = [];
  if (examFilter.query.trim()) {
    parts.push(examFilter.query.trim());
  }
  if (subject) {
    parts.push(SUBJECT_QUERY_TERMS[subject]);
  }
  if (topic?.query.trim()) {
    parts.push(topic.query.trim());
  }
  parts.push(getGenericTail(examFilter.id));

  let result = dedupeTokens(parts.join(' ')).slice(0, MAX_QUERY_LENGTH).trim();

  // Append priority negative keywords in order, stopping cleanly at token boundaries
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

export function getTopicCacheKey(topic?: TopicFilter | string | null): string {
  if (!topic) return 'none';
  const raw = typeof topic === 'string' ? topic : topic.id;
  const trimmed = raw.trim().toLowerCase().replace(/\s+/g, '-');
  return trimmed.length > 0 ? trimmed : 'none';
}
