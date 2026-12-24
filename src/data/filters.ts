import { ExamFilter } from '@/types/video';

export const EXAM_FILTERS: readonly ExamFilter[] = [
  { id: 'all', label: 'All', query: '', videoCategoryId: '27' },
  { id: 'class9', label: 'Class 9', query: 'class 9', videoCategoryId: '27' },
  { id: 'class10', label: 'Class 10', query: 'class 10', videoCategoryId: '27' },
  { id: 'class11', label: 'Class 11', query: 'class 11', videoCategoryId: '27' },
  { id: 'class12', label: 'Class 12', query: 'class 12', videoCategoryId: '27' },
  { id: 'jee', label: 'JEE', query: 'JEE', videoCategoryId: '27' },
  { id: 'neet', label: 'NEET', query: 'NEET', videoCategoryId: '27' },
  { id: 'upsc', label: 'UPSC', query: 'UPSC', videoCategoryId: '27' },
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

export const DEFAULT_EXAM_FILTER: ExamFilter = EXAM_FILTERS[0];

export function getExamFilterById(id: string | undefined): ExamFilter {
  if (!id) return DEFAULT_EXAM_FILTER;
  return EXAM_FILTERS.find((filter) => filter.id === id) ?? DEFAULT_EXAM_FILTER;
}
