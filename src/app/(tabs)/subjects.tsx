import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { ExamFilterBar } from '@/components/exam-filter-bar';
import { useStudyReelsContext } from '@/context/study-reels-context';
import { TOPIC_FILTERS } from '@/data/filters';
import { useNetworkStatus } from '@/hooks/use-network-status';
import { useSettings } from '@/hooks/use-settings';
import { fetchSearchReels, getYouTubeApiKey } from '@/lib/youtube-api';
import {
  getPacificDayKey,
  YOUTUBE_DAILY_CALL_CEILING,
} from '@/lib/youtube-config';
import {
  buildSearchQuery,
  getSubjectCacheKey,
  getTopicCacheKey,
} from '@/lib/youtube-query';
import {
  getApiCallsStorageKey,
  getApiFeedStorageKey,
  getApiQuotaLatchedStorageKey,
  getJSON,
  setJSON,
} from '@/storage/local';
import { HAIRLINE_WIDTH, MIN_TOUCH_TARGET, radii, spacing } from '@/theme/spacing';
import { typography } from '@/theme/typography';
import { ApiFeedCacheEntry, ExamFilter, SUBJECTS, Subject } from '@/types/video';

const SUBJECT_ICONS: Partial<Record<Subject, keyof typeof Ionicons.glyphMap>> = {
  Math: 'calculator-outline',
  Physics: 'planet-outline',
  Chemistry: 'flask-outline',
  Biology: 'leaf-outline',
  Science: 'nuclear-outline',
  EVS: 'earth-outline',
  English: 'book-outline',
  Hindi: 'language-outline',
  History: 'time-outline',
  Geography: 'map-outline',
  Polity: 'business-outline',
  Economics: 'trending-up-outline',
  Computer: 'desktop-outline',
  Coding: 'code-slash-outline',
  GK: 'bulb-outline',
  Reasoning: 'extension-puzzle-outline',
  'Exam Prep': 'school-outline',
};

