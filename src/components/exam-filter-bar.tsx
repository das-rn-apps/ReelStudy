import React from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { EXAM_FILTERS } from '@/data/filters';
import { HAIRLINE_WIDTH, MIN_TOUCH_TARGET, radii, spacing } from '@/theme/spacing';
import { typography } from '@/theme/typography';
import { ExamFilter } from '@/types/video';

interface ExamFilterBarProps {
  selectedFilter: ExamFilter;
  onSelectFilter: (filter: ExamFilter) => void;
  fromCache: boolean;
  cacheAgeMs: number | null;
  topOffset: number;
}

function formatCacheLabel(cacheAgeMs: number | null): string {
  if (cacheAgeMs === null) return 'Cached';
  const totalMinutes = Math.floor(cacheAgeMs / 60_000);
  if (totalMinutes < 1) return 'Cached · Just now';
  if (totalMinutes < 60) return `Cached · ${totalMinutes}m ago`;
  const hours = Math.floor(totalMinutes / 60);
  return `Cached · Updated ${hours}h ago`;
}

export function ExamFilterBar({
  selectedFilter,
  onSelectFilter,
  fromCache,
  cacheAgeMs,
  topOffset,
}: ExamFilterBarProps) {
  return (
    <View style={[styles.wrapper, { top: topOffset }]} pointerEvents="box-none">
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {EXAM_FILTERS.map((filter) => {
          const isSelected = filter.id === selectedFilter.id;
          return (
            <Pressable
              key={filter.id}
              onPress={() => onSelectFilter(filter)}
              accessibilityRole="button"
              accessibilityLabel={`Filter: ${filter.label}`}
              accessibilityState={{ selected: isSelected }}
              style={({ pressed }) => [
                styles.chip,
                isSelected ? styles.chipSelected : styles.chipDefault,
                { opacity: pressed ? 0.78 : 1 },
              ]}
            >
              <Text
                style={[
                  styles.chipText,
                  isSelected ? styles.chipTextSelected : styles.chipTextDefault,
                ]}
              >
                {filter.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {fromCache ? (
        <View style={styles.cacheRow} pointerEvents="none">
          <View style={styles.cacheBadge}>
            <Text style={styles.cacheText}>{formatCacheLabel(cacheAgeMs)}</Text>
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: 0,
    right: 0,
    zIndex: 26,
    gap: spacing.xs,
  },
  scrollContent: {
    paddingHorizontal: spacing.md,
    gap: spacing.sm,
    alignItems: 'center',
  },
  chip: {
    minHeight: MIN_TOUCH_TARGET,
    paddingHorizontal: spacing.md + 2,
    borderRadius: radii.pill,
    borderWidth: HAIRLINE_WIDTH,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipDefault: {
    backgroundColor: 'rgba(10, 10, 10, 0.68)',
    borderColor: 'rgba(255, 255, 255, 0.22)',
  },
  chipSelected: {
    backgroundColor: '#6C5CE7',
    borderColor: '#8B7EF0',
  },
  chipText: {
    ...typography.caption,
    fontWeight: '700',
  },
  chipTextDefault: {
    color: 'rgba(255, 255, 255, 0.9)',
  },
  chipTextSelected: {
    color: '#FFFFFF',
  },
  cacheRow: {
    paddingHorizontal: spacing.md,
    alignItems: 'flex-start',
  },
  cacheBadge: {
    backgroundColor: 'rgba(10, 10, 10, 0.66)',
    borderWidth: HAIRLINE_WIDTH,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    borderRadius: radii.pill,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 3,
  },
  cacheText: {
    fontSize: 11,
    fontWeight: '500',
    color: 'rgba(255, 255, 255, 0.78)',
  },
});
