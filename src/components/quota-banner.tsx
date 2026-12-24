import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { radii, spacing } from '@/theme/spacing';
import { typography } from '@/theme/typography';

interface QuotaBannerProps {
  topOffset: number;
}

export function QuotaBanner({ topOffset }: QuotaBannerProps) {
  return (
    <View
      style={[styles.wrapper, { top: topOffset }]}
      accessibilityLiveRegion="polite"
      accessibilityRole="alert"
    >
      <View style={styles.banner}>
        <Ionicons name="hourglass-outline" size={15} color="#C4B5FD" />
        <Text style={styles.text}>
          Daily quota reached — showing cached reels
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: spacing.md,
    right: spacing.md,
    zIndex: 29,
    alignItems: 'center',
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    backgroundColor: 'rgba(24, 20, 36, 0.92)',
    borderColor: 'rgba(167, 139, 250, 0.45)',
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radii.pill,
  },
  text: {
    ...typography.caption,
    color: '#DDD6FE',
    fontWeight: '600',
  },
});