export default function SubjectsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useSettings();
  const { isOffline } = useNetworkStatus();
  const {
    selectedExamFilter,
    selectedContentLanguage,
    blockedIds,
    setExamFilter,
    recordApiCallAttempt,
    latchDailyQuotaReached,
    bumpFeedRefreshNonce,
    refreshApiCallsToday,
  } = useStudyReelsContext();

  const [refreshing, setRefreshing] = useState(false);

  // Two-step UX: selecting a Class/Exam updates state only (NO auto-navigation)
  const handleSelectExamFilter = useCallback(
    (filter: ExamFilter) => {
      setExamFilter(filter);
    },
    [setExamFilter]
  );

  const performForceRefresh = useCallback(async () => {
    const dayKey = getPacificDayKey();
    const [storedCalls, latchedRaw] = await Promise.all([
      getJSON<number>(getApiCallsStorageKey(dayKey)),
      getJSON<boolean>(getApiQuotaLatchedStorageKey(dayKey)),
    ]);
    const calls =
      typeof storedCalls === 'number' && Number.isFinite(storedCalls)
        ? storedCalls
        : 0;
    if (latchedRaw === true || calls >= YOUTUBE_DAILY_CALL_CEILING) {
      void refreshApiCallsToday();
      Alert.alert(
        'Daily quota reached',
        'Daily quota reached — showing cached reels.'
      );
      return;
    }

    setRefreshing(true);
    try {
      // Increment PT counter BEFORE issuing fetch()
      await recordApiCallAttempt();

      const query = buildSearchQuery(selectedExamFilter);
      const result = await fetchSearchReels({
        query,
        examFilter: selectedExamFilter,
        contentLanguage: selectedContentLanguage,
        blockedIds,
      });

      if (result.ok) {
        const storageKey = getApiFeedStorageKey(
          selectedExamFilter.id,
          getSubjectCacheKey(undefined),
          getTopicCacheKey(undefined),
          selectedContentLanguage
        );
        const entry: ApiFeedCacheEntry = {
          fetchedAt: Date.now(),
          items: result.items,
        };
        await setJSON(storageKey, entry);
        bumpFeedRefreshNonce();
        Alert.alert(
          'Reels refreshed',
          `Loaded ${result.items.length} study reels for ${selectedExamFilter.label}.`
        );
        return;
      }

      if (result.error.kind === 'quota_exceeded') {
        await latchDailyQuotaReached();
        Alert.alert(
          'Daily quota reached',
          'Daily quota reached — showing cached reels.'
        );
        return;
      }

      if (result.error.kind === 'rate_limited') {
        Alert.alert('Rate limit reached', result.error.message);
        return;
      }

      Alert.alert('Could not refresh reels', result.error.message);
    } finally {
      setRefreshing(false);
    }
  }, [
    selectedExamFilter,
    selectedContentLanguage,
    blockedIds,
    recordApiCallAttempt,
    latchDailyQuotaReached,
    bumpFeedRefreshNonce,
    refreshApiCallsToday,
  ]);

  const handleRefreshReels = useCallback(async () => {
    if (refreshing) return;

    const apiKey = getYouTubeApiKey();
    if (!apiKey) {
      Alert.alert(
        'YouTube API key not configured',
        'Add EXPO_PUBLIC_YOUTUBE_API_KEY to .env and restart Expo with: npx expo start -c'
      );
      return;
    }

    const dayKey = getPacificDayKey();
    const [storedCalls, latchedRaw] = await Promise.all([
      getJSON<number>(getApiCallsStorageKey(dayKey)),
      getJSON<boolean>(getApiQuotaLatchedStorageKey(dayKey)),
    ]);
    const calls =
      typeof storedCalls === 'number' && Number.isFinite(storedCalls)
        ? storedCalls
        : 0;
    if (latchedRaw === true || calls >= YOUTUBE_DAILY_CALL_CEILING) {
      void refreshApiCallsToday();
      Alert.alert(
        'Daily quota reached',
        'Daily quota reached — showing cached reels.'
      );
      return;
    }

    if (isOffline) {
      Alert.alert(
        "You're offline",
        'Connect to internet to refresh reels. Existing cached reels stay available.'
      );
      return;
    }

    Alert.alert(
      'Refresh reels?',
      `Refresh uses 1 API call. Today: ${calls} / ${YOUTUBE_DAILY_CALL_CEILING} used. Continue?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Refresh',
          onPress: () => {
            void performForceRefresh();
          },
        },
      ]
    );
  }, [refreshing, isOffline, performForceRefresh, refreshApiCallsToday]);

  return (
    <SafeAreaView
      style={[styles.safe, { backgroundColor: colors.background }]}
      edges={['top', 'left', 'right']}
    >
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Math.max(insets.bottom, spacing.lg) + 24 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Text style={[styles.title, { color: colors.textPrimary }]}>
            Filters &amp; Subjects
          </Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            Pick class/exam, then a subject. Only study reels.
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

          <Pressable
            onPress={() => void handleRefreshReels()}
            disabled={refreshing}
            accessibilityRole="button"
            accessibilityLabel={`Refresh reels for ${selectedExamFilter.label}`}
            style={({ pressed }) => [
              styles.refreshButton,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                opacity: pressed || refreshing ? 0.72 : 1,
              },
            ]}
          >
            {refreshing ? (
              <ActivityIndicator size="small" color={colors.accent} />
            ) : (
              <Ionicons name="refresh-outline" size={18} color={colors.accent} />
            )}
            <Text style={[styles.refreshButtonText, { color: colors.textPrimary }]}>
              {refreshing ? 'Refreshing...' : 'Refresh reels'}
            </Text>
          </Pressable>
        </View>

        <Text style={[styles.sectionLabel, { color: colors.textMuted }]}>
          1. Choose Class / Exam
        </Text>
        <Text style={[styles.helperText, { color: colors.textSecondary }]}>
          Selected class/exam is applied when you open a subject or topic.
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
            <Text
              style={[
                styles.cardTitle,
                { color: colors.textPrimary, marginTop: 0 },
              ]}
            >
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
                  name={SUBJECT_ICONS[subject] ?? 'book-outline'}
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

        <Text
          style={[
            styles.sectionLabel,
            styles.topicSectionLabel,
            { color: colors.textMuted },
          ]}
        >
          3. Quick Topics
        </Text>
        <View style={styles.topicGrid}>
          {TOPIC_FILTERS.map((topic) => (
            <Pressable
              key={topic.id}
              onPress={() =>
                router.push({
                  pathname: '/feed',
                  params: { topic: topic.id },
                })
              }
              accessibilityRole="button"
              accessibilityLabel={`${topic.label} reels for ${selectedExamFilter.label}`}
              style={({ pressed }) => [
                styles.topicChip,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  opacity: pressed ? 0.78 : 1,
                },
              ]}
            >
              <Ionicons
                name="flash-outline"
                size={15}
                color={colors.accent}
              />
              <Text style={[styles.topicChipText, { color: colors.textPrimary }]}>
                {topic.label}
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
    paddingTop: spacing.md,
  },
  header: {
    gap: spacing.sm,
    marginBottom: spacing.lg,
  },
  title: {
    ...typography.screenTitle,
  },
  subtitle: {
    ...typography.body,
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
  refreshButton: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    minHeight: MIN_TOUCH_TARGET,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.pill,
    borderWidth: HAIRLINE_WIDTH,
    marginTop: spacing.xs,
  },
  refreshButtonText: {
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
    minHeight: MIN_TOUCH_TARGET * 2.1,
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
  topicSectionLabel: {
    marginTop: spacing.xl,
    marginBottom: spacing.sm,
  },
  topicGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  topicChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    minHeight: MIN_TOUCH_TARGET,
    minWidth: MIN_TOUCH_TARGET,
    paddingHorizontal: spacing.md + 4,
    borderRadius: radii.pill,
    borderWidth: HAIRLINE_WIDTH,
  },
  topicChipText: {
    ...typography.caption,
    fontWeight: '700',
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
