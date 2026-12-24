import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { radii, spacing } from '@/theme/spacing';
import { typography } from '@/theme/typography';

interface OfflineBannerProps {
  topOffset: number;
}

export function OfflineBanner({ topOffset }: OfflineBannerProps) {
  return (
    <View
      style={[styles.wrapper, { top: topOffset }]}
      accessibilityLiveRegion="polite"
      accessibilityRole="alert"
    >
      <View style={styles.banner}>
        <Ionicons name="cloud-offline-outline" size={16} color="#FCD34D" />
        <Text style={styles.text}>You&apos;re offline. Videos may not play.</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: spacing.md,
    right: spacing.md,
    zIndex: 30,
    alignItems: 'center',
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: 'rgba(20, 20, 24, 0.92)',
    borderColor: 'rgba(252, 211, 77, 0.35)',
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radii.pill,
  },
  text: {
    ...typography.caption,
    color: '#FCD34D',
    fontWeight: '600',
  },
});
