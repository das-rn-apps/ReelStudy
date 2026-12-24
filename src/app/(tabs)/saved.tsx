import React, { useCallback, useMemo } from 'react';
import {
  FlatList,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { EmptyState } from '@/components/empty-state';
import { SubjectChip } from '@/components/subject-chip';
import { STUDY_REELS } from '@/data/videos';
import { useBookmarks } from '@/hooks/use-bookmarks';
import { useReduceMotion } from '@/hooks/use-reduce-motion';
import { useSettings } from '@/hooks/use-settings';
import { HAIRLINE_WIDTH, MIN_TOUCH_TARGET, radii, spacing } from '@/theme/spacing';
import { typography } from '@/theme/typography';
import { StudyReel } from '@/types/video';

export default function SavedScreen() {
  const router = useRouter();
  const { colors } = useSettings();
  const { bookmarks, toggleBookmark } = useBookmarks();
  const reduceMotion = useReduceMotion();

  const savedReels = useMemo(() => {
    const byId = new Map(STUDY_REELS.map((reel) => [reel.id, reel]));
    return bookmarks
      .map((id) => byId.get(id))
      .filter((reel): reel is StudyReel => reel !== undefined);
  }, [bookmarks]);

  const handleRemove = useCallback(
    (id: string) => {
      toggleBookmark(id);
      if (!reduceMotion) {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(
          () => undefined
        );
      }
    },
    [toggleBookmark, reduceMotion]
  );

  const renderItem = useCallback(
    ({ item }: { item: StudyReel }) => (
      <Pressable
        onPress={() =>
          router.push({
            pathname: '/feed',
            params: { source: 'saved', startId: item.id },
          })
        }
        accessibilityRole="button"
        accessibilityLabel={`Open saved reel: ${item.title} by ${item.author}`}
        style={({ pressed }) => [
          styles.row,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
            opacity: pressed ? 0.8 : 1,
          },
        ]}
      >
        <Image
          source={{ uri: item.thumbnailUrl }}
          style={styles.thumbnail}
          resizeMode="cover"
        />
        <View style={styles.meta}>
          <Text
            style={[styles.rowTitle, { color: colors.textPrimary }]}
            numberOfLines={2}
          >
            {item.title}
          </Text>
          <Text
            style={[styles.rowAuthor, { color: colors.textSecondary }]}
            numberOfLines={1}
          >
            @{item.author} · {item.durationLabel}
          </Text>
          <SubjectChip
            label={item.subject}
            accent
            backgroundColor={colors.accentSoft}
            borderColor={colors.border}
            textColor={colors.accent}
          />
        </View>
        <Pressable
          onPress={() => handleRemove(item.id)}
          accessibilityRole="button"
          accessibilityLabel={`Remove ${item.title} from saved`}
          style={({ pressed }) => [
            styles.removeBtn,
            { opacity: pressed ? 0.6 : 1 },
          ]}
        >
          <Ionicons name="bookmark" size={20} color={colors.accent} />
        </Pressable>
      </Pressable>
    ),
    [colors, handleRemove, router]
  );

  return (
    <SafeAreaView
      style={[styles.safe, { backgroundColor: colors.background }]}
      edges={['top']}
    >
      <View style={styles.header}>
        <Text style={[styles.title, { color: colors.textPrimary }]}>Saved</Text>
        <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
          {savedReels.length} {savedReels.length === 1 ? 'bookmark' : 'bookmarks'}
        </Text>
      </View>

      {savedReels.length === 0 ? (
        <EmptyState
          icon="bookmark-outline"
          title="No saved reels yet"
          message="Tap the bookmark icon on any reel to keep it handy for quick revision."
          colors={colors}
          ctaLabel="Browse reels"
          onPressCta={() => router.navigate('/')}
        />
      ) : (
        <FlatList
          data={savedReels}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  header: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
    gap: spacing.xs,
  },
  title: {
    ...typography.screenTitle,
  },
  subtitle: {
    ...typography.body,
  },
  listContent: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xxxl,
    gap: spacing.md,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radii.lg,
    borderWidth: HAIRLINE_WIDTH,
    padding: spacing.sm + 2,
    gap: spacing.md,
  },
  thumbnail: {
    width: 96,
    height: 72,
    borderRadius: radii.md,
    backgroundColor: '#1C1C20',
  },
  meta: {
    flex: 1,
    gap: spacing.xs,
  },
  rowTitle: {
    ...typography.rowTitle,
    fontSize: 14,
    lineHeight: 18,
  },
  rowAuthor: {
    ...typography.caption,
  },
  removeBtn: {
    minWidth: MIN_TOUCH_TARGET,
    minHeight: MIN_TOUCH_TARGET,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
