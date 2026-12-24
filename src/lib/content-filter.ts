import { ContentLanguage, ExamFilter, StudyReel, Subject } from '@/types/video';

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
  'exam motivation',
  'board exam motivation',
  'study motivation',
  'groupexa',
  'gronexa',
] as const;

const DISALLOWED_SCRIPT_REGEX =
  /[\u0B80-\u0BFF\u0C00-\u0C7F\u0C80-\u0CFF\u0D00-\u0D7F\u0A80-\u0AFF\u0A00-\u0A7F\u0B00-\u0B7F\u0980-\u09FF\u0600-\u06FF\u0E00-\u0E7F\u4E00-\u9FFF\u3040-\u30FF\uAC00-\uD7AF]/u;

const LATIN_LETTER_REGEX = /[A-Za-z]/;
const DEVANAGARI_REGEX = /[\u0900-\u097F]/u;

const CLASS_PATTERNS: Record<'class9' | 'class10' | 'class11' | 'class12', readonly RegExp[]> = {
  class9: [
    /\bclass\s*[-:]?\s*(9|ix|9th)\b/i,
    /\b9th\s*(class|grade|standard)\b/i,
    /\b(grade|std|standard)\s*9\b/i,
    /(कक्षा\s*[-:]?\s*(9|९|नवीं|9वीं))|(9वीं|नवीं)/u,
  ],
  class10: [
    /\bclass\s*[-:]?\s*(10|x|10th)\b/i,
    /\b10th\s*(class|grade|standard)\b/i,
    /\b(grade|std|standard)\s*10\b/i,
    /(कक्षा\s*[-:]?\s*(10|१०|दसवीं|10वीं))|(10वीं|दसवीं)/u,
  ],
  class11: [
    /\bclass\s*[-:]?\s*(11|xi|11th)\b/i,
    /\b11th\s*(class|grade|standard)\b/i,
    /\b(grade|std|standard)\s*11\b/i,
    /(कक्षा\s*[-:]?\s*(11|११|ग्यारहवीं|11वीं))|(11वीं|ग्यारहवीं)/u,
  ],
  class12: [
    /\bclass\s*[-:]?\s*(12|xii|12th)\b/i,
    /\b12th\s*(class|grade|standard)\b/i,
    /\b(grade|std|standard)\s*12\b/i,
    /(कक्षा\s*[-:]?\s*(12|१२|बारहवीं|12वीं))|(12वीं|बारहवीं)/u,
  ],
};

const EXAM_PATTERNS: Record<string, RegExp> = {
  jee: /\bjee\b|joint entrance/i,
  neet: /\bneet\b/i,
  upsc: /\bupsc\b|civil services/i,
  coding:
    /programming|coding|python|java|javascript|typescript|c\+\+|html|css|react|node|sql|algorithm|data structure|computer science|dsa|web development/i,
  english:
    /english|grammar|vocabulary|tense|parts of speech|essay|comprehension|literature|poem|prose|writing|spoken english|pronunciation/i,
};

