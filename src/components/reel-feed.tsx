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
import { ExamFilterBar } from '@/components/exam-filter-bar';
import { LoadingSkeleton } from '@/components/loading-skeleton';
import { OfflineBanner } from '@/components/offline-banner';
import { QuotaBanner } from '@/components/quota-banner';
import { ReelItem } from '@/components/reel-item';
import { useStudyReelsContext } from '@/context/study-reels-context';
import { DEFAULT_EXAM_FILTER } from '@/data/filters';
import { useActiveReel } from '@/hooks/use-active-reel';
import { useNetworkStatus } from '@/hooks/use-network-status';
import { useReduceMotion } from '@/hooks/use-reduce-motion';
import { useSettings } from '@/hooks/use-settings';
import { MIN_TOUCH_TARGET, radii, spacing } from '@/theme/spacing';
import { typography } from '@/theme/typography';
import { ApiFeedError, ExamFilter, StudyReel } from '@/types/video';

interface ReelFeedProps {
  videos: StudyReel[];
  loading?: boolean;
  error?: ApiFeedError | null;
  fromCache?: boolean;
  cacheAgeMs?: number | null;
  quotaReached?: boolean;
  feedKey?: string;
  onRetry?: () => void;
  showExamFilterBar?: boolean;
  selectedExamFilter?: ExamFilter;
  onSelectExamFilter?: (filter: ExamFilter) => void;
  initialIndex?: number;
  headerTitle?: string;
  showBackButton?: boolean;
  overlayBottomInset?: number;
  emptyTitle?: string;
  emptyMessage?: string;
}

const VIEWABILITY_CONFIG = {
  itemVisiblePercentThreshold: 60,
};

function getEmptyStateForError(error: ApiFeedError): {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  message: string;
  showRetry: boolean;
} {
  switch (error.kind) {
    case 'missing_key':
      return {
        icon: 'key-outline',
        title: 'YouTube API key not configured',
        message: error.message,
        showRetry: true,
      };
    case 'key_invalid':
      return {
        icon: 'key-outline',
        title: 'API key invalid',
        message: error.message,
        showRetry: true,
      };
    case 'rate_limited':
      return {
        icon: 'time-outline',
        title: 'Rate limit reached',
        message: error.message,
        showRetry: true,
      };
    case 'quota_exceeded':
      return {
        icon: 'hourglass-outline',
        title: 'Daily quota reached',
        message: error.message,
        showRetry: false,
      };
    case 'network':
      return {
        icon: 'cloud-offline-outline',
        title: "You're offline",
        message: 'Connect to internet to load reels',
        showRetry: true,
      };
    default:
      return {
        icon: 'alert-circle-outline',
        title: "Couldn't load reels",
        message: error.message,
        showRetry: true,
      };
  }
}

