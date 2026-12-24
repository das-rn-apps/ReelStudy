import React, { useMemo, useRef } from 'react';
import { StyleSheet } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ReelFeed } from '@/components/reel-feed';
import { useStudyReelsContext } from '@/context/study-reels-context';
import { getTopicFilterById } from '@/data/filters';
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
  const router = useRouter();
  const params = useLocalSearchParams<{
    subject?: string;
    topic?: string;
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
    blockVideo,
  } = useStudyReelsContext();

  const isSavedMode = params.source === 'saved';
  const isHistoryMode = params.source === 'history';
  const isLocalMode = isSavedMode || isHistoryMode;
  const isShuffleMode = params.shuffle === '1' && !isLocalMode;
  const subjectParam = isSubject(params.subject) ? params.subject : undefined;
  const topicParam = isLocalMode ? null : getTopicFilterById(params.topic);

  // Stable seed generated once per mount so likes/bookmarks never re-shuffle active feed
  const shuffleSeedRef = useRef<number>(Math.floor(Math.random() * 1_000_000) + 1);

  // API feed runs only when not in Saved/History mode (reuses existing v6 cache when fresh)
  const apiFeed = useApiFeed(
    selectedExamFilter,
    subjectParam,
    topicParam,
    !isLocalMode
  );

  // Saved/History modes are intentionally NOT filtered by language/class/subject/topic/blocked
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
  }, [
    isSavedMode,
    isHistoryMode,
    isShuffleMode,
    savedVideos,
    historyVideos,
    apiFeed.videos,
  ]);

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
    : [selectedExamFilter.label, subjectParam, topicParam?.label]
        .filter((part): part is string => Boolean(part))
        .join(' • ');

  const handleTryWithoutTopic = topicParam
    ? () =>
        router.replace(
          subjectParam
            ? `/feed?subject=${encodeURIComponent(subjectParam)}`
            : '/feed'
        )
    : undefined;

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <StatusBar style="light" />
      <ReelFeed
        videos={videos}
        allBlocked={isLocalMode ? false : apiFeed.allBlocked}
        loading={isLocalMode ? false : apiFeed.loading}
        error={isLocalMode ? null : apiFeed.error}
        fromCache={isLocalMode ? false : apiFeed.fromCache}
        quotaReached={isLocalMode ? false : apiFeed.quotaReached}
        feedKey={feedKey}
        onRetry={isLocalMode ? undefined : apiFeed.retry}
        initialIndex={initialIndex}
        showBackButton
        safeAreaTopApplied
        overlayBottomInset={16}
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
              : topicParam
                ? 'Try removing the topic filter or picking another subject.'
                : 'Try another Class/Exam or subject.'
        }
        emptyCtaLabel={topicParam ? 'Try without topic' : undefined}
        onEmptyCta={handleTryWithoutTopic}
        onNotInterested={
          isLocalMode
            ? undefined
            : (videoId) => blockVideo(videoId, 'not_interested')
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: '#000000',
  },
});
