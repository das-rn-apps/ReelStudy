import { useStudyReelsContext } from '@/context/study-reels-context';

export function useBookmarks() {
  const {
    bookmarks,
    bookmarkedSet,
    savedReelsMeta,
    toggleBookmark,
    refreshSavedMetaViaOEmbed,
  } = useStudyReelsContext();
  return {
    bookmarks,
    bookmarkedSet,
    savedReelsMeta,
    toggleBookmark,
    refreshSavedMetaViaOEmbed,
  };
}
