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

type ClassFilterId =
  | 'class1'
  | 'class2'
  | 'class3'
  | 'class4'
  | 'class5'
  | 'class6'
  | 'class7'
  | 'class8'
  | 'class9'
  | 'class10'
  | 'class11'
  | 'class12';

const CLASS_PATTERNS: Record<ClassFilterId, readonly RegExp[]> = {
  class1: [
    /\bclass\s*[-:]?\s*(1|i|1st)(?!\d)\b/i,
    /\b1st\s*(class|grade|standard)\b/i,
    /\b(grade|std|standard)\s*1(?!\d)\b/i,
    /(कक्षा\s*[-:]?\s*(?:1(?![\d\u0966-\u096F])|१(?![\d\u0966-\u096F])|पहली|1वीं))|(पहली|1वीं)/u,
  ],
  class2: [
    /\bclass\s*[-:]?\s*(2|ii|2nd)(?!\d)\b/i,
    /\b2nd\s*(class|grade|standard)\b/i,
    /\b(grade|std|standard)\s*2(?!\d)\b/i,
    /(कक्षा\s*[-:]?\s*(?:2(?![\d\u0966-\u096F])|२(?![\d\u0966-\u096F])|दूसरी|2वीं))|(दूसरी|2वीं)/u,
  ],
  class3: [
    /\bclass\s*[-:]?\s*(3|iii|3rd)(?!\d)\b/i,
    /\b3rd\s*(class|grade|standard)\b/i,
    /\b(grade|std|standard)\s*3(?!\d)\b/i,
    /(कक्षा\s*[-:]?\s*(?:3(?![\d\u0966-\u096F])|३(?![\d\u0966-\u096F])|तीसरी|3वीं))|(तीसरी|3वीं)/u,
  ],
  class4: [
    /\bclass\s*[-:]?\s*(4|iv|4th)(?!\d)\b/i,
    /\b4th\s*(class|grade|standard)\b/i,
    /\b(grade|std|standard)\s*4(?!\d)\b/i,
    /(कक्षा\s*[-:]?\s*(?:4(?![\d\u0966-\u096F])|४(?![\d\u0966-\u096F])|चौथी|4वीं))|(चौथी|4वीं)/u,
  ],
  class5: [
    /\bclass\s*[-:]?\s*(5|v|5th)(?!\d)\b/i,
    /\b5th\s*(class|grade|standard)\b/i,
    /\b(grade|std|standard)\s*5(?!\d)\b/i,
    /(कक्षा\s*[-:]?\s*(?:5(?![\d\u0966-\u096F])|५(?![\d\u0966-\u096F])|पांचवीं|पाँचवीं|5वीं))|(पांचवीं|पाँचवीं|5वीं)/u,
  ],
  class6: [
    /\bclass\s*[-:]?\s*(6|vi|6th)(?!\d)\b/i,
    /\b6th\s*(class|grade|standard)\b/i,
    /\b(grade|std|standard)\s*6(?!\d)\b/i,
    /(कक्षा\s*[-:]?\s*(?:6(?![\d\u0966-\u096F])|६(?![\d\u0966-\u096F])|छठी|6वीं))|(छठी|6वीं)/u,
  ],
  class7: [
    /\bclass\s*[-:]?\s*(7|vii|7th)(?!\d)\b/i,
    /\b7th\s*(class|grade|standard)\b/i,
    /\b(grade|std|standard)\s*7(?!\d)\b/i,
    /(कक्षा\s*[-:]?\s*(?:7(?![\d\u0966-\u096F])|७(?![\d\u0966-\u096F])|सातवीं|7वीं))|(सातवीं|7वीं)/u,
  ],
  class8: [
    /\bclass\s*[-:]?\s*(8|viii|8th)(?!\d)\b/i,
    /\b8th\s*(class|grade|standard)\b/i,
    /\b(grade|std|standard)\s*8(?!\d)\b/i,
    /(कक्षा\s*[-:]?\s*(?:8(?![\d\u0966-\u096F])|८(?![\d\u0966-\u096F])|आठवीं|8वीं))|(आठवीं|8वीं)/u,
  ],
  class9: [
    /\bclass\s*[-:]?\s*(9|ix|9th)(?!\d)\b/i,
    /\b9th\s*(class|grade|standard)\b/i,
    /\b(grade|std|standard)\s*9(?!\d)\b/i,
    /(कक्षा\s*[-:]?\s*(?:9(?![\d\u0966-\u096F])|९(?![\d\u0966-\u096F])|नवीं|9वीं))|(9वीं|नवीं)/u,
  ],
  class10: [
    /\bclass\s*[-:]?\s*(10|x|10th)(?!\d)\b/i,
    /\b10th\s*(class|grade|standard)\b/i,
    /\b(grade|std|standard)\s*10(?!\d)\b/i,
    /(कक्षा\s*[-:]?\s*(?:10(?![\d\u0966-\u096F])|१०(?![\d\u0966-\u096F])|दसवीं|10वीं))|(10वीं|दसवीं)/u,
  ],
  class11: [
    /\bclass\s*[-:]?\s*(11|xi|11th)(?!\d)\b/i,
    /\b11th\s*(class|grade|standard)\b/i,
    /\b(grade|std|standard)\s*11(?!\d)\b/i,
    /(कक्षा\s*[-:]?\s*(?:11(?![\d\u0966-\u096F])|११(?![\d\u0966-\u096F])|ग्यारहवीं|11वीं))|(11वीं|ग्यारहवीं)/u,
  ],
  class12: [
    /\bclass\s*[-:]?\s*(12|xii|12th)(?!\d)\b/i,
    /\b12th\s*(class|grade|standard)\b/i,
    /\b(grade|std|standard)\s*12(?!\d)\b/i,
    /(कक्षा\s*[-:]?\s*(?:12(?![\d\u0966-\u096F])|१२(?![\d\u0966-\u096F])|बारहवीं|12वीं))|(12वीं|बारहवीं)/u,
  ],
};

