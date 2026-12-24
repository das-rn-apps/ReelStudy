import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AppState,
  AppStateStatus,
  Dimensions,
  LayoutChangeEvent,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FlashList, FlashListRef } from '@shopify/flash-list';
import { useFocusEffect, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { EmptyState } from '@/components/empty-state';
import { OfflineBanner } from '@/components/offline-banner';
import { ReelItem } from '@/components/reel-item';
import { useStudyReelsContext } from '@/context/study-reels-context';
import { useActiveReel } from '@/hooks/use-active-reel';
import { useNetworkStatus } from '@/hooks/use-network-status';
import { useReduceMotion } from '@/hooks/use-reduce-motion';
import { useSettings } from '@/hooks/use-settings';
import { MIN_TOUCH_TARGET, radii, spacing } from '@/theme/spacing';
import { typography } from '@/theme/typography';
import { StudyReel } from '@/types/video';

interface ReelFeedProps {
  videos: StudyReel[];
  initialIndex?: number;
  headerTitle?: string;
  showBackButton?: boolean;
  /** Bottom inset applied inside the reel overlay (e.g. safe area when tabs are hidden) */
  overlayBottomInset?: number;
  emptyTitle?: string;
  emptyMessage?: string;
}

const VIEWABILITY_CONFIG = {
  itemVisiblePercentThreshold: 60,
};

export function ReelFeed({
  videos,
  initialIndex = 0,
  headerTitle,
  showBackButton = false,
  overlayBottomInset = 0,
  emptyTitle = 'No study reels yet',
  emptyMessage = 'Add verified YouTube video IDs to src/data/videos.ts to populate the feed.',
}: ReelFeedProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, settings } = useSettings();
  const { likedSet, bookmarkedSet, toggleLike, ensureLiked, toggleBookmark, recordWatch } =
    useStudyReelsContext();
  const { isOffline } = useNetworkStatus();
  const reduceMotion = useReduceMotion();

  const initialWindow = Dimensions.get('window');
  const [viewport, setViewport] = useState({
    width: initialWindow.width,
    height: initialWindow.height,
  });

  const [isScreenFocused, setIsScreenFocused] = useState(true);
  const [isForeground, setIsForeground] = useState(
    AppState.currentState === 'active'
  );

  const listRef = useRef<FlashListRef<StudyReel>>(null);

  const { activeIndex, preloadIndices, onViewableItemsChanged } = useActiveReel({
    itemCount: videos.length,
    initialIndex,
  });

  // Track screen focus so leaving the Feed tab pauses playback immediately
  useFocusEffect(
    useCallback(() => {
      setIsScreenFocused(true);
      return () => {
        setIsScreenFocused(false);
      };
    }, [])
  );

  // Track app foreground/background state
  useEffect(() => {
    const subscription = AppState.addEventListener(
      'change',
      (nextState: AppStateStatus) => {
        setIsForeground(nextState === 'active');
      }
    );
    return () => subscription.remove();
  }, []);

  const handleLayout = useCallback((event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    if (width > 0 && height > 0) {
      setViewport((prev) =>
        Math.abs(prev.width - width) < 1 && Math.abs(prev.height - height) < 1
          ? prev
          : { width, height }
      );
    }
  }, []);

  const handleVideoEnded = useCallback(
    (endedIndex: number) => {
      if (!settings.autoplayNext) return;
      const nextIndex = endedIndex + 1;
      if (nextIndex < videos.length) {
        listRef.current?.scrollToIndex({ index: nextIndex, animated: !reduceMotion });
      }
    },
    [settings.autoplayNext, videos.length, reduceMotion]
  );

  const isAppActive = isScreenFocused && isForeground;

  const getItemType = useCallback(() => 'video', []);
  const keyExtractor = useCallback((item: StudyReel) => item.id, []);

  const renderItem = useCallback(
    ({ item, index }: { item: StudyReel; index: number }) => (
      <ReelItem
        reel={item}
        index={index}
        width={viewport.width}
        height={viewport.height}
        isActive={index === activeIndex}
        shouldMountPlayer={preloadIndices.has(index)}
        isAppActive={isAppActive}
        isOffline={isOffline}
        isLiked={likedSet.has(item.id)}
        isBookmarked={bookmarkedSet.has(item.id)}
        mutedStart={settings.mutedStart}
        reduceMotion={reduceMotion}
        bottomInset={overlayBottomInset}
        onToggleLike={toggleLike}
        onEnsureLike={ensureLiked}
        onToggleBookmark={toggleBookmark}
        onVideoEnded={handleVideoEnded}
        onWatchActive={recordWatch}
      />
    ),
    [
      viewport.width,
      viewport.height,
      activeIndex,
      preloadIndices,
      isAppActive,
      isOffline,
      likedSet,
      bookmarkedSet,
      settings.mutedStart,
      reduceMotion,
      overlayBottomInset,
      toggleLike,
      ensureLiked,
      toggleBookmark,
      handleVideoEnded,
      recordWatch,
    ]
  );

  if (videos.length === 0) {
    return (
      <View style={styles.container}>
        {showBackButton ? (
          <View style={[styles.headerOverlay, { top: insets.top + spacing.sm }]}>
            <Pressable
              onPress={() => router.back()}
              accessibilityRole="button"
              accessibilityLabel="Go back"
              style={styles.backButton}
            >
              <Ionicons name="chevron-back" size={24} color="#FFFFFF" />
            </Pressable>
          </View>
        ) : null}
        <EmptyState
          icon="film-outline"
          title={emptyTitle}
          message={emptyMessage}
          colors={colors}
        />
      </View>
    );
  }

  const safeInitialIndex = Math.max(0, Math.min(initialIndex, videos.length - 1));
  const bannerTop =
    insets.top + (showBackButton || headerTitle ? MIN_TOUCH_TARGET + spacing.md : spacing.sm);

  return (
    <View style={styles.container} onLayout={handleLayout}>
      {/* FlashList v2: synchronous New Architecture layout, no estimatedItemSize */}
      <FlashList
        ref={listRef}
        data={videos}
        renderItem={renderItem}
        keyExtractor={keyExtractor}
        getItemType={getItemType}
        extraData={{
          activeIndex,
          preloadIndices,
          isAppActive,
          isOffline,
          likedSet,
          bookmarkedSet,
          viewportHeight: viewport.height,
          viewportWidth: viewport.width,
          mutedStart: settings.mutedStart,
          reduceMotion,
        }}
        pagingEnabled
        snapToInterval={viewport.height}
        snapToAlignment="start"
        decelerationRate="fast"
        disableIntervalMomentum
        showsVerticalScrollIndicator={false}
        drawDistance={viewport.height * 3}
        initialScrollIndex={safeInitialIndex > 0 ? safeInitialIndex : undefined}
        viewabilityConfig={VIEWABILITY_CONFIG}
        onViewableItemsChanged={onViewableItemsChanged}
        bounces={false}
      />

      {/* Minimal top header overlay for filtered feeds (Subjects / Saved) */}
      {showBackButton || headerTitle ? (
        <View
          style={[styles.headerOverlay, { top: insets.top + spacing.sm }]}
          pointerEvents="box-none"
        >
          {showBackButton ? (
            <Pressable
              onPress={() => router.back()}
              accessibilityRole="button"
              accessibilityLabel="Go back"
              style={({ pressed }) => [
                styles.backButton,
                { opacity: pressed ? 0.72 : 1 },
              ]}
            >
              <Ionicons name="chevron-back" size={24} color="#FFFFFF" />
            </Pressable>
          ) : null}
          {headerTitle ? (
            <View style={styles.titlePill} pointerEvents="none">
              <Text style={styles.titlePillText} numberOfLines={1}>
                {headerTitle}
              </Text>
            </View>
          ) : null}
        </View>
      ) : null}

      {isOffline ? <OfflineBanner topOffset={bannerTop} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0A0A0A',
  },
  headerOverlay: {
    position: 'absolute',
    left: spacing.md,
    right: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    zIndex: 25,
  },
  backButton: {
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(10, 10, 10, 0.6)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  titlePill: {
    backgroundColor: 'rgba(10, 10, 10, 0.6)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    borderRadius: radii.pill,
    paddingHorizontal: spacing.md + 2,
    paddingVertical: spacing.sm,
    maxWidth: '75%',
  },
  titlePillText: {
    ...typography.reelAuthor,
    color: '#FFFFFF',
    fontWeight: '600',
  },
});
