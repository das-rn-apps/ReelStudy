import React, { useMemo } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ReelFeed } from '@/components/reel-feed';
import { useStudyReelsContext } from '@/context/study-reels-context';
import { useApiFeed } from '@/hooks/use-api-feed';
import { getYouTubeThumbnailUrl, isSubject, StudyReel } from '@/types/video';

export default function FilteredFeedScreen() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{
    subject?: string;
    source?: string;
    startId?: string;
  }>();
  const { bookmarks, savedReelsMeta, selectedExamFilter } =
    useStudyReelsContext();

  const isSavedMode = params.source === 'saved';
  const subjectParam = isSubject(params.subject) ? params.subject : undefined;

  // API feed runs only when not in Saved mode
  const apiFeed = useApiFeed(selectedExamFilter, subjectParam, !isSavedMode);

  const savedVideos = useMemo<StudyReel[]>(() => {
    if (!isSavedMode) return [];
    return bookmarks.map(
      (id) =>
        savedReelsMeta[id] ?? {
          id,
          title: id,
          author: 'YouTube',
          subject: 'General',
          filterId: 'saved',
          thumbnailUrl: getYouTubeThumbnailUrl(id),
        }
    );
  }, [isSavedMode, bookmarks, savedReelsMeta]);

  const videos = isSavedMode ? savedVideos : apiFeed.videos;
  const headerTitle = isSavedMode
    ? 'Saved Reels'
    : subjectParam
      ? `${selectedExamFilter.label} · ${subjectParam}`
      : selectedExamFilter.label;

  const initialIndex = useMemo(() => {
    if (!params.startId) return 0;
    const found = videos.findIndex((reel) => reel.id === params.startId);
    return found >= 0 ? found : 0;
  }, [params.startId, videos]);

  return (
    <>
      <StatusBar style="light" />
      <ReelFeed
        videos={videos}
        loading={isSavedMode ? false : apiFeed.loading}
        error={isSavedMode ? null : apiFeed.error}
        fromCache={isSavedMode ? false : apiFeed.fromCache}
        cacheAgeMs={isSavedMode ? null : apiFeed.cacheAgeMs}
        quotaReached={isSavedMode ? false : apiFeed.quotaReached}
        feedKey={isSavedMode ? 'saved' : apiFeed.feedKey}
        onRetry={isSavedMode ? undefined : apiFeed.retry}
        initialIndex={initialIndex}
        headerTitle={headerTitle}
        showBackButton
        overlayBottomInset={insets.bottom}
        emptyTitle={isSavedMode ? 'No saved reels' : 'No reels found for this filter'}
        emptyMessage={
          isSavedMode
            ? 'Bookmark reels from the feed to watch them here.'
            : 'Try another Class/Exam or subject.'
        }
      />
    </>
  );
}