function isClassFilterId(id: string): id is ClassFilterId {
  return Object.prototype.hasOwnProperty.call(CLASS_PATTERNS, id);
}

const EXAM_PATTERNS: Record<string, RegExp> = {
  jee: /\bjee\b|joint entrance/i,
  neet: /\bneet\b/i,
  upsc: /\bupsc\b|civil services/i,
  cuet: /\bcuet\b|common university entrance test/i,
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
  Science:
    /science|विज्ञान|general science|ncert science|physics|chemistry|biology/iu,
  EVS:
    /evs|environmental studies|पर्यावरण|environment|our environment|plants|animals|family|food|water|air|shelter|travel|things around us/iu,
  English:
    /english|अंग्रेज़ी|अंग्रेजी|grammar|vocabulary|tense|parts of speech|essay|comprehension|literature|poem|prose|writing|spoken english|pronunciation/iu,
  Hindi:
    /hindi|हिंदी|हिन्दी|व्याकरण|grammar|निबंध|पत्र|साहित्य|कविता|गद्य|पद्य|संधि|समास|अलंकार|वर्ण|मात्रा/iu,
  History:
    /history|इतिहास|ancient|medieval|modern|freedom struggle|revolt|mughal|mauryan|gupta|indus|civilization|empire|world war|revolution/iu,
  Geography:
    /geography|भूगोल|earth|climate|monsoon|rivers|mountains|resources|agriculture|population|map/iu,
  Polity:
    /polity|civics|नागरिक शास्त्र|constitution|संविधान|parliament|judiciary|president|fundamental rights|democracy|government|panchayat|election/iu,
  Economics:
    /economics|अर्थशास्त्र|economy|demand|supply|gdp|inflation|banking|budget|money|market|national income/iu,
  Computer:
    /computer|कंप्यूटर|hardware|software|ms office|excel|word|powerpoint|internet|network|database|operating system|binary/iu,
  Coding:
    /coding|programming|python|java|javascript|typescript|c\+\+|html|css|react|node|sql|algorithm|data structure|computer science|dsa|web development|app development/iu,
  GK: /general knowledge|gk|सामान्य ज्ञान|current affairs|static gk|quiz|facts/iu,
  Reasoning:
    /reasoning|तर्कशक्ति|logical reasoning|puzzle|series|coding decoding|blood relation|direction|syllogism|analogy|classification|calendar|clock/iu,
  'Exam Prep':
    /exam|preparation|previous year|pyq|mock test|revision|one shot|marathon|crash course|strategy|syllabus|question paper/iu,
};

const ACADEMIC_TITLE_TERMS: readonly string[] = [
  'lecture',
  'explained',
  'tutorial',
  'chapter',
  'lesson',
  'one shot',
  'full chapter',
] as const;

const EDUCATION_CHANNEL_TERMS: readonly string[] = [
  'academy',
  'classes',
  'school',
  'education',
  'learn',
  'coaching',
  'study',
] as const;

const RANKED_EXAM_IDS = new Set(['jee', 'neet', 'upsc', 'cuet']);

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

  if (isClassFilterId(examFilter.id)) {
    const targetPatterns = CLASS_PATTERNS[examFilter.id];
    // Target class must match; accepts even if another class also appears alongside it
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

/**
 * Local relevance ranking heuristic applied after filtering/dedupe and before caching.
 * Never drops reels based on score; preserves original YouTube search order on ties.
 */
export function rankReels<
  T extends Pick<StudyReel, 'title' | 'author' | 'description'>,
>(reels: readonly T[], examFilter: ExamFilter, subject?: Subject): T[] {
  const scored = reels.map((reel, index) => {
    let score = 0;
    const titleLower = reel.title.toLowerCase();
    const channelLower = reel.author.toLowerCase();

    if (isClassFilterId(examFilter.id)) {
      if (CLASS_PATTERNS[examFilter.id].some((pattern) => pattern.test(reel.title))) {
        score += 3;
      }
    } else if (RANKED_EXAM_IDS.has(examFilter.id)) {
      const examPattern = EXAM_PATTERNS[examFilter.id];
      if (examPattern && examPattern.test(reel.title)) {
        score += 3;
      }
    }

    if (subject && matchesSubject(reel, subject)) {
      score += 2;
    }

    if (ACADEMIC_TITLE_TERMS.some((term) => titleLower.includes(term))) {
      score += 2;
    }

    if (EDUCATION_CHANNEL_TERMS.some((term) => channelLower.includes(term))) {
      score += 1;
    }

    if (titleLower.includes('#shorts') || titleLower.includes('shorts')) {
      score -= 2;
    }

    return { reel, score, index };
  });

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.index - b.index;
  });

  return scored.map((entry) => entry.reel);
}
