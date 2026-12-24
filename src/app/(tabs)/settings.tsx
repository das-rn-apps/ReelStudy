import React, { useCallback } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import { useFocusEffect } from 'expo-router';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useStudyReelsContext } from '@/context/study-reels-context';
import { useSettings } from '@/hooks/use-settings';
import { YOUTUBE_DAILY_CALL_CEILING } from '@/lib/youtube-config';
import { HAIRLINE_WIDTH, MIN_TOUCH_TARGET, radii, spacing } from '@/theme/spacing';
import { typography } from '@/theme/typography';
import { ContentLanguage } from '@/types/video';

const LANGUAGE_OPTIONS: readonly { id: ContentLanguage; label: string }[] = [
  { id: 'both', label: 'Hindi + English' },
  { id: 'hindi', label: 'Hindi' },
  { id: 'english', label: 'English' },
] as const;

export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const {
    settings,
    colors,
    watchHistory,
    storageError,
    updateSetting,
    clearWatchHistory,
    clearAllData,
  } = useSettings();
  const {
    apiCallsToday,
    blockedCount,
    selectedContentLanguage,
    setContentLanguage,
    refreshApiCallsToday,
    clearApiCache,
    clearBlockedVideos,
  } = useStudyReelsContext();

  useFocusEffect(
    useCallback(() => {
      void refreshApiCallsToday();
    }, [refreshApiCallsToday])
  );

  const appVersion = Constants.expoConfig?.version ?? '1.1.0';

  const handleClearApiCache = useCallback(() => {
    Alert.alert(
      'Clear API cache?',
      'This deletes cached YouTube search feeds and resets the local daily counter on this device. It does not reset Google Cloud quota.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear cache',
          style: 'destructive',
          onPress: () => {
            void clearApiCache().then(() => {
              Alert.alert(
                'API cache cleared',
                'Cached search feeds and local call count were removed.'
              );
            });
          },
        },
      ]
    );
  }, [clearApiCache]);

  const handleClearBlocked = useCallback(() => {
    Alert.alert(
      'Clear blocked videos?',
      'Videos you marked as Not interested may appear in future feeds again.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear blocked',
          style: 'destructive',
          onPress: () => {
            void clearBlockedVideos().then(() => {
              Alert.alert(
                'Blocked list cleared',
                'All hidden videos can appear in your feed again.'
              );
            });
          },
        },
      ]
    );
  }, [clearBlockedVideos]);

  const handleClearHistory = useCallback(() => {
    clearWatchHistory().then(() => {
      Alert.alert(
        'Watch history cleared',
        'Your local watch history is now empty.'
      );
    });
  }, [clearWatchHistory]);

  const handleClearAll = useCallback(() => {
    Alert.alert(
      'Clear all saved data?',
      'This will remove your likes, bookmarks, watch history, blocked videos, preferences, exam filter, onboarding state, and API cache from this device.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear all',
          style: 'destructive',
          onPress: () => {
            void clearAllData();
          },
        },
      ]
    );
  }, [clearAllData]);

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
            Settings
          </Text>
        </View>

        {storageError ? (
          <View
            style={[
              styles.warningCard,
              {
                backgroundColor: colors.warningBg,
                borderColor: colors.warningText,
              },
            ]}
            accessibilityRole="alert"
          >
            <Ionicons
              name="warning-outline"
              size={18}
              color={colors.warningText}
            />
            <Text style={[styles.warningText, { color: colors.warningText }]}>
              Local storage failed on this device. Changes will stay in memory
              for this session only.
            </Text>
          </View>
        ) : null}

        <Text style={[styles.sectionLabel, { color: colors.textMuted }]}>
          Playback
        </Text>
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={styles.settingRow}>
            <View style={styles.settingText}>
              <Text style={[styles.rowTitle, { color: colors.textPrimary }]}>
                Autoplay next reel
              </Text>
              <Text style={[styles.rowDesc, { color: colors.textSecondary }]}>
                Advance automatically when a video ends.
              </Text>
            </View>
            <Switch
              value={settings.autoplayNext}
              onValueChange={(value) => updateSetting('autoplayNext', value)}
              trackColor={{ false: colors.border, true: colors.accent }}
              thumbColor="#FFFFFF"
              accessibilityLabel="Autoplay next reel"
            />
          </View>

          <View
            style={[
              styles.settingRow,
              styles.rowDivider,
              { borderTopColor: colors.border },
            ]}
          >
            <View style={styles.settingText}>
              <Text style={[styles.rowTitle, { color: colors.textPrimary }]}>
                Muted start
              </Text>
              <Text style={[styles.rowDesc, { color: colors.textSecondary }]}>
                Start videos muted with an unmute hint.
              </Text>
            </View>
            <Switch
              value={settings.mutedStart}
              onValueChange={(value) => updateSetting('mutedStart', value)}
              trackColor={{ false: colors.border, true: colors.accent }}
              thumbColor="#FFFFFF"
              accessibilityLabel="Muted start"
            />
          </View>
        </View>

        <Text style={[styles.sectionLabel, { color: colors.textMuted }]}>
          Appearance
        </Text>
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={styles.settingRow}>
            <View style={styles.settingText}>
              <Text style={[styles.rowTitle, { color: colors.textPrimary }]}>
                Dark mode
              </Text>
              <Text style={[styles.rowDesc, { color: colors.textSecondary }]}>
                Recommended for comfortable late-night study.
              </Text>
            </View>
            <Switch
              value={settings.darkMode}
              onValueChange={(value) => updateSetting('darkMode', value)}
              trackColor={{ false: colors.border, true: colors.accent }}
              thumbColor="#FFFFFF"
              accessibilityLabel="Dark mode"
            />
          </View>
        </View>

        <Text style={[styles.sectionLabel, { color: colors.textMuted }]}>
          Content Language
        </Text>
        <View
          style={[
            styles.card,
            styles.languageCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.rowDesc, { color: colors.textSecondary }]}>
            Filters feed searches and blocks other regional/foreign scripts.
          </Text>
          <View style={styles.languageRow}>
            {LANGUAGE_OPTIONS.map((option) => {
              const selected = selectedContentLanguage === option.id;
              return (
                <Pressable
                  key={option.id}
                  onPress={() => setContentLanguage(option.id)}
                  accessibilityRole="button"
                  accessibilityLabel={`Content language: ${option.label}`}
                  accessibilityState={{ selected }}
                  style={({ pressed }) => [
                    styles.languageChip,
                    {
                      backgroundColor: selected
                        ? colors.accent
                        : colors.surfaceElevated,
                      borderColor: selected ? colors.accent : colors.border,
                      opacity: pressed ? 0.8 : 1,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.languageChipText,
                      { color: selected ? '#FFFFFF' : colors.textPrimary },
                    ]}
                    numberOfLines={1}
                  >
                    {option.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <Text style={[styles.sectionLabel, { color: colors.textMuted }]}>
          Data &amp; Quota
        </Text>
        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View
            style={styles.settingRow}
            accessibilityRole="text"
            accessibilityLabel={`API calls today: ${apiCallsToday} of ${YOUTUBE_DAILY_CALL_CEILING}, resets midnight Pacific Time`}
          >
            <View style={styles.settingText}>
              <Text style={[styles.rowTitle, { color: colors.textPrimary }]}>
                API calls today: {apiCallsToday} / {YOUTUBE_DAILY_CALL_CEILING}
              </Text>
              <Text style={[styles.rowDesc, { color: colors.textSecondary }]}>
                Resets midnight PT (matching Google&apos;s quota reset).
              </Text>
            </View>
          </View>

          <Pressable
            onPress={handleClearApiCache}
            accessibilityRole="button"
            accessibilityLabel="Clear API cache"
            style={({ pressed }) => [
              styles.actionRow,
              styles.rowDivider,
              { borderTopColor: colors.border, opacity: pressed ? 0.72 : 1 },
            ]}
          >
            <Ionicons
              name="cloud-outline"
              size={20}
              color={colors.textPrimary}
            />
            <Text
              style={[styles.rowTitle, { color: colors.textPrimary, flex: 1 }]}
            >
              Clear API cache
            </Text>
          </Pressable>

          <View
            style={[
              styles.actionRow,
              styles.rowDivider,
              { borderTopColor: colors.border },
            ]}
            accessibilityRole="text"
            accessibilityLabel={`Blocked videos: ${blockedCount}`}
          >
            <Ionicons
              name="eye-off-outline"
              size={20}
              color={colors.textPrimary}
            />
            <Text
              style={[styles.rowTitle, { color: colors.textPrimary, flex: 1 }]}
            >
              Blocked videos: {blockedCount}
            </Text>
          </View>

          <Pressable
            onPress={handleClearBlocked}
            disabled={blockedCount === 0}
            accessibilityRole="button"
            accessibilityLabel="Clear blocked videos"
            style={({ pressed }) => [
              styles.actionRow,
              styles.rowDivider,
              {
                borderTopColor: colors.border,
                opacity: blockedCount === 0 ? 0.45 : pressed ? 0.72 : 1,
              },
            ]}
          >
            <Ionicons
              name="refresh-outline"
              size={20}
              color={colors.textPrimary}
            />
            <Text
              style={[styles.rowTitle, { color: colors.textPrimary, flex: 1 }]}
            >
              Clear blocked videos
            </Text>
          </Pressable>

          <Pressable
            onPress={handleClearHistory}
            accessibilityRole="button"
            accessibilityLabel="Clear watch history"
            style={({ pressed }) => [
              styles.actionRow,
              styles.rowDivider,
              { borderTopColor: colors.border, opacity: pressed ? 0.72 : 1 },
            ]}
          >
            <Ionicons
              name="time-outline"
              size={20}
              color={colors.textPrimary}
            />
            <Text
              style={[styles.rowTitle, { color: colors.textPrimary, flex: 1 }]}
            >
              Clear watch history
            </Text>
            <Text style={[styles.countBadge, { color: colors.textMuted }]}>
              {watchHistory.length}
            </Text>
          </Pressable>

          <Pressable
            onPress={handleClearAll}
            accessibilityRole="button"
            accessibilityLabel="Clear all saved data"
            style={({ pressed }) => [
              styles.actionRow,
              styles.rowDivider,
              { borderTopColor: colors.border, opacity: pressed ? 0.72 : 1 },
            ]}
          >
            <Ionicons name="trash-outline" size={20} color={colors.danger} />
            <Text style={[styles.rowTitle, { color: colors.danger, flex: 1 }]}>
              Clear all saved data
            </Text>
          </Pressable>
        </View>

        <Text style={[styles.sectionLabel, { color: colors.textMuted }]}>
          About
        </Text>
        <View
          style={[
            styles.card,
            styles.aboutCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={styles.aboutRow}>
            <Text style={[styles.rowTitle, { color: colors.textPrimary }]}>
              StudyReels
            </Text>
            <Text style={[styles.version, { color: colors.textMuted }]}>
              v{appVersion}
            </Text>
          </View>
          <Text style={[styles.aboutBody, { color: colors.textSecondary }]}>
            Feed metadata comes from YouTube Data API v3 search (cached
            locally) and videos play via the official YouTube IFrame embed. No
            account, login, or cloud database is required — likes, bookmarks,
            and preferences stay on your device.
          </Text>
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
    paddingTop: spacing.md,
    gap: spacing.md,
  },
  header: {
    marginBottom: spacing.xs,
  },
  title: {
    ...typography.screenTitle,
  },
  warningCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radii.md,
    borderWidth: HAIRLINE_WIDTH,
  },
  warningText: {
    ...typography.caption,
    flex: 1,
  },
  sectionLabel: {
    ...typography.sectionTitle,
    marginTop: spacing.sm,
    paddingHorizontal: spacing.xs,
  },
  card: {
    borderRadius: radii.lg,
    borderWidth: HAIRLINE_WIDTH,
    overflow: 'hidden',
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    minHeight: MIN_TOUCH_TARGET + 12,
  },
  settingText: {
    flex: 1,
    gap: 2,
  },
  rowDivider: {
    borderTopWidth: HAIRLINE_WIDTH,
  },
  rowTitle: {
    ...typography.rowTitle,
  },
  rowDesc: {
    ...typography.caption,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    minHeight: MIN_TOUCH_TARGET + 8,
  },
  countBadge: {
    ...typography.caption,
    fontWeight: '600',
  },
  aboutCard: {
    padding: spacing.lg,
    gap: spacing.sm,
  },
  aboutRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  version: {
    ...typography.caption,
    fontWeight: '600',
  },
  aboutBody: {
    ...typography.body,
  },
  languageCard: {
    padding: spacing.lg,
    gap: spacing.md,
  },
  languageRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  languageChip: {
    minHeight: MIN_TOUCH_TARGET,
    paddingHorizontal: spacing.md,
    borderRadius: radii.pill,
    borderWidth: HAIRLINE_WIDTH,
    alignItems: 'center',
    justifyContent: 'center',
  },
  languageChipText: {
    ...typography.caption,
    fontWeight: '700',
  },
});
