import React, { useEffect, useRef } from 'react';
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
}

export function LoadingSkeleton({
  thumbnailUrl,
  reduceMotion,
  showSpinner = true,
}: LoadingSkeletonProps) {
  const pulse = useRef(new Animated.Value(0.35)).current;

  useEffect(() => {
    if (reduceMotion) {
      pulse.setValue(0.45);
      return;
    }

    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 0.65,
          duration: 750,
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0.3,
          duration: 750,
          useNativeDriver: true,
        }),
      ])
    );
    anim.start();
    return () => anim.stop();
  }, [pulse, reduceMotion]);

  return (
    <View style={[StyleSheet.absoluteFill, styles.container]} pointerEvents="none">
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
      {showSpinner ? (
        <View style={[StyleSheet.absoluteFill, styles.center]}>
          <ActivityIndicator size="large" color="#FFFFFF" />
        </View>
      ) : null}
    </View>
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
