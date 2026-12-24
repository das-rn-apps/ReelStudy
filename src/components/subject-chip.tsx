import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { HAIRLINE_WIDTH, radii, spacing } from '@/theme/spacing';
import { typography } from '@/theme/typography';
import { Subject } from '@/types/video';

interface SubjectChipProps {
  label: Subject | string;
  onOverlay?: boolean;
  accent?: boolean;
  borderColor?: string;
  backgroundColor?: string;
  textColor?: string;
}

export function SubjectChip({
  label,
  onOverlay = false,
  accent = false,
  borderColor,
  backgroundColor,
  textColor,
}: SubjectChipProps) {
  const resolvedBg =
    backgroundColor ??
    (onOverlay
      ? 'rgba(108, 92, 231, 0.28)'
      : accent
        ? 'rgba(108, 92, 231, 0.16)'
        : 'rgba(255, 255, 255, 0.08)');
  const resolvedBorder =
    borderColor ??
    (onOverlay
      ? 'rgba(162, 155, 254, 0.55)'
      : accent
        ? 'rgba(108, 92, 231, 0.45)'
        : 'rgba(255, 255, 255, 0.16)');
  const resolvedText = textColor ?? (onOverlay ? '#FFFFFF' : '#E4E4E7');

  return (
    <View
      style={[
        styles.chip,
        { backgroundColor: resolvedBg, borderColor: resolvedBorder },
      ]}
    >
      <Text style={[styles.text, { color: resolvedText }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: spacing.xs,
    borderRadius: radii.pill,
    borderWidth: HAIRLINE_WIDTH,
  },
  text: {
    ...typography.chip,
  },
});
