import React, { useEffect, useRef } from 'react';
import {
  ActivityIndicator,
  Animated,
  Image,
  StyleSheet,
  View,
} from 'react-native';

interface LoadingSkeletonProps {
  thumbnailUrl: string;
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
    <View style={styles.container} pointerEvents="none">
      <Image
        source={{ uri: thumbnailUrl }}
        style={StyleSheet.absoluteFill}
        resizeMode="cover"
        blurRadius={8}
      />
      <Animated.View style={[styles.scrim, { opacity: pulse }]} />
      {showSpinner ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#FFFFFF" />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#0A0A0A',
  },
  scrim: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#000000',
  },
  center: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