const SUBJECT_PATTERNS: Record<Subject, RegExp> = {
  Math: /math|maths|mathematics|algebra|geometry|trigonometry|calculus|statistics|probability|arithmetic|mensuration|quadratic|polynomial|linear equation|number system|real number|triangle|quadrilateral|circle|surface area|matrix|matrices|determinant|vector|integration|differentiation|derivative|गणित|बीजगणित|ज्यामिति|त्रिकोणमिति/iu,
  Physics:
    /physics|भौतिकी|mechanics|motion|force|gravitation|electricity|magnetism|magnetic|optics|light|sound|thermodynamics|waves|current|resistance|lens|mirror|work and energy|kinetic energy|potential energy|kinematics|electrostatics|electromagnetic|induction|alternating current|semiconductor|nuclei|projectile|refraction|reflection/iu,
  Chemistry:
    /chemistry|रसायन|chemical|acid|base|salt|metal|non-metal|carbon|periodic table|atomic structure|bonding|mole|organic|inorganic|reaction|equation|electrochemistry|equilibrium|kinetics|redox|coordination compound|polymer|biomolecule|hydrocarbon|p-block|d-block|s-block|f-block|states of matter|atoms and molecules|alcohol|aldehyde|ketone|haloalkane|valency|isomer/iu,
  Biology:
    /biology|जीवविज्ञान|life processes|cell|tissue|photosynthesis|respiration|digestion|circulation|excretion|reproduction|heredity|evolution|genetics|ecosystem|botany|zoology|human physiology|control and coordination|neural|endocrine|hormone|biotechnology|microbe|biodiversity|diversity in living|anatomy|morphology|inheritance|ecology|dna|rna|chromosome|mitosis|meiosis|enzyme|immunity/iu,
  Coding:
    /coding|programming|python|java|javascript|typescript|c\+\+|html|css|react|node|sql|algorithm|data structure|computer science|dsa|web development|app development/iu,
  History:
    /history|इतिहास|ancient|medieval|modern|freedom struggle|revolt|mughal|mauryan|gupta|indus|civilization|empire|world war|revolution/iu,
  English:
    /english|अंग्रेज़ी|अंग्रेजी|grammar|vocabulary|tense|parts of speech|essay|comprehension|literature|poem|prose|writing|spoken english|pronunciation/iu,
  'Exam Prep':
    /exam|preparation|previous year|pyq|mock test|revision|one shot|marathon|crash course|strategy|syllabus|question paper/iu,
};

function getCombinedText(
  reel: Pick<StudyReel, 'title' | 'author' | 'description'>
): string {
  return `${reel.title} ${reel.author} ${reel.description ?? ''}`;
}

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

export function isLanguageAllowed(
  reel: Pick<StudyReel, 'title' | 'author' | 'description'>,
  contentLanguage: ContentLanguage
): boolean {
  const combined = getCombinedText(reel);

  if (DISALLOWED_SCRIPT_REGEX.test(combined)) {
    return false;
  }

  const hasLatin = LATIN_LETTER_REGEX.test(combined);
  const hasDevanagari = DEVANAGARI_REGEX.test(combined);

  if (contentLanguage === 'hindi') {
    return hasDevanagari;
  }

  if (contentLanguage === 'english') {
    if (DEVANAGARI_REGEX.test(reel.title)) {
      return false;
    }
    return hasLatin;
  }

  // 'both': allow Latin (English/Hinglish) and/or Devanagari (Hindi)
  return hasLatin || hasDevanagari;
}

export function matchesExamFilter(
  reel: Pick<StudyReel, 'title' | 'author' | 'description'>,
  examFilter: ExamFilter
): boolean {
  if (examFilter.id === 'all') {
    return true;
  }

  const combined = getCombinedText(reel);

  if (
    examFilter.id === 'class9' ||
    examFilter.id === 'class10' ||
    examFilter.id === 'class11' ||
    examFilter.id === 'class12'
  ) {
    const targetPatterns = CLASS_PATTERNS[examFilter.id];
    // Target class must match (accepts even if another class also appears alongside it)
    return targetPatterns.some((pattern) => pattern.test(combined));
  }

  const examPattern = EXAM_PATTERNS[examFilter.id];
  if (!examPattern) {
    return true;
  }

  return examPattern.test(combined);
}

export function matchesSubject(
  reel: Pick<StudyReel, 'title' | 'author' | 'description'>,
  subject: Subject
): boolean {
  const combined = getCombinedText(reel);
  return SUBJECT_PATTERNS[subject].test(combined);
}

export function isReelAllowed(
  reel: Pick<StudyReel, 'title' | 'author' | 'description'>,
  examFilter: ExamFilter,
  subject: Subject | undefined,
  contentLanguage: ContentLanguage
): boolean {
  if (!reel.title.trim() || !reel.author.trim()) {
    return false;
  }
  if (!isStudyContent(reel)) {
    return false;
  }
  if (!isLanguageAllowed(reel, contentLanguage)) {
    return false;
  }
  if (!matchesExamFilter(reel, examFilter)) {
    return false;
  }
  if (subject && !matchesSubject(reel, subject)) {
    return false;
  }
  return true;
}
