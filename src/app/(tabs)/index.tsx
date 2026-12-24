import React from 'react';
import { StyleSheet } from 'react-native';
import { useIsFocused } from 'expo-router';
import { useBottomTabBarHeight } from 'expo-router/js-tabs';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { ReelFeed } from '@/components/reel-feed';
import { useStudyReelsContext } from '@/context/study-reels-context';
import { useApiFeed } from '@/hooks/use-api-feed';

export default function FeedScreen() {
  const isFocused = useIsFocused();
  const insets = useSafeAreaInsets();
  const tabBarHeight = useBottomTabBarHeight();
  const {
    hydrated,
    selectedExamFilter,
    onboardingSeen,
    dismissOnboarding,
    blockVideo,
  } = useStudyReelsContext();
  const feed = useApiFeed(selectedExamFilter);

  // <Tabs> renders a docked (non-absolute) tab bar below the scene container, so
  // tabBarHeight is already excluded from ReelFeed's measured onLayout height.
  // Use insets.bottom (or fallback if tabBarHeight were 0/floating) without double-padding.
  const overlayBottomInset = tabBarHeight > 0 ? insets.bottom : insets.bottom + 56;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      {isFocused ? <StatusBar style="light" /> : null}
      <ReelFeed
        videos={feed.videos}
        allBlocked={feed.allBlocked}
        loading={feed.loading}
        error={feed.error}
        fromCache={feed.fromCache}
        quotaReached={feed.quotaReached}
        feedKey={feed.feedKey}
        onRetry={feed.retry}
        safeAreaTopApplied
        overlayBottomInset={overlayBottomInset}
        contextLabel={selectedExamFilter.label}
        showOnboarding={hydrated && !onboardingSeen}
        onDismissOnboarding={dismissOnboarding}
        onNotInterested={(videoId) => blockVideo(videoId, 'not_interested')}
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
