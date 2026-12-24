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
import YoutubePlayer, {
  InitialPlayerParams,
  YoutubeIframeRef,
} from 'react-native-youtube-iframe';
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
const MUTED_FALLBACK_DELAY_MS = 2000;
const IDLE_EMBED_ERROR_DELAY_MS = 3500; // >3s idle after ready while active

/**
 * Fixes two issues in react-native-youtube-iframe@2.4.1's remote iframe_v2.html
 * without patching node_modules:
 * 1) iframe_v2.html listens for raw strings ("playVideo") while v2.4.1 sends
 *    JSON ('{"eventName":"playVideo","meta":{}}'), silently dropping commands.
 * 2) iframe_v2.html wraps #player in .container { height: 0; padding-bottom: 56.25% },
 *    forcing a 16:9 horizontal band regardless of the height prop passed to WebView.
 */
const PLAYER_BRIDGE_SCRIPT = `
(function () {
  var cssId = 'studyreels-fullscreen-css';
  function applyFullscreenCss() {
    if (!document.head || document.getElementById(cssId)) return;
    var style = document.createElement('style');
    style.id = cssId;
    style.textContent =
      'html, body { margin: 0 !important; padding: 0 !important; width: 100% !important; height: 100% !important; overflow: hidden !important; background: #000 !important; }' +
      '.container { position: fixed !important; inset: 0 !important; top: 0 !important; left: 0 !important; right: 0 !important; bottom: 0 !important; width: 100% !important; height: 100% !important; padding-bottom: 0 !important; margin: 0 !important; }' +
      '.video, iframe { position: absolute !important; top: 0 !important; left: 0 !important; width: 100% !important; height: 100% !important; border: 0 !important; }';
    document.head.appendChild(style);
  }

  window.__srWantsPlay = false;
  window.__srWantsMute = false;

  function applyCommand(eventName, meta) {
    if (eventName === 'playVideo') window.__srWantsPlay = true;
    if (eventName === 'pauseVideo') window.__srWantsPlay = false;
    if (eventName === 'muteVideo') window.__srWantsMute = true;
    if (eventName === 'unMuteVideo') window.__srWantsMute = false;

    if (typeof player === 'undefined' || !player) return;
    try {
      switch (eventName) {
        case 'playVideo':
          if (typeof player.playVideo === 'function') player.playVideo();
          break;
        case 'pauseVideo':
          if (typeof player.pauseVideo === 'function') player.pauseVideo();
          break;
        case 'muteVideo':
          if (typeof player.mute === 'function') player.mute();
          // Re-nudge playback if muted-autoplay fallback triggered while wanting play
          if (window.__srWantsPlay && typeof player.playVideo === 'function') {
            player.playVideo();
          }
          break;
        case 'unMuteVideo':
          if (typeof player.unMute === 'function') player.unMute();
          break;
        case 'setVolume':
          if (meta && typeof meta.volume === 'number' && typeof player.setVolume === 'function') {
            player.setVolume(meta.volume);
          }
          break;
        case 'setPlaybackRate':
          if (meta && typeof meta.playbackRate === 'number' && typeof player.setPlaybackRate === 'function') {
            player.setPlaybackRate(meta.playbackRate);
          }
          break;
      }
    } catch (e) {}
  }

  function handleMessage(event) {
    var raw = event && event.data;
    if (typeof raw !== 'string' || raw.charAt(0) !== '{') return;
    try {
      var parsed = JSON.parse(raw);
      if (parsed && typeof parsed.eventName === 'string') {
        applyCommand(parsed.eventName, parsed.meta);
      }
    } catch (e) {}
  }

  window.addEventListener('message', handleMessage);
  document.addEventListener('message', handleMessage);
  document.addEventListener('DOMContentLoaded', applyFullscreenCss);
  applyFullscreenCss();
})();
true;
`;

