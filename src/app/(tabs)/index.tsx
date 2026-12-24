import React, { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ReelFeed } from '@/components/reel-feed';
import { useStudyReelsContext } from '@/context/study-reels-context';
import { useApiFeed } from '@/hooks/use-api-feed';

export default function FeedScreen() {
  const [focused, setFocused] = useState(true);
  const { selectedExamFilter, setExamFilter } = useStudyReelsContext();
  const feed = useApiFeed(selectedExamFilter);

  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, [])
  );

  return (
    <>
      {focused ? <StatusBar style="light" /> : null}
      <ReelFeed
        videos={feed.videos}
        loading={feed.loading}
        error={feed.error}
        fromCache={feed.fromCache}
        cacheAgeMs={feed.cacheAgeMs}
        quotaReached={feed.quotaReached}
        feedKey={feed.feedKey}
        onRetry={feed.retry}
        showExamFilterBar
        selectedExamFilter={selectedExamFilter}
        onSelectExamFilter={setExamFilter}
      />
    </>
  );
}
