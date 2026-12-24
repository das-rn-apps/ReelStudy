import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Image,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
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
import {
  PlayerState,
  useYouTubeEvent,
  useYouTubePlayer,
  YoutubeError,
  YoutubeView,
} from 'react-native-youtube-bridge';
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
  contextLabel?: string;
  onToggleLike: (videoId: string) => boolean;
  onEnsureLike: (videoId: string) => boolean;
  onToggleBookmark: (videoId: string, snapshot?: StudyReel) => boolean;
  onVideoEnded: (index: number) => void;
  onWatchActive: (reel: StudyReel) => void;
  onSkip: (index: number) => void;
  onNotInterested?: (videoId: string, index: number) => void;
}

const PROGRESS_POLL_MS = 250; // ~4 Hz per Amendment E
const MUTED_FALLBACK_DELAY_MS = 250;

function getPlayerErrorMessage(error: YoutubeError): string {
  const code = Number(error?.code);
  if (code === 101 || code === 150 || code === 152 || code === 153) {
    return "This video can't be played here.";
  }
  if (code === 100) {
    return 'This video is unavailable.';
  }
  if (code === 1001 || code === 1003) {
    return "This video can't be played here.";
  }
  return "Couldn't load this video.";
}

interface ReelPlayerSurfaceProps {
  videoId: string;
  width: number;
  height: number;
  shouldPlay: boolean;
  isActive: boolean;
  isAppActive: boolean;
  isMuted: boolean;
  mutedStart: boolean;
  hasUnmutedManually: boolean;
  isOffline: boolean;
  onReady: () => void;
  onPlaying: () => void;
  onEnded: () => void;
  onProgress: (ratio: number) => void;
  onAutoMuteFallback: () => void;
  onError: (message: string) => void;
}

/**
 * Isolated player surface so unmounting outside the preload window or on retry
 * cleanly tears down the YoutubePlayer controller and WebView.
 */
