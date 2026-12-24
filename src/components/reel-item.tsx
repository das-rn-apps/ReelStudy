import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Image,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import YoutubePlayer, { YoutubeIframeRef } from 'react-native-youtube-iframe';
import { LoadingSkeleton } from '@/components/loading-skeleton';
import { ReelOverlay } from '@/components/reel-overlay';
import { useOEmbed } from '@/hooks/use-oembed';
import { MIN_TOUCH_TARGET, radii, spacing } from '@/theme/spacing';
import { typography } from '@/theme/typography';
import { getYouTubeWatchUrl, StudyReel } from '@/types/video';

interface ReelItemProps {
  reel: StudyReel;
  index: number;
  width: number;
  height: number;
  isActive: boolean;
  shouldMountPlayer: boolean;
  isAppActive: boolean;
  isOffline: boolean;
  isLiked: boolean;
  isBookmarked: boolean;
  mutedStart: boolean;
  reduceMotion: boolean;
  bottomInset: number;
  onToggleLike: (videoId: string) => boolean;
  onEnsureLike: (videoId: string) => boolean;
  onToggleBookmark: (videoId: string, snapshot?: StudyReel) => boolean;
  onVideoEnded: (index: number) => void;
  onWatchActive: (videoId: string) => void;
}

const PROGRESS_POLL_MS = 250; // ~4 Hz per Amendment E

function getPlayerErrorMessage(code: string): string {
  if (
    code === 'embed_not_allowed' ||
    code === 'same_as_error_150' ||
    code === '101' ||
    code === '150' ||
    code === '152' ||
    code === '153'
  ) {
    return "This video can't be played here.";
  }
  if (code === 'video_not_found' || code === '100') {
    return 'This video is unavailable.';
  }
  return "Couldn't load this video.";
}

