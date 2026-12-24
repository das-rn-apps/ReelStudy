import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AppState,
  AppStateStatus,
  LayoutChangeEvent,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FlashList, FlashListRef } from '@shopify/flash-list';
import { useIsFocused, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { EmptyState } from '@/components/empty-state';
import { LoadingSkeleton } from '@/components/loading-skeleton';
import { OfflineBanner } from '@/components/offline-banner';
import { QuotaBanner } from '@/components/quota-banner';
import { ReelItem } from '@/components/reel-item';
import { useStudyReelsContext } from '@/context/study-reels-context';
import { useActiveReel } from '@/hooks/use-active-reel';
import { useNetworkStatus } from '@/hooks/use-network-status';
import { useReduceMotion } from '@/hooks/use-reduce-motion';
import { useSettings } from '@/hooks/use-settings';
import { MIN_TOUCH_TARGET, radii, spacing } from '@/theme/spacing';
import { typography } from '@/theme/typography';
import { ApiFeedError, StudyReel } from '@/types/video';

interface ReelFeedProps {
  videos: StudyReel[];
  allBlocked?: boolean;
  loading?: boolean;
  error?: ApiFeedError | null;
  fromCache?: boolean;
  quotaReached?: boolean;
  feedKey?: string;
  onRetry?: () => void;
  initialIndex?: number;
  showBackButton?: boolean;
  safeAreaTopApplied?: boolean;
  overlayBottomInset?: number;
  contextLabel?: string;
  emptyTitle?: string;
  emptyMessage?: string;
  emptyCtaLabel?: string;
  onEmptyCta?: () => void;
  showOnboarding?: boolean;
  onDismissOnboarding?: () => void;
  onNotInterested?: (videoId: string) => void;
}

const VIEWABILITY_CONFIG = {
  itemVisiblePercentThreshold: 50,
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
  allBlocked = false,
  loading = false,
  error = null,
  fromCache = false,
  quotaReached = false,
  feedKey = 'default',
  onRetry,
  initialIndex = 0,
  showBackButton = false,
  safeAreaTopApplied = false,
  overlayBottomInset = 0,
  contextLabel,
  emptyTitle = 'No reels found for this filter',
  emptyMessage = 'Try another Class/Exam or subject.',
  emptyCtaLabel,
  onEmptyCta,
  showOnboarding = false,
  onDismissOnboarding,
  onNotInterested,
}: ReelFeedProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const isScreenFocused = useIsFocused();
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

  // Measure the actual container height via onLayout (never useWindowDimensions height)
  // so SafeAreaView and tab bar bounds match FlashList snapToInterval 1:1.
  const [viewport, setViewport] = useState<{
    width: number;
    height: number;
    measured: boolean;
  }>({ width: 0, height: 0, measured: false });

  const [isForeground, setIsForeground] = useState(
    AppState.currentState === 'active'
  );

  const listRef = useRef<FlashListRef<StudyReel>>(null);

  const { activeIndex, preloadIndices, setActive, onViewableItemsChanged } =
    useActiveReel({
      itemCount: videos.length,
      initialIndex,
    });

  // Reset active index and scroll offset whenever filter/subject/topic/language/refresh changes
  useEffect(() => {
    if (initialIndex === 0) {
      setActive(0);
      listRef.current?.scrollToOffset({ offset: 0, animated: false });
    }
  }, [feedKey, initialIndex, setActive]);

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
        prev.measured &&
        Math.abs(prev.width - width) < 1 &&
        Math.abs(prev.height - height) < 1
          ? prev
          : { width, height, measured: true }
      );
    }
  }, []);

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

  const handleSkip = useCallback(
    (currentIndex: number) => {
      const nextIndex = currentIndex + 1;
      if (nextIndex < videos.length) {
        listRef.current?.scrollToIndex({
          index: nextIndex,
          animated: !reduceMotion,
        });
      }
    },
    [videos.length, reduceMotion]
  );

  const handleNotInterested = useCallback(
    (videoId: string, _index: number) => {
      onNotInterested?.(videoId);
    },
    [onNotInterested]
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
        contextLabel={contextLabel}
        onToggleLike={toggleLike}
        onEnsureLike={ensureLiked}
        onToggleBookmark={toggleBookmark}
        onVideoEnded={handleVideoEnded}
        onWatchActive={recordWatch}
        onSkip={handleSkip}
        onNotInterested={onNotInterested ? handleNotInterested : undefined}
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
      contextLabel,
      toggleLike,
      ensureLiked,
      toggleBookmark,
      handleVideoEnded,
      recordWatch,
      handleSkip,
      onNotInterested,
      handleNotInterested,
    ]
  );

  const headerTop = safeAreaTopApplied ? spacing.sm : insets.top + spacing.sm;
  const headerLeft = insets.left + 12;
  const headerRight = insets.right + 12;
  const bannerBaseTop = showBackButton
    ? headerTop + MIN_TOUCH_TARGET + spacing.sm
    : headerTop;
  const quotaBannerTop = bannerBaseTop;
  const offlineBannerTop = quotaReached ? quotaBannerTop + 40 : bannerBaseTop;

  const onboardingBottom = Math.max(overlayBottomInset, spacing.lg) + 172;

  const overlays = (
    <>
      {showBackButton ? (
        <View
          style={[
            styles.headerOverlay,
            { top: headerTop, left: headerLeft, right: headerRight },
          ]}
          pointerEvents="box-none"
        >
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
        </View>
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
    if (allBlocked) {
      return (
        <View style={styles.container} onLayout={handleLayout}>
          <EmptyState
            icon="eye-off-outline"
            title="No more reels"
            message="You've hidden all reels in this list. Pick another filter or clear blocked videos in Settings."
            colors={colors}
            ctaLabel={showBackButton ? 'Back' : 'Open Subjects'}
            onPressCta={() =>
              showBackButton ? router.back() : router.navigate('/subjects')
            }
          />
          {overlays}
        </View>
      );
    }

    const errorState = error ? getEmptyStateForError(error) : null;
    const isFreshZeroResults = !error && !loading && !fromCache;

    if (isFreshZeroResults) {
      const resolvedCtaLabel =
        emptyCtaLabel ?? (showBackButton ? 'Back to Feed' : 'Change Filter');
      const resolvedCtaPress =
        onEmptyCta ?? (() => router.navigate(showBackButton ? '/' : '/subjects'));
      return (
        <View style={styles.container} onLayout={handleLayout}>
          <EmptyState
            icon="search-outline"
            title={emptyTitle}
            message={emptyMessage}
            colors={colors}
            ctaLabel={resolvedCtaLabel}
            onPressCta={resolvedCtaPress}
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
      {viewport.measured ? (
        /* FlashList v2: synchronous New Architecture layout, no estimatedItemSize */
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
      ) : (
        <LoadingSkeleton reduceMotion={reduceMotion} showSpinner />
      )}

      {showOnboarding && onDismissOnboarding && videos.length > 0 ? (
        <View
          style={[
            styles.onboardingWrap,
            {
              bottom: onboardingBottom,
              left: Math.max(insets.left, spacing.md),
              right: Math.max(insets.right, spacing.md),
            },
          ]}
          pointerEvents="box-none"
        >
          <View style={styles.onboardingCard}>
            <View style={styles.onboardingText}>
              <Text style={styles.onboardingTitle}>Welcome to StudyReels</Text>
              <Text style={styles.onboardingBody}>
                Swipe up for next reel • Tap to pause/play • Double-tap to like
              </Text>
            </View>
            <Pressable
              onPress={onDismissOnboarding}
              accessibilityRole="button"
              accessibilityLabel="Got it, dismiss welcome tips"
              style={({ pressed }) => [
                styles.onboardingBtn,
                { opacity: pressed ? 0.8 : 1 },
              ]}
            >
              <Text style={styles.onboardingBtnText}>Got it</Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      {overlays}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
  },
  headerOverlay: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'center',
    zIndex: 25,
  },
  backButton: {
    width: MIN_TOUCH_TARGET,
    height: MIN_TOUCH_TARGET,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(10, 10, 10, 0.65)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  onboardingWrap: {
    position: 'absolute',
    zIndex: 22,
  },
  onboardingCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: 'rgba(18, 18, 22, 0.88)',
    borderWidth: 1,
    borderColor: 'rgba(162, 155, 254, 0.4)',
    borderRadius: radii.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  onboardingText: {
    flex: 1,
    gap: 2,
  },
  onboardingTitle: {
    ...typography.rowTitle,
    color: '#FFFFFF',
    fontSize: 14,
  },
  onboardingBody: {
    ...typography.caption,
    color: 'rgba(255, 255, 255, 0.85)',
  },
  onboardingBtn: {
    minHeight: MIN_TOUCH_TARGET,
    minWidth: MIN_TOUCH_TARGET + 16,
    paddingHorizontal: spacing.md,
    borderRadius: radii.pill,
    backgroundColor: '#6C5CE7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  onboardingBtnText: {
    ...typography.caption,
    color: '#FFFFFF',
    fontWeight: '700',
  },
});
