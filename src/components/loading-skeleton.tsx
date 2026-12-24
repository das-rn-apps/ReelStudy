import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Image,
  StyleSheet,
  View,
} from 'react-native';

interface LoadingSkeletonProps {
  thumbnailUrl?: string;
  reduceMotion: boolean;
  showSpinner?: boolean;
  visible?: boolean;
}

export function LoadingSkeleton({
  thumbnailUrl,
  reduceMotion,
  showSpinner = true,
  visible = true,
}: LoadingSkeletonProps) {
  const pulse = useRef(new Animated.Value(0.28)).current;
  const fade = useRef(new Animated.Value(visible ? 1 : 0)).current;
  const [mounted, setMounted] = useState(visible);

  useEffect(() => {
    if (visible) {
      setMounted(true);
      fade.setValue(1);
      return;
    }

    if (reduceMotion) {
      fade.setValue(0);
      setMounted(false);
      return;
    }

    const anim = Animated.timing(fade, {
      toValue: 0,
      duration: 180,
      useNativeDriver: true,
    });
    anim.start(({ finished }) => {
      if (finished) {
        setMounted(false);
      }
    });
    return () => anim.stop();
  }, [visible, reduceMotion, fade]);

  useEffect(() => {
    if (!visible || reduceMotion) {
      pulse.setValue(0.28);
      return;
    }

    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 0.45,
          duration: 600,
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0.22,
          duration: 600,
          useNativeDriver: true,
        }),
      ])
    );
    anim.start();
    return () => anim.stop();
  }, [visible, pulse, reduceMotion]);

  if (!mounted) {
    return null;
  }

  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, styles.container, { opacity: fade }]}
      pointerEvents="none"
    >
      {thumbnailUrl ? (
        <Image
          source={{ uri: thumbnailUrl }}
          style={StyleSheet.absoluteFill}
          resizeMode="cover"
          blurRadius={8}
        />
      ) : (
        <View style={[StyleSheet.absoluteFill, styles.placeholderBars]}>
          <View style={styles.placeholderMedia} />
          <View style={styles.placeholderLineShort} />
          <View style={styles.placeholderLineLong} />
          <View style={styles.placeholderChip} />
        </View>
      )}
      <Animated.View
        style={[StyleSheet.absoluteFill, styles.scrim, { opacity: pulse }]}
      />
      {showSpinner && visible ? (
        <View style={[StyleSheet.absoluteFill, styles.center]}>
          <ActivityIndicator size="large" color="#FFFFFF" />
        </View>
      ) : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#0A0A0A',
    justifyContent: 'flex-end',
  },
  placeholderBars: {
    justifyContent: 'flex-end',
    paddingHorizontal: 16,
    paddingBottom: 32,
    gap: 10,
  },
  placeholderMedia: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: '30%',
    height: '32%',
    backgroundColor: '#18181B',
  },
  placeholderLineShort: {
    width: '36%',
    height: 12,
    borderRadius: 6,
    backgroundColor: '#27272A',
  },
  placeholderLineLong: {
    width: '72%',
    height: 16,
    borderRadius: 6,
    backgroundColor: '#27272A',
  },
  placeholderChip: {
    width: 82,
    height: 22,
    borderRadius: 999,
    backgroundColor: '#27272A',
  },
  scrim: {
    backgroundColor: '#000000',
  },
  center: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
