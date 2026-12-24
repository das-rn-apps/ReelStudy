import React, { useMemo, useRef } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ReelFeed } from '@/components/reel-feed';
import { useStudyReelsContext } from '@/context/study-reels-context';
import { useApiFeed } from '@/hooks/use-api-feed';
import { getYouTubeThumbnailUrl, isSubject, StudyReel } from '@/types/video';

function seededShuffle(items: StudyReel[], seed: number): StudyReel[] {
  const copy = [...items];
  let state = seed || 1;
  for (let i = copy.length - 1; i > 0; i--) {
    state = (state * 1664525 + 1013904223) >>> 0;
    const j = state % (i + 1);
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

export default function FilteredFeedScreen() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{
    subject?: string;
    source?: string;
    startId?: string;
    shuffle?: string;
  }>();
  const {
    bookmarks,
    savedReelsMeta,
    watchHistory,
    historyMeta,
    selectedExamFilter,
  } = useStudyReelsContext();

  const isSavedMode = params.source === 'saved';
  const isHistoryMode = params.source === 'history';
  const isLocalMode = isSavedMode || isHistoryMode;
  const isShuffleMode = params.shuffle === '1' && !isLocalMode;
  const subjectParam = isSubject(params.subject) ? params.subject : undefined;

  // Stable seed generated once per mount so likes/bookmarks never re-shuffle active feed
  const shuffleSeedRef = useRef<number>(Math.floor(Math.random() * 1_000_000) + 1);

  // API feed runs only when not in Saved/History mode (reuses existing cache when fresh)
  const apiFeed = useApiFeed(selectedExamFilter, subjectParam, !isLocalMode);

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

  const historyVideos = useMemo<StudyReel[]>(() => {
    if (!isHistoryMode) return [];
    return watchHistory.map((entry) => {
      const meta = historyMeta[entry.id];
      return (
        meta ?? {
          id: entry.id,
          title: entry.id,
          author: 'YouTube',
          subject: 'General',
          filterId: 'history',
          thumbnailUrl: getYouTubeThumbnailUrl(entry.id),
        }
      );
    });
  }, [isHistoryMode, watchHistory, historyMeta]);

  const videos = useMemo<StudyReel[]>(() => {
    if (isSavedMode) return savedVideos;
    if (isHistoryMode) return historyVideos;
    if (isShuffleMode && apiFeed.videos.length > 1) {
      return seededShuffle(apiFeed.videos, shuffleSeedRef.current);
    }
    return apiFeed.videos;
  }, [isSavedMode, isHistoryMode, isShuffleMode, savedVideos, historyVideos, apiFeed.videos]);

  const initialIndex = useMemo(() => {
    if (isShuffleMode || !params.startId) return 0;
    const found = videos.findIndex((reel) => reel.id === params.startId);
    return found >= 0 ? found : 0;
  }, [isShuffleMode, params.startId, videos]);

  const feedKey = isSavedMode
    ? 'saved'
    : isHistoryMode
      ? 'history'
      : isShuffleMode
        ? `${apiFeed.feedKey}:shuffle`
        : apiFeed.feedKey;

  const contextLabel = isLocalMode
    ? undefined
    : subjectParam
      ? `${selectedExamFilter.label} • ${subjectParam}`
      : selectedExamFilter.label;

  return (
    <>
      <StatusBar style="light" />
      <ReelFeed
        videos={videos}
        loading={isLocalMode ? false : apiFeed.loading}
        error={isLocalMode ? null : apiFeed.error}
        fromCache={isLocalMode ? false : apiFeed.fromCache}
        quotaReached={isLocalMode ? false : apiFeed.quotaReached}
        feedKey={feedKey}
        onRetry={isLocalMode ? undefined : apiFeed.retry}
        initialIndex={initialIndex}
        showBackButton
        overlayBottomInset={insets.bottom}
        contextLabel={contextLabel}
        emptyTitle={
          isSavedMode
            ? 'No saved reels'
            : isHistoryMode
              ? 'No watch history yet'
              : 'No reels found for this filter'
        }
        emptyMessage={
          isSavedMode
            ? 'Bookmark reels from the feed to watch them here.'
            : isHistoryMode
              ? 'Reels appear here once they start playing.'
              : 'Try another Class/Exam or subject.'
        }
      />
    </>
  );
}
