import { useStudyReelsContext } from '@/context/study-reels-context';

export function useBookmarks() {
  const { bookmarks, bookmarkedSet, toggleBookmark } = useStudyReelsContext();
  return { bookmarks, bookmarkedSet, toggleBookmark };
}