export const ReelItem = React.memo(function ReelItem({
  reel,
  index,
  width,
  height,
  isActive,
  shouldMountPlayer,
  isAppActive,
  isOffline,
  isLiked,
  isBookmarked,
  mutedStart,
  reduceMotion,
  bottomInset,
  onToggleLike,
  onEnsureLike,
  onToggleBookmark,
  onVideoEnded,
  onWatchActive,
}: ReelItemProps) {
  const playerRef = useRef<YoutubeIframeRef>(null);
  const [isReady, setIsReady] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [isMuted, setIsMuted] = useState(mutedStart);
  const [hasUnmutedManually, setHasUnmutedManually] = useState(false);
  const [playerError, setPlayerError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);
  const [progress, setProgress] = useState(0);
  const [flashIcon, setFlashIcon] = useState<'play' | 'pause'>('pause');

  const meta = useOEmbed(reel, shouldMountPlayer, isOffline);

  const playFlashOpacity = useSharedValue(0);
  const playFlashScale = useSharedValue(0.85);
  const heartOpacity = useSharedValue(0);
  const heartScale = useSharedValue(0.5);

  const playerHeight = Math.round((width * 9) / 16);
  const shouldPlay = isActive && isAppActive && !isPaused && !playerError;

  // Sync mute default if user changes mutedStart setting before interacting
  useEffect(() => {
    if (!hasUnmutedManually) {
      setIsMuted(mutedStart);
    }
  }, [mutedStart, hasUnmutedManually]);

  // Reset transient playback state when scrolling away
  useEffect(() => {
    if (!isActive) {
      setIsPaused(false);
      setProgress(0);
    } else {
      onWatchActive(reel.id);
    }
  }, [isActive, onWatchActive, reel.id]);

  // Reset readiness when player unmounts outside the preload window
  useEffect(() => {
    if (!shouldMountPlayer) {
      setIsReady(false);
      setPlayerError(null);
      setProgress(0);
    }
  }, [shouldMountPlayer]);

  // Poll playback position at ~4 Hz only while active, playing, ready, and foregrounded
  useEffect(() => {
    if (!shouldPlay || !isReady || !shouldMountPlayer) {
      return;
    }

    let cancelled = false;
    const interval = setInterval(async () => {
      try {
        const ref = playerRef.current;
        if (!ref) return;
        const [currentTime, duration] = await Promise.all([
          ref.getCurrentTime(),
          ref.getDuration(),
        ]);
        if (
          !cancelled &&
          typeof currentTime === 'number' &&
          typeof duration === 'number' &&
          duration > 0
        ) {
          setProgress(Math.max(0, Math.min(1, currentTime / duration)));
        }
      } catch {
        // Ignore transient bridge errors during unmount/scroll
      }
    }, PROGRESS_POLL_MS);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [shouldPlay, isReady, shouldMountPlayer]);

  const triggerPlayPauseFlash = useCallback(
    (icon: 'play' | 'pause') => {
      if (reduceMotion) return;
      setFlashIcon(icon);
      playFlashOpacity.value = withSequence(
        withTiming(1, { duration: 50 }),
        withDelay(150, withTiming(0, { duration: 100 }))
      );
      playFlashScale.value = withSequence(
        withTiming(1, { duration: 60 }),
        withTiming(1.06, { duration: 240 })
      );
    },
    [reduceMotion, playFlashOpacity, playFlashScale]
  );

  const triggerHeartBurst = useCallback(() => {
    if (reduceMotion) return;
    heartScale.value = 0.5;
    heartOpacity.value = withSequence(
      withTiming(1, { duration: 80 }),
      withDelay(320, withTiming(0, { duration: 240 }))
    );
    heartScale.value = withSequence(
      withSpring(1.18, { damping: 10, stiffness: 220 }),
      withTiming(1.0, { duration: 140 })
    );
  }, [reduceMotion, heartOpacity, heartScale]);

  const maybeHaptic = useCallback(() => {
    if (reduceMotion) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
  }, [reduceMotion]);

  const handleSingleTap = useCallback(() => {
    if (playerError) return;
    setIsPaused((prev) => {
      const next = !prev;
      triggerPlayPauseFlash(next ? 'pause' : 'play');
      return next;
    });
  }, [playerError, triggerPlayPauseFlash]);

  const handleDoubleTap = useCallback(() => {
    onEnsureLike(reel.id);
    maybeHaptic();
    triggerHeartBurst();
  }, [onEnsureLike, reel.id, maybeHaptic, triggerHeartBurst]);

  const handleLikeButton = useCallback(() => {
    onToggleLike(reel.id);
    maybeHaptic();
  }, [onToggleLike, reel.id, maybeHaptic]);

  const handleBookmarkButton = useCallback(() => {
    onToggleBookmark(reel.id, {
      ...reel,
      title: meta.title,
      author: meta.author,
      thumbnailUrl: meta.thumbnailUrl,
    });
    maybeHaptic();
  }, [onToggleBookmark, reel, meta.title, meta.author, meta.thumbnailUrl, maybeHaptic]);

  const handleToggleMute = useCallback(() => {
    setHasUnmutedManually(true);
    setIsMuted((prev) => !prev);
  }, []);

  const handlePlayerReady = useCallback(() => {
    setIsReady(true);
    setPlayerError(null);
  }, []);

  const handleStateChange = useCallback(
    (state: string) => {
      if (state === 'ended' && isActive && isAppActive) {
        setProgress(1);
        onVideoEnded(index);
      }
    },
    [isActive, isAppActive, onVideoEnded, index]
  );

  const handlePlayerError = useCallback((error: string) => {
    setPlayerError(getPlayerErrorMessage(String(error)));
    setIsReady(false);
  }, []);

  const handleWebViewError = useCallback(() => {
    setPlayerError(
      isOffline
        ? "You're offline. Reconnect to play this video."
        : "This video can't be played here."
    );
    setIsReady(false);
  }, [isOffline]);

  const handleRetry = useCallback(() => {
    setPlayerError(null);
    setIsReady(false);
    setRetryKey((k) => k + 1);
  }, []);

  const handleOpenYouTube = useCallback(() => {
    Linking.openURL(getYouTubeWatchUrl(reel.id)).catch(() => undefined);
  }, [reel.id]);

  const composedGesture = useMemo(() => {
    const doubleTap = Gesture.Tap()
      .numberOfTaps(2)
      .maxDuration(260)
      .onEnd((_evt, success) => {
        if (success) {
          runOnJS(handleDoubleTap)();
        }
      });

    const singleTap = Gesture.Tap()
      .numberOfTaps(1)
      .maxDuration(250)
      .onEnd((_evt, success) => {
        if (success) {
          runOnJS(handleSingleTap)();
        }
      });

    return Gesture.Exclusive(doubleTap, singleTap);
  }, [handleDoubleTap, handleSingleTap]);

  const playFlashStyle = useAnimatedStyle(() => ({
    opacity: playFlashOpacity.value,
    transform: [{ scale: playFlashScale.value }],
  }));

  const heartBurstStyle = useAnimatedStyle(() => ({
    opacity: heartOpacity.value,
    transform: [{ scale: heartScale.value }],
  }));

  return (
    <View style={[styles.container, { width, height }]}>
      {/* Ambient blurred thumbnail backdrop so 16:9 embeds sit cleanly on dark canvas */}
      <Image
        source={{ uri: meta.thumbnailUrl }}
        style={StyleSheet.absoluteFill}
        resizeMode="cover"
        blurRadius={18}
      />
      <View
        style={[StyleSheet.absoluteFill, styles.backdropScrim]}
        pointerEvents="none"
      />

      {/* Center YouTube IFrame player (mounted ONLY inside preload window) */}
      <View style={[StyleSheet.absoluteFill, styles.playerCenter]}>
        {shouldMountPlayer && !playerError ? (
          <View style={{ width, height: playerHeight, backgroundColor: '#000000' }}>
            <YoutubePlayer
              key={`${reel.id}-${retryKey}`}
              ref={playerRef}
              height={playerHeight}
              width={width}
              play={shouldPlay}
              mute={isMuted}
              videoId={reel.id}
              onReady={handlePlayerReady}
              onChangeState={handleStateChange}
              onError={handlePlayerError}
              initialPlayerParams={{
                controls: false,
                rel: false,
                modestbranding: true,
                preventFullScreen: true,
                iv_load_policy: 3,
                loop: false,
              }}
              webViewProps={{
                allowsInlineMediaPlayback: true,
                mediaPlaybackRequiresUserAction: false,
                javaScriptEnabled: true,
                domStorageEnabled: true,
                scrollEnabled: false,
                bounces: false,
                onError: handleWebViewError,
                onHttpError: handleWebViewError,
              }}
            />
          </View>
        ) : !playerError ? (
          <View style={{ width, height: playerHeight }}>
            <Image
              source={{ uri: meta.thumbnailUrl }}
              style={StyleSheet.absoluteFill}
              resizeMode="cover"
            />
          </View>
        ) : null}
      </View>

      {/* Loading skeleton overlay while WebView/IFrame initializes */}
      {shouldMountPlayer && !isReady && !playerError ? (
        <LoadingSkeleton
          thumbnailUrl={meta.thumbnailUrl}
          reduceMotion={reduceMotion}
          showSpinner={isActive}
        />
      ) : null}

      {/* Gesture capture layer over the video surface (leaves bottom overlay & rail interactive) */}
      {!playerError ? (
        <GestureDetector gesture={composedGesture}>
          <View
            style={[StyleSheet.absoluteFill, styles.gestureLayer]}
            accessible
            accessibilityRole="button"
            accessibilityLabel={
              isPaused
                ? `${meta.title}. Paused. Tap to play, double tap to like.`
                : `${meta.title}. Playing. Tap to pause, double tap to like.`
            }
          >
            {/* Static subtle indicator when paused with reduceMotion enabled */}
            {isPaused && reduceMotion ? (
              <View style={styles.staticPauseBadge} pointerEvents="none">
                <Ionicons name="play" size={34} color="#FFFFFF" />
              </View>
            ) : null}

            {/* 300ms animated play/pause icon flash (disabled when reduceMotion is on) */}
            {!reduceMotion ? (
              <Animated.View
                style={[styles.centerBadge, playFlashStyle]}
                pointerEvents="none"
              >
                <Ionicons
                  name={flashIcon === 'play' ? 'play' : 'pause'}
                  size={36}
                  color="#FFFFFF"
                />
              </Animated.View>
            ) : null}

            {/* Heart burst animation on double tap (disabled when reduceMotion is on) */}
            {!reduceMotion ? (
              <Animated.View
                style={[styles.heartBurst, heartBurstStyle]}
                pointerEvents="none"
              >
                <Ionicons name="heart" size={88} color="#FF4757" />
              </Animated.View>
            ) : null}
          </View>
        </GestureDetector>
      ) : null}

      {/* Graceful fallback card when video is unavailable, blocked, or embedding disabled */}
      {playerError ? (
        <View style={[StyleSheet.absoluteFill, styles.errorContainer]}>
          <Image
            source={{ uri: meta.thumbnailUrl }}
            style={StyleSheet.absoluteFill}
            resizeMode="cover"
            blurRadius={6}
          />
          <View style={[StyleSheet.absoluteFill, styles.errorScrim]} />
          <View style={styles.errorCard}>
            <Ionicons name="videocam-off-outline" size={32} color="#F5F5F7" />
            <Text style={styles.errorTitle} numberOfLines={2}>
              {meta.title}
            </Text>
            <Text style={styles.errorMessage}>
              {playerError} Open on YouTube to watch it directly.
            </Text>
            <View style={styles.errorActions}>
              <Pressable
                onPress={handleRetry}
                accessibilityRole="button"
                accessibilityLabel="Tap to retry loading video"
                style={({ pressed }) => [
                  styles.retryBtn,
                  { opacity: pressed ? 0.78 : 1 },
                ]}
              >
                <Ionicons name="refresh" size={16} color="#FFFFFF" />
                <Text style={styles.btnText}>Tap to retry</Text>
              </Pressable>
              <Pressable
                onPress={handleOpenYouTube}
                accessibilityRole="link"
                accessibilityLabel="Open video on YouTube"
                style={({ pressed }) => [
                  styles.openYtBtn,
                  { opacity: pressed ? 0.78 : 1 },
                ]}
              >
                <Ionicons name="logo-youtube" size={16} color="#FFFFFF" />
                <Text style={styles.btnText}>Open on YouTube</Text>
              </Pressable>
            </View>
          </View>
        </View>
      ) : null}

      {/* Overlay metadata & right action rail */}
      <ReelOverlay
        videoId={reel.id}
        title={meta.title}
        author={meta.author}
        subject={reel.subject}
        durationLabel={reel.durationLabel}
        isLiked={isLiked}
        isBookmarked={isBookmarked}
        isMuted={isMuted}
        showUnmuteHint={mutedStart && isMuted}
        bottomInset={bottomInset}
        onToggleLike={handleLikeButton}
        onToggleBookmark={handleBookmarkButton}
        onToggleMute={handleToggleMute}
      />

      {/* Thin bottom playback progress bar reflecting actual player position */}
      <View
        style={styles.progressTrack}
        pointerEvents="none"
        accessibilityRole="progressbar"
        accessibilityValue={{
          min: 0,
          max: 100,
          now: Math.round((isActive ? progress : 0) * 100),
        }}
      >
        <View
          style={[
            styles.progressFill,
            { width: `${Math.round((isActive ? progress : 0) * 100)}%` },
          ]}
        />
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#0A0A0A',
    overflow: 'hidden',
  },
  backdropScrim: {
    backgroundColor: 'rgba(10, 10, 10, 0.72)',
  },
  playerCenter: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  gestureLayer: {
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 5,
  },
  centerBadge: {
    width: 72,
    height: 72,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  staticPauseBadge: {
    width: 72,
    height: 72,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heartBurst: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xxl,
    zIndex: 8,
  },
  errorScrim: {
    backgroundColor: 'rgba(10, 10, 10, 0.76)',
  },
  errorCard: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: 'rgba(20, 20, 24, 0.92)',
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: '#26262B',
    padding: spacing.xl,
    alignItems: 'center',
    gap: spacing.sm + 2,
  },
  errorTitle: {
    ...typography.reelTitle,
    color: '#F5F5F7',
    textAlign: 'center',
  },
  errorMessage: {
    ...typography.body,
    color: '#A1A1AA',
    textAlign: 'center',
  },
  errorActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  retryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    backgroundColor: '#26262B',
    minHeight: MIN_TOUCH_TARGET,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.pill,
  },
  openYtBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    backgroundColor: '#6C5CE7',
    minHeight: MIN_TOUCH_TARGET,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.pill,
  },
  btnText: {
    ...typography.caption,
    color: '#FFFFFF',
    fontWeight: '600',
  },
  progressTrack: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 3,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    zIndex: 20,
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#6C5CE7',
  },
});
