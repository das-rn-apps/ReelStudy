import React, { useMemo } from 'react';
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
import { getSubjectCounts } from '@/data/videos';
import { useSettings } from '@/hooks/use-settings';
import { HAIRLINE_WIDTH, MIN_TOUCH_TARGET, radii, spacing } from '@/theme/spacing';
import { typography } from '@/theme/typography';
import { Subject } from '@/types/video';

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
  const items = useMemo(() => getSubjectCounts(), []);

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
            Subjects
          </Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            Browse bite-sized study reels by topic.
          </Text>
        </View>

        <View style={styles.grid}>
          {items.map(({ subject, count }) => (
            <Pressable
              key={subject}
              onPress={() =>
                router.push({ pathname: '/feed', params: { subject } })
              }
              accessibilityRole="button"
              accessibilityLabel={`${subject}, ${count} ${count === 1 ? 'reel' : 'reels'}`}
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
              <Text style={[styles.cardCount, { color: colors.textMuted }]}>
                {count} {count === 1 ? 'reel' : 'reels'}
              </Text>
            </Pressable>
          ))}
        </View>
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
    gap: spacing.xs,
    marginBottom: spacing.xl,
  },
  title: {
    ...typography.screenTitle,
  },
  subtitle: {
    ...typography.body,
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
  cardCount: {
    ...typography.caption,
  },
});