function ReelPlayerSurface({
  videoId,
  width,
  height,
  shouldPlay,
  isActive,
  isAppActive,
  isMuted,
  mutedStart,
  hasUnmutedManually,
  isOffline,
  onReady,
  onPlaying,
  onEnded,
  onProgress,
  onAutoMuteFallback,
  onError,
}: ReelPlayerSurfaceProps) {
  const [ready, setReady] = useState(false);
  const [hasReachedPlaying, setHasReachedPlaying] = useState(false);
  const playerStateRef = useRef<PlayerState>(PlayerState.UNSTARTED);
  const hasReachedPlayingRef = useRef(false);
  const shouldPlayRef = useRef(shouldPlay);
  shouldPlayRef.current = shouldPlay;
  const isMutedRef = useRef(isMuted);
  isMutedRef.current = isMuted;
  const hasUnmutedManuallyRef = useRef(hasUnmutedManually);
  hasUnmutedManuallyRef.current = hasUnmutedManually;

  // Note: initial autoplay is enabled only if this reel mounts as active + playable
  const initialAutoplayRef = useRef(shouldPlay);
  const initialMutedRef = useRef(mutedStart);

  const player = useYouTubePlayer(videoId, {
    autoplay: initialAutoplayRef.current,
    playsinline: true,
    controls: false,
    rel: false,
    loop: false,
    // Keep inactive preloaded players muted so zero audio can ever bleed during warmup
    muted: initialAutoplayRef.current ? initialMutedRef.current : true,
  });

  useYouTubeEvent(player, 'ready', () => {
    setReady(true);
    onReady();
    if (shouldPlayRef.current) {
      if (isMutedRef.current) {
        player.mute();
      } else {
        player.unMute();
      }
      player.play();
    } else {
      player.mute();
      player.pause();
    }
  });

  useYouTubeEvent(player, 'stateChange', (state) => {
    playerStateRef.current = state;
    if (state === PlayerState.PLAYING) {
      hasReachedPlayingRef.current = true;
      setHasReachedPlaying(true);
      onPlaying();
    } else if (
      state === PlayerState.CUED &&
      shouldPlayRef.current &&
      !hasReachedPlayingRef.current
    ) {
      // Catch cases where onReady fires before CUED and drops the first play()
      player.play();
    } else if (state === PlayerState.ENDED && isActive && isAppActive) {
      onProgress(1);
      onEnded();
    }
  });

  useYouTubeEvent(player, 'autoplayBlocked', () => {
    if (!shouldPlayRef.current || hasUnmutedManuallyRef.current) return;
    player.mute();
    player.play();
    onAutoMuteFallback();
  });

  useYouTubeEvent(player, 'error', (err) => {
    const code = Number(err?.code);
    if (isOffline && (code === 1001 || code === 1003)) {
      onError("You're offline. Reconnect to play this video.");
      return;
    }
    onError(getPlayerErrorMessage(err));
  });

  // Sync play/pause whenever active state, app foreground, or user pause changes
  useEffect(() => {
    if (!ready) return;
    if (shouldPlay) {
      player.play();
    } else {
      player.pause();
    }
  }, [ready, shouldPlay, player]);

  // Sync mute state whenever mutedStart, auto-mute fallback, or user unmute changes
  useEffect(() => {
    if (!ready) return;
    if (isMuted) {
      player.mute();
    } else {
      player.unMute();
    }
  }, [ready, isMuted, player]);

  // Pause cleanly when player unmounts (skip/block/scroll away/tab change)
  useEffect(() => {
    return () => {
      try {
        player.pause();
      } catch {
        // WebView already torn down
      }
    };
  }, [player]);

  // Reset per-active-session flags when scrolling away
  useEffect(() => {
    if (!isActive) {
      hasReachedPlayingRef.current = false;
      setHasReachedPlaying(false);
      playerStateRef.current = PlayerState.UNSTARTED;
    }
  }, [isActive]);

  // Muted-autoplay fallback (fast 250ms): if unmuted autoplay is blocked on Android
  // WebView without firing autoplayBlocked, mute + play immediately and show unmute pill.
  useEffect(() => {
    if (
      !shouldPlay ||
      !ready ||
      mutedStart ||
      isMuted ||
      hasUnmutedManually ||
      hasReachedPlaying
    ) {
      return;
    }

    const timer = setTimeout(() => {
      if (hasReachedPlayingRef.current || !shouldPlayRef.current) return;
      const state = playerStateRef.current;
      if (state === PlayerState.PLAYING || state === PlayerState.BUFFERING) {
        return;
      }
      player.mute();
      player.play();
      onAutoMuteFallback();
    }, MUTED_FALLBACK_DELAY_MS);

    return () => {
      clearTimeout(timer);
    };
  }, [
    shouldPlay,
    ready,
    mutedStart,
    isMuted,
    hasUnmutedManually,
    hasReachedPlaying,
    player,
    onAutoMuteFallback,
  ]);

  // Poll playback position at ~4 Hz strictly while active, playing, ready, and foregrounded
  useEffect(() => {
    if (!shouldPlay || !ready) {
      return;
    }

    let cancelled = false;
    const interval = setInterval(async () => {
      try {
        const [currentTime, duration] = await Promise.all([
          player.getCurrentTime(),
          player.getDuration(),
        ]);
        if (
          !cancelled &&
          typeof currentTime === 'number' &&
          typeof duration === 'number' &&
          duration > 0
        ) {
          if (currentTime > 0 && !hasReachedPlayingRef.current) {
            hasReachedPlayingRef.current = true;
            setHasReachedPlaying(true);
            onPlaying();
          }
          onProgress(Math.max(0, Math.min(1, currentTime / duration)));
        }
      } catch {
        // Ignore transient bridge errors during scroll/unmount
      }
    }, PROGRESS_POLL_MS);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [shouldPlay, ready, player, onPlaying, onProgress]);

  const handleWebViewHttpError = useCallback(() => {
    onError(
      isOffline
        ? "You're offline. Reconnect to play this video."
        : "This video can't be played here."
    );
  }, [isOffline, onError]);

  const webViewProps = useMemo(
    () => ({
      mediaPlaybackRequiresUserAction: false,
      allowsInlineMediaPlayback: true,
      allowsFullscreenVideo: false,
      setSupportMultipleWindows: false,
      androidLayerType: 'hardware' as const,
      scrollEnabled: false,
      bounces: false,
      onHttpError: handleWebViewHttpError,
    }),
    [handleWebViewHttpError]
  );

  return (
    <YoutubeView
      player={player}
      width={width}
      height={height}
      useInlineHtml
      style={StyleSheet.absoluteFill}
      webViewStyle={[StyleSheet.absoluteFill, styles.webView]}
      webViewProps={webViewProps}
    />
  );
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
  contextLabel,
  onToggleLike,
  onEnsureLike,
  onToggleBookmark,
  onVideoEnded,
  onWatchActive,
  onSkip,
  onNotInterested,
}: ReelItemProps) {
  const windowDims = useWindowDimensions();
  const viewportWidth = width > 0 ? width : windowDims.width;
  const viewportHeight = height > 0 ? height : windowDims.height;

  const [isReady, setIsReady] = useState(false);
  const [hasReachedPlaying, setHasReachedPlaying] = useState(false);
  const [isUserPaused, setIsUserPaused] = useState(false);
  const [isMuted, setIsMuted] = useState(mutedStart);
  const [didAutoMuteFallback, setDidAutoMuteFallback] = useState(false);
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

  const recordedWatchRef = useRef(false);

  const shouldPlay = isActive && isAppActive && !isUserPaused && !playerError;
  const showUnmutePill =
    !playerError &&
    isActive &&
    isMuted &&
    (mutedStart || didAutoMuteFallback) &&
    !hasUnmutedManually;

  // Sync mute default if user changes mutedStart setting before interacting
  useEffect(() => {
    if (!hasUnmutedManually && !didAutoMuteFallback) {
      setIsMuted(mutedStart);
    }
  }, [mutedStart, hasUnmutedManually, didAutoMuteFallback]);

  // Reset transient playback state when scrolling away
  useEffect(() => {
    if (!isActive) {
      setIsUserPaused(false);
      setProgress(0);
      setDidAutoMuteFallback(false);
      setHasReachedPlaying(false);
      recordedWatchRef.current = false;
    }
  }, [isActive]);

  // Reset readiness when player unmounts outside the preload window
  useEffect(() => {
    if (!shouldMountPlayer) {
      setIsReady(false);
      setPlayerError(null);
      setProgress(0);
      setHasReachedPlaying(false);
      setDidAutoMuteFallback(false);
    }
  }, [shouldMountPlayer]);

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

  const handleUnmute = useCallback(() => {
    setHasUnmutedManually(true);
    setDidAutoMuteFallback(false);
    setIsMuted(false);
  }, []);

  const handleSingleTap = useCallback(() => {
    if (playerError) return;
    if (isMuted && didAutoMuteFallback && hasReachedPlaying) {
      handleUnmute();
      return;
    }
    setIsUserPaused((prev) => {
      const next = !prev;
      triggerPlayPauseFlash(next ? 'pause' : 'play');
      return next;
    });
  }, [
    playerError,
    isMuted,
    didAutoMuteFallback,
    hasReachedPlaying,
    handleUnmute,
    triggerPlayPauseFlash,
  ]);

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
  }, [
    onToggleBookmark,
    reel,
    meta.title,
    meta.author,
    meta.thumbnailUrl,
    maybeHaptic,
  ]);

  const handleToggleMute = useCallback(() => {
    if (isMuted) {
      handleUnmute();
    } else {
      setIsMuted(true);
    }
  }, [isMuted, handleUnmute]);

  const handlePlayerReady = useCallback(() => {
    setIsReady(true);
    setPlayerError(null);
  }, []);

  const handlePlayerPlaying = useCallback(() => {
    setHasReachedPlaying(true);
    if (!recordedWatchRef.current) {
      recordedWatchRef.current = true;
      onWatchActive({
        ...reel,
        title: meta.title,
        author: meta.author,
        thumbnailUrl: meta.thumbnailUrl,
      });
    }
  }, [onWatchActive, reel, meta.title, meta.author, meta.thumbnailUrl]);

  const handlePlayerEnded = useCallback(() => {
    onVideoEnded(index);
  }, [onVideoEnded, index]);

  const handleAutoMuteFallback = useCallback(() => {
    setIsMuted(true);
    setDidAutoMuteFallback(true);
  }, []);

  const handlePlayerError = useCallback((message: string) => {
    setPlayerError(message);
    setIsReady(false);
  }, []);

  const handleRetry = useCallback(() => {
    setPlayerError(null);
    setIsReady(false);
    setHasReachedPlaying(false);
    setDidAutoMuteFallback(false);
    setRetryKey((k) => k + 1);
  }, []);

  const handleOpenYouTube = useCallback(() => {
    Linking.openURL(getYouTubeWatchUrl(reel.id)).catch(() => undefined);
  }, [reel.id]);

  const handleSkip = useCallback(() => {
    onSkip(index);
  }, [onSkip, index]);

  const handleNotInterested = useCallback(() => {
    onNotInterested?.(reel.id, index);
  }, [onNotInterested, reel.id, index]);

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
    <View
      style={[styles.container, { width: viewportWidth, height: viewportHeight }]}
    >
      {/* Full-screen YouTube player (mounted ONLY inside preload window) */}
      <View style={[StyleSheet.absoluteFill, styles.playerWrapper]}>
        {shouldMountPlayer && !playerError ? (
          <ReelPlayerSurface
            key={`${reel.id}-${retryKey}`}
            videoId={reel.id}
            width={viewportWidth}
            height={viewportHeight}
            shouldPlay={shouldPlay}
            isActive={isActive}
            isAppActive={isAppActive}
            isMuted={isMuted}
            mutedStart={mutedStart}
            hasUnmutedManually={hasUnmutedManually}
            isOffline={isOffline}
            onReady={handlePlayerReady}
            onPlaying={handlePlayerPlaying}
            onEnded={handlePlayerEnded}
            onProgress={setProgress}
            onAutoMuteFallback={handleAutoMuteFallback}
            onError={handlePlayerError}
          />
        ) : !playerError ? (
          <Image
            source={{ uri: meta.thumbnailUrl }}
            style={StyleSheet.absoluteFill}
            resizeMode="cover"
          />
        ) : null}
      </View>

      {/* Smooth fade-out thumbnail/skeleton overlay while WebView initializes */}
      {shouldMountPlayer && !playerError ? (
        <LoadingSkeleton
          thumbnailUrl={meta.thumbnailUrl}
          reduceMotion={reduceMotion}
          showSpinner={isActive}
          visible={!isReady}
        />
      ) : null}

      {/* Gesture capture layer over the video surface */}
      {!playerError ? (
        <GestureDetector gesture={composedGesture}>
          <View
            style={[StyleSheet.absoluteFill, styles.gestureLayer]}
            accessible
            accessibilityRole="button"
            accessibilityLabel={
              isUserPaused
                ? `${meta.title}. Paused. Tap to play, double tap to like.`
                : `${meta.title}. Playing. Tap to pause, double tap to like.`
            }
          >
            {isUserPaused && reduceMotion ? (
              <View style={styles.staticPauseBadge} pointerEvents="none">
                <Ionicons name="play" size={34} color="#FFFFFF" />
              </View>
            ) : null}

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

      {/* Error card ONLY on real player / embed / HTTP / network errors */}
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
              <Pressable
                onPress={handleSkip}
                accessibilityRole="button"
                accessibilityLabel="Skip to next video"
                style={({ pressed }) => [
                  styles.retryBtn,
                  { opacity: pressed ? 0.78 : 1 },
                ]}
              >
                <Ionicons name="play-skip-forward-outline" size={16} color="#FFFFFF" />
                <Text style={styles.btnText}>Skip</Text>
              </Pressable>
            </View>
          </View>
        </View>
      ) : null}

      {/* Bottom-left metadata & right-side action rail */}
      <ReelOverlay
        videoId={reel.id}
        title={meta.title}
        author={meta.author}
        subject={(contextLabel ?? (reel.subject || 'GENERAL')).toUpperCase()}
        durationLabel={reel.durationLabel}
        isLiked={isLiked}
        isBookmarked={isBookmarked}
        isMuted={isMuted}
        showUnmuteHint={false}
        bottomInset={bottomInset}
        onToggleLike={handleLikeButton}
        onToggleBookmark={handleBookmarkButton}
        onToggleMute={handleToggleMute}
        onNotInterested={onNotInterested ? handleNotInterested : undefined}
      />

      {/* Bottom-center "Tap to unmute" pill when muted-autoplay fallback or mutedStart is active */}
      {showUnmutePill ? (
        <View
          style={[
            styles.unmutePillContainer,
            { bottom: Math.max(bottomInset, spacing.lg) + 122 },
          ]}
          pointerEvents="box-none"
        >
          <Pressable
            onPress={handleUnmute}
            accessibilityRole="button"
            accessibilityLabel="Tap to unmute video"
            style={({ pressed }) => [
              styles.unmutePill,
              { opacity: pressed ? 0.78 : 1 },
            ]}
          >
            <Ionicons name="volume-mute" size={16} color="#FFFFFF" />
            <Text style={styles.unmutePillText}>Tap to unmute</Text>
          </Pressable>
        </View>
      ) : null}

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
  playerWrapper: {
    width: '100%',
    height: '100%',
    backgroundColor: '#000000',
  },
  webView: {
    backgroundColor: '#000000',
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
  unmutePillContainer: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 15,
  },
  unmutePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    backgroundColor: 'rgba(10, 10, 10, 0.78)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
    borderRadius: radii.pill,
    paddingHorizontal: spacing.lg,
    minHeight: MIN_TOUCH_TARGET,
    justifyContent: 'center',
  },
  unmutePillText: {
    ...typography.caption,
    color: '#FFFFFF',
    fontWeight: '600',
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