export function ReelFeed({
  videos,
  loading = false,
  error = null,
  fromCache = false,
  cacheAgeMs = null,
  quotaReached = false,
  feedKey = 'default',
  onRetry,
  showExamFilterBar = false,
  selectedExamFilter,
  onSelectExamFilter,
  initialIndex = 0,
  headerTitle,
  showBackButton = false,
  overlayBottomInset = 0,
  emptyTitle = 'No reels found for this filter',
  emptyMessage = 'Try another Class/Exam or subject.',
}: ReelFeedProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, settings } = useSettings();
  const {
    likedSet,
    bookmarkedSet,
    toggleLike,
    ensureLiked,
    toggleBookmark,
    recordWatch,
  } = useStudyReelsContext();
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

  const { activeIndex, preloadIndices, setActive, onViewableItemsChanged } =
    useActiveReel({
      itemCount: videos.length,
      initialIndex,
    });

  // Reset active index and scroll offset when switching exam/subject feed key
  useEffect(() => {
    if (initialIndex === 0) {
      setActive(0);
      listRef.current?.scrollToOffset({ offset: 0, animated: false });
    }
  }, [feedKey, initialIndex, setActive]);

  useFocusEffect(
    useCallback(() => {
      setIsScreenFocused(true);
      return () => {
        setIsScreenFocused(false);
      };
    }, [])
  );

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

  const handleSelectFilter = useCallback(
    (filter: ExamFilter) => {
      if (!onSelectExamFilter) return;
      if (selectedExamFilter && filter.id === selectedExamFilter.id) return;
      setActive(0);
      listRef.current?.scrollToOffset({ offset: 0, animated: false });
      onSelectExamFilter(filter);
    },
    [onSelectExamFilter, selectedExamFilter, setActive]
  );

  const handleVideoEnded = useCallback(
    (endedIndex: number) => {
      if (!settings.autoplayNext) return;
      const nextIndex = endedIndex + 1;
      if (nextIndex < videos.length) {
        listRef.current?.scrollToIndex({
          index: nextIndex,
          animated: !reduceMotion,
        });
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

  const filterBarTop = insets.top + spacing.xs;
  const headerTop = insets.top + spacing.sm;
  const bannerBaseTop = showExamFilterBar
    ? filterBarTop + MIN_TOUCH_TARGET + (fromCache ? 28 : 8)
    : showBackButton || headerTitle
      ? headerTop + MIN_TOUCH_TARGET + spacing.sm
      : insets.top + spacing.sm;

  const quotaBannerTop = bannerBaseTop;
  const offlineBannerTop = quotaReached ? quotaBannerTop + 38 : bannerBaseTop;

  const overlays = (
    <>
      {showBackButton || headerTitle ? (
        <View
          style={[styles.headerOverlay, { top: headerTop }]}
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

      {showExamFilterBar && selectedExamFilter && onSelectExamFilter ? (
        <ExamFilterBar
          selectedFilter={selectedExamFilter}
          onSelectFilter={handleSelectFilter}
          fromCache={fromCache && videos.length > 0}
          cacheAgeMs={cacheAgeMs}
          topOffset={filterBarTop}
        />
      ) : null}

      {quotaReached ? <QuotaBanner topOffset={quotaBannerTop} /> : null}
      {isOffline ? <OfflineBanner topOffset={offlineBannerTop} /> : null}
    </>
  );

  if (loading && videos.length === 0) {
    return (
      <View style={styles.container} onLayout={handleLayout}>
        <LoadingSkeleton reduceMotion={reduceMotion} showSpinner />
        {overlays}
      </View>
    );
  }

  if (videos.length === 0) {
    const errorState = error ? getEmptyStateForError(error) : null;
    const isFreshZeroResults = !error && !loading && !fromCache;

    if (isFreshZeroResults) {
      const canResetToAll =
        Boolean(showExamFilterBar && onSelectExamFilter) &&
        selectedExamFilter?.id !== DEFAULT_EXAM_FILTER.id;
      const isSecondaryFeed = !showExamFilterBar;

      return (
        <View style={styles.container} onLayout={handleLayout}>
          <EmptyState
            icon="search-outline"
            title={emptyTitle ?? 'No reels found for this filter'}
            message={emptyMessage ?? 'Try another Class/Exam or subject.'}
            colors={colors}
            ctaLabel={
              isSecondaryFeed
                ? 'Back to Feed'
                : canResetToAll
                  ? 'Show All reels'
                  : onRetry
                    ? 'Try again'
                    : undefined
            }
            onPressCta={
              isSecondaryFeed
                ? () => router.navigate('/')
                : canResetToAll
                  ? () => handleSelectFilter(DEFAULT_EXAM_FILTER)
                  : onRetry
            }
          />
          {overlays}
        </View>
      );
    }

    return (
      <View style={styles.container} onLayout={handleLayout}>
        <EmptyState
          icon={errorState?.icon ?? 'film-outline'}
          title={errorState?.title ?? emptyTitle}
          message={errorState?.message ?? emptyMessage}
          colors={colors}
          ctaLabel={
            onRetry && (errorState === null || errorState.showRetry)
              ? 'Retry'
              : undefined
          }
          onPressCta={
            onRetry && (errorState === null || errorState.showRetry)
              ? onRetry
              : undefined
          }
        />
        {overlays}
      </View>
    );
  }

  const safeInitialIndex = Math.max(
    0,
    Math.min(initialIndex, videos.length - 1)
  );

  return (
    <View style={styles.container} onLayout={handleLayout}>
      {/* FlashList v2: synchronous New Architecture layout, no estimatedItemSize */}
      <FlashList
        key={feedKey}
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
      {overlays}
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