const PLAYER_CSS_AFTER_LOAD_SCRIPT = `
(function () {
  var cssId = 'studyreels-fullscreen-css';
  if (document.head && !document.getElementById(cssId)) {
    var style = document.createElement('style');
    style.id = cssId;
    style.textContent =
      'html, body { margin: 0 !important; padding: 0 !important; width: 100% !important; height: 100% !important; overflow: hidden !important; background: #000 !important; }' +
      '.container { position: fixed !important; inset: 0 !important; top: 0 !important; left: 0 !important; right: 0 !important; bottom: 0 !important; width: 100% !important; height: 100% !important; padding-bottom: 0 !important; margin: 0 !important; }' +
      '.video, iframe { position: absolute !important; top: 0 !important; left: 0 !important; width: 100% !important; height: 100% !important; border: 0 !important; }';
    document.head.appendChild(style);
  }
  var iframe = document.querySelector('iframe');
  if (iframe) {
    iframe.setAttribute('allow', 'autoplay; encrypted-media; picture-in-picture');
    iframe.style.width = '100%';
    iframe.style.height = '100%';
  }
})();
true;
`;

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
  const windowDims = useWindowDimensions();
  const viewportWidth = width > 0 ? width : windowDims.width;
  const viewportHeight = height > 0 ? height : windowDims.height;

  const playerRef = useRef<YoutubeIframeRef>(null);
  const [isReady, setIsReady] = useState(false);
  const [playerState, setPlayerState] = useState<string>('unstarted');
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

  const playerStateRef = useRef(playerState);
  playerStateRef.current = playerState;
  const hasReachedPlayingRef = useRef(hasReachedPlaying);
  hasReachedPlayingRef.current = hasReachedPlaying;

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
      setPlayerState('unstarted');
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
      setPlayerState('unstarted');
      setHasReachedPlaying(false);
      setDidAutoMuteFallback(false);
    }
  }, [shouldMountPlayer]);

  // Muted-autoplay fallback (~2s): if unmuted autoplay is blocked on Android WebView,
  // silently mute and show the "Tap to unmute" pill so playback starts without gesture.
  useEffect(() => {
    if (
      !shouldPlay ||
      !isReady ||
      !shouldMountPlayer ||
      mutedStart ||
      isMuted ||
      hasUnmutedManually ||
      hasReachedPlaying
    ) {
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      if (cancelled || hasReachedPlayingRef.current) return;
      if (playerStateRef.current === 'playing') return;
      try {
        const currentTime = await playerRef.current?.getCurrentTime();
        if (typeof currentTime === 'number' && currentTime > 0) {
          setHasReachedPlaying(true);
          return;
        }
      } catch {
        // Proceed with muted fallback if time query fails
      }
      if (!cancelled && !hasReachedPlayingRef.current) {
        setIsMuted(true);
        setDidAutoMuteFallback(true);
      }
    }, MUTED_FALLBACK_DELAY_MS);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [
    shouldPlay,
    isReady,
    shouldMountPlayer,
    mutedStart,
    isMuted,
    hasUnmutedManually,
    hasReachedPlaying,
  ]);

  // Idle embed fallback (>3s): if player remains unstarted/idle ("Watch on YouTube")
  // more than 3.5s after ready while active, replace it with the error fallback card.
  useEffect(() => {
    if (!shouldPlay || !isReady || !shouldMountPlayer || hasReachedPlaying) {
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      if (cancelled || hasReachedPlayingRef.current) return;
      const state = playerStateRef.current;
      if (state === 'playing' || state === 'buffering') return;
      try {
        const currentTime = await playerRef.current?.getCurrentTime();
        if (typeof currentTime === 'number' && currentTime > 0) {
          setHasReachedPlaying(true);
          return;
        }
      } catch {
        // Treat idle unreachable player as embed error below
      }
      if (
        !cancelled &&
        !hasReachedPlayingRef.current &&
        playerStateRef.current !== 'playing' &&
        playerStateRef.current !== 'buffering'
      ) {
        setPlayerError("This video can't be played here.");
        setIsReady(false);
      }
    }, IDLE_EMBED_ERROR_DELAY_MS);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [shouldPlay, isReady, shouldMountPlayer, hasReachedPlaying, retryKey]);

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
          if (currentTime > 0 && !hasReachedPlayingRef.current) {
            setHasReachedPlaying(true);
          }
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

  const handleUnmute = useCallback(() => {
    setHasUnmutedManually(true);
    setDidAutoMuteFallback(false);
    setIsMuted(false);
  }, []);

  const handleSingleTap = useCallback(() => {
    if (playerError) return;
    // First tap on an auto-muted playing reel unmutes instead of pausing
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

  const handleStateChange = useCallback(
    (state: string) => {
      setPlayerState(state);
      if (state === 'playing') {
        setHasReachedPlaying(true);
      }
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
    setPlayerState('unstarted');
    setHasReachedPlaying(false);
    setDidAutoMuteFallback(false);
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

  const initialPlayerParams = useMemo(
    () =>
      ({
        autoplay: 1,
        playsinline: 1,
        controls: 0,
        rel: 0,
        modestbranding: 1,
        mute: mutedStart ? 1 : 0,
        preventFullScreen: true,
        iv_load_policy: 3,
        loop: false,
      }) as unknown as InitialPlayerParams,
    [mutedStart]
  );

  const webViewProps = useMemo(
    () => ({
      mediaPlaybackRequiresUserAction: false,
      allowsInlineMediaPlayback: true,
      allowsFullscreenVideo: false,
      setSupportMultipleWindows: false,
      androidLayerType: 'hardware' as const,
      javaScriptEnabled: true,
      domStorageEnabled: true,
      scrollEnabled: false,
      bounces: false,
      injectedJavaScriptBeforeContentLoaded: PLAYER_BRIDGE_SCRIPT,
      injectedJavaScript: PLAYER_CSS_AFTER_LOAD_SCRIPT,
      onError: handleWebViewError,
      onHttpError: handleWebViewError,
    }),
    [handleWebViewError]
  );

  return (
    <View
      style={[styles.container, { width: viewportWidth, height: viewportHeight }]}
    >
      {/* Full-screen YouTube IFrame player (mounted ONLY inside preload window) */}
      <View style={[StyleSheet.absoluteFill, styles.playerWrapper]}>
        {shouldMountPlayer && !playerError ? (
          <YoutubePlayer
            key={`${reel.id}-${retryKey}`}
            ref={playerRef}
            width={viewportWidth}
            height={viewportHeight}
            play={shouldPlay}
            mute={isMuted}
            videoId={reel.id}
            onReady={handlePlayerReady}
            onChangeState={handleStateChange}
            onError={handlePlayerError}
            viewContainerStyle={StyleSheet.absoluteFill}
            webViewStyle={[StyleSheet.absoluteFill, styles.webView]}
            initialPlayerParams={initialPlayerParams}
            webViewProps={webViewProps}
          />
        ) : !playerError ? (
          <Image
            source={{ uri: meta.thumbnailUrl }}
            style={StyleSheet.absoluteFill}
            resizeMode="cover"
          />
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
              isUserPaused
                ? `${meta.title}. Paused. Tap to play, double tap to like.`
                : `${meta.title}. Playing. Tap to pause, double tap to like.`
            }
          >
            {/* Static subtle indicator when paused with reduceMotion enabled */}
            {isUserPaused && reduceMotion ? (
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
        showUnmuteHint={false}
        bottomInset={bottomInset}
        onToggleLike={handleLikeButton}
        onToggleBookmark={handleBookmarkButton}
        onToggleMute={handleToggleMute}
      />

      {/* Bottom-center "Tap to unmute" pill when muted-autoplay fallback or mutedStart is active */}
      {showUnmutePill ? (
        <View
          style={[
            styles.unmutePillContainer,
            { bottom: Math.max(bottomInset, spacing.lg) + 112 },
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
