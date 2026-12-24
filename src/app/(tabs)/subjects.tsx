import React, { useCallback } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ExamFilterBar } from '@/components/exam-filter-bar';
import { useStudyReelsContext } from '@/context/study-reels-context';
import { useSettings } from '@/hooks/use-settings';
import { HAIRLINE_WIDTH, MIN_TOUCH_TARGET, radii, spacing } from '@/theme/spacing';
import { typography } from '@/theme/typography';
import { ExamFilter, SUBJECTS, Subject } from '@/types/video';

const SUBJECT_ICONS: Record<Subject, keyof typeof Ionicons.glyphMap> = {
  Math: 'calculator-outline',
  Physics: 'planet-outline',
  Chemistry: 'flask-outline',
  Biology: 'leaf-outline',
  Coding: 'code-slash-outline',
  History: 'time-outline',
  English: 'book-outline',
  'Exam Prep': 'school-outline',
};

export default function SubjectsScreen() {
  const router = useRouter();
  const { colors } = useSettings();
  const { selectedExamFilter, setExamFilter } = useStudyReelsContext();

  // Two-step UX: selecting a Class/Exam updates state only (NO auto-navigation)
  const handleSelectExamFilter = useCallback(
    (filter: ExamFilter) => {
      setExamFilter(filter);
    },
    [setExamFilter]
  );

  return (
    <SafeAreaView
      style={[styles.safe, { backgroundColor: colors.background }]}
      edges={['top']}
    >
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Text style={[styles.title, { color: colors.textPrimary }]}>
            Filters &amp; Subjects
          </Text>
          <View
            style={[
              styles.summaryPill,
              {
                backgroundColor: colors.accentSoft,
                borderColor: colors.accent,
              },
            ]}
          >
            <Ionicons name="funnel-outline" size={14} color={colors.accent} />
            <Text style={[styles.summaryText, { color: colors.accent }]}>
              {selectedExamFilter.label} • All subjects
            </Text>
          </View>
        </View>

        <Text style={[styles.sectionLabel, { color: colors.textMuted }]}>
          1. Choose Class / Exam
        </Text>
        <Text style={[styles.helperText, { color: colors.textSecondary }]}>
          Selected class/exam is applied when you open a subject.
        </Text>
        <View style={styles.filterSection}>
          <ExamFilterBar
            selectedFilter={selectedExamFilter}
            onSelectFilter={handleSelectExamFilter}
            colors={colors}
          />
        </View>

        <Text style={[styles.sectionLabel, { color: colors.textMuted }]}>
          2. Choose Subject
        </Text>

        <Pressable
          onPress={() => router.push('/feed')}
          accessibilityRole="button"
          accessibilityLabel={`Open All Subjects reels for ${selectedExamFilter.label}`}
          style={({ pressed }) => [
            styles.allSubjectsCard,
            {
              backgroundColor: colors.surface,
              borderColor: colors.accent,
              opacity: pressed ? 0.8 : 1,
            },
          ]}
        >
          <View
            style={[
              styles.iconCircle,
              { backgroundColor: colors.accentSoft },
            ]}
          >
            <Ionicons name="apps-outline" size={20} color={colors.accent} />
          </View>
          <View style={styles.allSubjectsMeta}>
            <Text style={[styles.cardTitle, { color: colors.textPrimary, marginTop: 0 }]}>
              All Subjects
            </Text>
            <Text style={[styles.cardHint, { color: colors.textSecondary }]}>
              {selectedExamFilter.label}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={colors.accent} />
        </Pressable>

        <View style={styles.grid}>
          {SUBJECTS.map((subject) => (
            <Pressable
              key={subject}
              onPress={() =>
                router.push(`/feed?subject=${encodeURIComponent(subject)}`)
              }
              accessibilityRole="button"
              accessibilityLabel={`${subject} reels for ${selectedExamFilter.label}`}
              style={({ pressed }) => [
                styles.card,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  opacity: pressed ? 0.78 : 1,
                },
              ]}
            >
              <View
                style={[
                  styles.iconCircle,
                  { backgroundColor: colors.accentSoft },
                ]}
              >
                <Ionicons
                  name={SUBJECT_ICONS[subject]}
                  size={20}
                  color={colors.accent}
                />
              </View>
              <Text
                style={[styles.cardTitle, { color: colors.textPrimary }]}
                numberOfLines={1}
              >
                {subject}
              </Text>
              <Text style={[styles.cardHint, { color: colors.textMuted }]}>
                {selectedExamFilter.label}
              </Text>
            </Pressable>
          ))}
        </View>

        <Pressable
          onPress={() =>
            router.push({ pathname: '/feed', params: { shuffle: '1' } })
          }
          accessibilityRole="button"
          accessibilityLabel={`Shuffle reels for ${selectedExamFilter.label}`}
          style={({ pressed }) => [
            styles.shuffleButton,
            { backgroundColor: colors.accent, opacity: pressed ? 0.84 : 1 },
          ]}
        >
          <Ionicons name="shuffle-outline" size={20} color="#FFFFFF" />
          <Text style={styles.shuffleButtonText}>Shuffle Reels</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  content: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xxxl,
  },
  header: {
    gap: spacing.sm,
    marginBottom: spacing.lg,
  },
  title: {
    ...typography.screenTitle,
  },
  summaryPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    borderWidth: HAIRLINE_WIDTH,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
  },
  summaryText: {
    ...typography.caption,
    fontWeight: '700',
  },
  sectionLabel: {
    ...typography.sectionTitle,
    marginBottom: spacing.xs,
    marginTop: spacing.sm,
  },
  helperText: {
    ...typography.caption,
    marginBottom: spacing.sm,
  },
  filterSection: {
    marginBottom: spacing.xl,
  },
  allSubjectsCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderRadius: radii.lg,
    borderWidth: HAIRLINE_WIDTH,
    padding: spacing.md + 2,
    marginTop: spacing.xs,
    marginBottom: spacing.md,
    minHeight: MIN_TOUCH_TARGET + 16,
  },
  allSubjectsMeta: {
    flex: 1,
    gap: 2,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  card: {
    width: '47.5%',
    minHeight: MIN_TOUCH_TARGET * 2.2,
    borderRadius: radii.lg,
    borderWidth: HAIRLINE_WIDTH,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  iconCircle: {
    width: 38,
    height: 38,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: {
    ...typography.rowTitle,
    marginTop: spacing.xs,
  },
  cardHint: {
    ...typography.caption,
  },
  shuffleButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    minHeight: MIN_TOUCH_TARGET + 4,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.xl,
    marginTop: spacing.xl,
  },
  shuffleButtonText: {
    ...typography.rowTitle,
    color: '#FFFFFF',
  },
});
