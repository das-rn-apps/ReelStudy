import { ExamFilter, TopicFilter } from '@/types/video';

export const EXAM_FILTERS: readonly ExamFilter[] = [
  { id: 'all', label: 'All', query: '', videoCategoryId: '27' },
  { id: 'class1', label: 'Class 1', query: 'class 1', videoCategoryId: '27' },
  { id: 'class2', label: 'Class 2', query: 'class 2', videoCategoryId: '27' },
  { id: 'class3', label: 'Class 3', query: 'class 3', videoCategoryId: '27' },
  { id: 'class4', label: 'Class 4', query: 'class 4', videoCategoryId: '27' },
  { id: 'class5', label: 'Class 5', query: 'class 5', videoCategoryId: '27' },
  { id: 'class6', label: 'Class 6', query: 'class 6', videoCategoryId: '27' },
  { id: 'class7', label: 'Class 7', query: 'class 7', videoCategoryId: '27' },
  { id: 'class8', label: 'Class 8', query: 'class 8', videoCategoryId: '27' },
  { id: 'class9', label: 'Class 9', query: 'class 9', videoCategoryId: '27' },
  { id: 'class10', label: 'Class 10', query: 'class 10', videoCategoryId: '27' },
  { id: 'class11', label: 'Class 11', query: 'class 11', videoCategoryId: '27' },
  { id: 'class12', label: 'Class 12', query: 'class 12', videoCategoryId: '27' },
  { id: 'jee', label: 'JEE', query: 'JEE', videoCategoryId: '27' },
  { id: 'neet', label: 'NEET', query: 'NEET', videoCategoryId: '27' },
  { id: 'upsc', label: 'UPSC', query: 'UPSC', videoCategoryId: '27' },
  { id: 'cuet', label: 'CUET', query: 'CUET', videoCategoryId: '27' },
  {
    id: 'coding',
    label: 'Coding',
    query: 'programming coding',
    videoCategoryId: '27',
  },
  {
    id: 'english',
    label: 'English',
    query: 'english grammar',
    videoCategoryId: '27',
  },
] as const;

export const TOPIC_FILTERS: readonly TopicFilter[] = [
  { id: 'oneshot', label: 'One Shot', query: 'one shot full chapter' },
  { id: 'revision', label: 'Revision', query: 'quick revision summary' },
  { id: 'ncert', label: 'NCERT', query: 'NCERT chapter explanation' },
  { id: 'pyq', label: 'PYQ', query: 'previous year questions PYQ' },
  { id: 'formula', label: 'Formula', query: 'formula derivation important' },
  { id: 'doubt', label: 'Doubt Solving', query: 'doubt solving numericals' },
  { id: 'mcq', label: 'MCQ', query: 'MCQ questions answers' },
  { id: 'numerical', label: 'Numericals', query: 'numericals problems solutions' },
] as const;

export const DEFAULT_EXAM_FILTER: ExamFilter = EXAM_FILTERS[0];

export function getExamFilterById(id: string | undefined): ExamFilter {
  if (!id) return DEFAULT_EXAM_FILTER;
  return EXAM_FILTERS.find((filter) => filter.id === id) ?? DEFAULT_EXAM_FILTER;
}

export function getTopicFilterById(id: string | undefined): TopicFilter | null {
  if (!id) return null;
  return TOPIC_FILTERS.find((topic) => topic.id === id) ?? null;
}
