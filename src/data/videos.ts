import {
  getYouTubeThumbnailUrl,
  StudyReel,
  SUBJECTS,
  Subject,
} from '@/types/video';

/**
 * Curated local catalog of 28 educational YouTube reels.
 * Every video ID was verified against YouTube oEmbed (HTTP 200) at build time.
 * See AGENTS.md before adding or editing entries.
 */
export const STUDY_REELS: StudyReel[] = [
  // Coding (4) — short 2–3 min primers placed first for snappy reel feel
  {
    id: 'Tn6-PIqc4UM',
    title: 'React in 100 Seconds',
    author: 'Fireship',
    subject: 'Coding',
    durationLabel: '3 min',
    thumbnailUrl: getYouTubeThumbnailUrl('Tn6-PIqc4UM'),
  },
  {
    id: 'x7X9w_GIm1s',
    title: 'Python in 100 Seconds',
    author: 'Fireship',
    subject: 'Coding',
    durationLabel: '2 min',
    thumbnailUrl: getYouTubeThumbnailUrl('x7X9w_GIm1s'),
  },
  {
    id: 'DHjqpvDnNGE',
    title: 'JavaScript in 100 Seconds',
    author: 'Fireship',
    subject: 'Coding',
    durationLabel: '2 min',
    thumbnailUrl: getYouTubeThumbnailUrl('DHjqpvDnNGE'),
  },
  {
    id: 'ok-plXXHlWw',
    title: 'HTML in 100 Seconds',
    author: 'Fireship',
    subject: 'Coding',
    durationLabel: '3 min',
    thumbnailUrl: getYouTubeThumbnailUrl('ok-plXXHlWw'),
  },

  // Exam Prep (3)
  {
    id: 'TjPFZaMe2yw',
    title: '3 tips on how to study effectively',
    author: 'TED-Ed',
    subject: 'Exam Prep',
    durationLabel: '5 min',
    thumbnailUrl: getYouTubeThumbnailUrl('TjPFZaMe2yw'),
  },
  {
    id: 'p60rN9JEapg',
    title: 'The 9 BEST Scientific Study Tips',
    author: 'AsapSCIENCE',
    subject: 'Exam Prep',
    durationLabel: '10 min',
    thumbnailUrl: getYouTubeThumbnailUrl('p60rN9JEapg'),
  },
  {
    id: 'ukLnPbIffxE',
    title: 'How to study for exams - Evidence-based revision tips',
    author: 'Ali Abdaal',
    subject: 'Exam Prep',
    durationLabel: '15 min',
    thumbnailUrl: getYouTubeThumbnailUrl('ukLnPbIffxE'),
  },

  // Math (4)
  {
    id: 'sULa9Lc4pck',
    title: 'Triangle of Power',
    author: '3Blue1Brown',
    subject: 'Math',
    durationLabel: '8 min',
    thumbnailUrl: getYouTubeThumbnailUrl('sULa9Lc4pck'),
  },
  {
    id: 'fNk_zzaMoSs',
    title: 'Vectors | Chapter 1, Essence of linear algebra',
    author: '3Blue1Brown',
    subject: 'Math',
    durationLabel: '10 min',
    thumbnailUrl: getYouTubeThumbnailUrl('fNk_zzaMoSs'),
  },
  {
    id: 'BRRolKTlF6Q',
    title: 'Problems with Zero - Numberphile',
    author: 'Numberphile',
    subject: 'Math',
    durationLabel: '13 min',
    thumbnailUrl: getYouTubeThumbnailUrl('BRRolKTlF6Q'),
  },
  {
    id: 'WUvTyaaNkzM',
    title: 'The essence of calculus',
    author: '3Blue1Brown',
    subject: 'Math',
    durationLabel: '17 min',
    thumbnailUrl: getYouTubeThumbnailUrl('WUvTyaaNkzM'),
  },

  // Physics (4)
  {
    id: 'ZM8ECpBuQYE',
    title: 'Motion in a Straight Line: Crash Course Physics #1',
    author: 'CrashCourse',
    subject: 'Physics',
    durationLabel: '11 min',
    thumbnailUrl: getYouTubeThumbnailUrl('ZM8ECpBuQYE'),
  },
  {
    id: 'kKKM8Y-u7ds',
    title: "Newton's Laws: Crash Course Physics #5",
    author: 'CrashCourse',
    subject: 'Physics',
    durationLabel: '11 min',
    thumbnailUrl: getYouTubeThumbnailUrl('kKKM8Y-u7ds'),
  },
  {
    id: 'pTn6Ewhb27k',
    title: 'Why No One Has Measured The Speed Of Light',
    author: 'Veritasium',
    subject: 'Physics',
    durationLabel: '14 min',
    thumbnailUrl: getYouTubeThumbnailUrl('pTn6Ewhb27k'),
  },
  {
    id: 'bHIhgxav9LY',
    title: 'The Biggest Misconception About Electricity',
    author: 'Veritasium',
    subject: 'Physics',
    durationLabel: '19 min',
    thumbnailUrl: getYouTubeThumbnailUrl('bHIhgxav9LY'),
  },

  // Chemistry (3)
  {
    id: 'rz4Dd1I_fX0',
    title: 'The Periodic Table Song (2018 Update!) | SCIENCE SONGS',
    author: 'AsapSCIENCE',
    subject: 'Chemistry',
    durationLabel: '3 min',
    thumbnailUrl: getYouTubeThumbnailUrl('rz4Dd1I_fX0'),
  },
  {
    id: 'QXT4OVM4vXI',
    title: 'Atomic Hook-Ups - Types of Chemical Bonds: Crash Course Chemistry #22',
    author: 'CrashCourse',
    subject: 'Chemistry',
    durationLabel: '9 min',
    thumbnailUrl: getYouTubeThumbnailUrl('QXT4OVM4vXI'),
  },
  {
    id: 'FSyAehMdpyI',
    title: 'The Nucleus: Crash Course Chemistry #1',
    author: 'CrashCourse',
    subject: 'Chemistry',
    durationLabel: '10 min',
    thumbnailUrl: getYouTubeThumbnailUrl('FSyAehMdpyI'),
  },

  // Biology (4)
  {
    id: '8IlzKri08kk',
    title: 'Introduction to Cells: The Grand Cell Tour',
    author: 'Amoeba Sisters',
    subject: 'Biology',
    durationLabel: '5 min',
    thumbnailUrl: getYouTubeThumbnailUrl('8IlzKri08kk'),
  },
  {
    id: 'zwibgNGe4aY',
    title: 'What is DNA and How Does it Work?',
    author: 'Stated Clearly',
    subject: 'Biology',
    durationLabel: '5 min',
    thumbnailUrl: getYouTubeThumbnailUrl('zwibgNGe4aY'),
  },
  {
    id: 'URUJD5NEXC8',
    title: 'Biology: Cell Structure I Nucleus Medical Media',
    author: 'Nucleus Medical Media',
    subject: 'Biology',
    durationLabel: '7 min',
    thumbnailUrl: getYouTubeThumbnailUrl('URUJD5NEXC8'),
  },
  {
    id: '8m6hHRlKwxY',
    title: 'DNA, Chromosomes, Genes, and Traits: An Intro to Heredity',
    author: 'Amoeba Sisters',
    subject: 'Biology',
    durationLabel: '8 min',
    thumbnailUrl: getYouTubeThumbnailUrl('8m6hHRlKwxY'),
  },

  // History (3)
  {
    id: 'Yocja_N5s1I',
    title: 'The Agricultural Revolution: Crash Course World History #1',
    author: 'CrashCourse',
    subject: 'History',
    durationLabel: '11 min',
    thumbnailUrl: getYouTubeThumbnailUrl('Yocja_N5s1I'),
  },
  {
    id: 'sohXPx_XZ6Y',
    title: 'Mesopotamia: Crash Course World History #3',
    author: 'CrashCourse',
    subject: 'History',
    durationLabel: '12 min',
    thumbnailUrl: getYouTubeThumbnailUrl('sohXPx_XZ6Y'),
  },
  {
    id: '6E9WU9TGrec',
    title: 'The Black Legend, Native Americans, and Spaniards: Crash Course US History #1',
    author: 'CrashCourse',
    subject: 'History',
    durationLabel: '11 min',
    thumbnailUrl: getYouTubeThumbnailUrl('6E9WU9TGrec'),
  },

  // English (3)
  {
    id: 'H14bBuluwB8',
    title: 'Grit: The Power of Passion and Perseverance | Angela Lee Duckworth | TED',
    author: 'TED',
    subject: 'English',
    durationLabel: '6 min',
    thumbnailUrl: getYouTubeThumbnailUrl('H14bBuluwB8'),
  },
  {
    id: 'eIho2S0ZahI',
    title: 'How to Speak So That People Want to Listen | Julian Treasure | TED',
    author: 'TED',
    subject: 'English',
    durationLabel: '10 min',
    thumbnailUrl: getYouTubeThumbnailUrl('eIho2S0ZahI'),
  },
  {
    id: 'R1vskiVDwl4',
    title: 'Celeste Headlee: 10 ways to have a better conversation | TED',
    author: 'TED',
    subject: 'English',
    durationLabel: '12 min',
    thumbnailUrl: getYouTubeThumbnailUrl('R1vskiVDwl4'),
  },
];

export function getReelsBySubject(subject: Subject): StudyReel[] {
  return STUDY_REELS.filter((reel) => reel.subject === subject);
}

export function getSubjectCounts(): { subject: Subject; count: number }[] {
  const counts = new Map<Subject, number>();
  for (const subject of SUBJECTS) {
    counts.set(subject, 0);
  }
  for (const reel of STUDY_REELS) {
    counts.set(reel.subject, (counts.get(reel.subject) ?? 0) + 1);
  }
  return SUBJECTS.map((subject) => ({
    subject,
    count: counts.get(subject) ?? 0,
  }));
}
