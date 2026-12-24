import React, { useCallback } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { EXAM_FILTERS } from '@/data/filters';
import { useReduceMotion } from '@/hooks/use-reduce-motion';
import { ThemeColors } from '@/theme/colors';
import { HAIRLINE_WIDTH, MIN_TOUCH_TARGET, radii, spacing } from '@/theme/spacing';
import { typography } from '@/theme/typography';
import { ExamFilter } from '@/types/video';

interface ExamFilterBarProps {
  selectedFilter: ExamFilter;
  onSelectFilter: (filter: ExamFilter) => void;
  colors: ThemeColors;
}

export function ExamFilterBar({
  selectedFilter,
  onSelectFilter,
  colors,
}: ExamFilterBarProps) {
  const reduceMotion = useReduceMotion();

  const handlePress = useCallback(
    (filter: ExamFilter) => {
      if (!reduceMotion) {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(
          () => undefined
        );
      }
      onSelectFilter(filter);
    },
    [onSelectFilter, reduceMotion]
  );

  return (
    <View style={styles.grid}>
      {EXAM_FILTERS.map((filter) => {
        const isSelected = filter.id === selectedFilter.id;
        return (
          <Pressable
            key={filter.id}
            onPress={() => handlePress(filter)}
            accessibilityRole="button"
            accessibilityLabel={`Filter: ${filter.label}`}
            accessibilityState={{ selected: isSelected }}
            style={({ pressed }) => [
              styles.chip,
              {
                backgroundColor: isSelected ? colors.accent : colors.surface,
                borderColor: isSelected ? colors.accent : colors.border,
                opacity: pressed ? 0.78 : 1,
              },
            ]}
          >
            {isSelected ? (
              <Ionicons name="checkmark-circle" size={15} color="#FFFFFF" />
            ) : null}
            <Text
              style={[
                styles.chipText,
                { color: isSelected ? '#FFFFFF' : colors.textPrimary },
              ]}
            >
              {filter.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  chip: {
    flexDirection: 'row',
    gap: spacing.xs,
    minHeight: MIN_TOUCH_TARGET,
    minWidth: MIN_TOUCH_TARGET,
    paddingHorizontal: spacing.md + 4,
    borderRadius: radii.pill,
    borderWidth: HAIRLINE_WIDTH,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipText: {
    ...typography.caption,
    fontWeight: '700',
  },
});
