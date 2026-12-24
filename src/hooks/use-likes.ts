import { useStudyReelsContext } from '@/context/study-reels-context';

export function useLikes() {
  const { likes, likedSet, toggleLike, ensureLiked } = useStudyReelsContext();
  return { likes, likedSet, toggleLike, ensureLiked };
}
