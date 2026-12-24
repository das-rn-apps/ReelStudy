import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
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
import { useBookmarks } from '@/hooks/use-bookmarks';
import { useReduceMotion } from '@/hooks/use-reduce-motion';
import { useSettings } from '@/hooks/use-settings';
import { HAIRLINE_WIDTH, MIN_TOUCH_TARGET, radii, spacing } from '@/theme/spacing';
import { typography } from '@/theme/typography';
import { getYouTubeThumbnailUrl } from '@/types/video';

export default function SavedScreen() {
  const router = useRouter();
  const { colors } = useSettings();
  const {
    bookmarks,
    savedReelsMeta,
    toggleBookmark,
    refreshSavedMetaViaOEmbed,
  } = useBookmarks();
  const reduceMotion = useReduceMotion();
  const [refreshingId, setRefreshingId] = useState<string | null>(null);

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

  const handleRefreshInfo = useCallback(
    async (id: string) => {
      setRefreshingId(id);
      const ok = await refreshSavedMetaViaOEmbed(id);
      setRefreshingId((curr) => (curr === id ? null : curr));
      if (!ok) {
        Alert.alert(
          'Could not refresh info',
          'YouTube oEmbed metadata could not be fetched right now. Check your connection and try again.'
        );
      }
    },
    [refreshSavedMetaViaOEmbed]
  );

  const renderItem = useCallback(
    ({ item: id }: { item: string }) => {
      const reel = savedReelsMeta[id];

      // Orphaned bookmark without snapshot metadata — never hide it
      if (!reel) {
        const isRefreshing = refreshingId === id;
        return (
          <View
            style={[
              styles.row,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}
          >
            <Image
              source={{ uri: getYouTubeThumbnailUrl(id) }}
              style={styles.thumbnail}
              resizeMode="cover"
            />
            <View style={styles.meta}>
              <Text
                style={[styles.rowTitle, { color: colors.textPrimary }]}
                numberOfLines={1}
              >
                {id}
              </Text>
              <Text
                style={[styles.rowAuthor, { color: colors.textSecondary }]}
                numberOfLines={1}
              >
                Saved video metadata unavailable
              </Text>
              <Pressable
                onPress={() => void handleRefreshInfo(id)}
                disabled={isRefreshing}
                accessibilityRole="button"
                accessibilityLabel={`Refresh info for video ${id}`}
                style={({ pressed }) => [
                  styles.refreshBtn,
                  {
                    backgroundColor: colors.accentSoft,
                    borderColor: colors.border,
                    opacity: pressed || isRefreshing ? 0.7 : 1,
                  },
                ]}
              >
                {isRefreshing ? (
                  <ActivityIndicator size="small" color={colors.accent} />
                ) : (
                  <Ionicons
                    name="refresh-outline"
                    size={14}
                    color={colors.accent}
                  />
                )}
                <Text style={[styles.refreshText, { color: colors.accent }]}>
                  Refresh info
                </Text>
              </Pressable>
            </View>
            <Pressable
              onPress={() => handleRemove(id)}
              accessibilityRole="button"
              accessibilityLabel={`Remove ${id} from saved`}
              style={({ pressed }) => [
                styles.removeBtn,
                { opacity: pressed ? 0.6 : 1 },
              ]}
            >
              <Ionicons name="bookmark" size={20} color={colors.accent} />
            </Pressable>
          </View>
        );
      }

      return (
        <Pressable
          onPress={() =>
            router.push({
              pathname: '/feed',
              params: { source: 'saved', startId: reel.id },
            })
          }
          accessibilityRole="button"
          accessibilityLabel={`Open saved reel: ${reel.title} by ${reel.author}`}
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
            source={{ uri: reel.thumbnailUrl }}
            style={styles.thumbnail}
            resizeMode="cover"
          />
          <View style={styles.meta}>
            <Text
              style={[styles.rowTitle, { color: colors.textPrimary }]}
              numberOfLines={2}
            >
              {reel.title}
            </Text>
            <Text
              style={[styles.rowAuthor, { color: colors.textSecondary }]}
              numberOfLines={1}
            >
              @{reel.author}
              {reel.durationLabel ? ` · ${reel.durationLabel}` : ''}
            </Text>
            <SubjectChip
              label={reel.subject}
              accent
              backgroundColor={colors.accentSoft}
              borderColor={colors.border}
              textColor={colors.accent}
            />
          </View>
          <Pressable
            onPress={() => handleRemove(reel.id)}
            accessibilityRole="button"
            accessibilityLabel={`Remove ${reel.title} from saved`}
            style={({ pressed }) => [
              styles.removeBtn,
              { opacity: pressed ? 0.6 : 1 },
            ]}
          >
            <Ionicons name="bookmark" size={20} color={colors.accent} />
          </Pressable>
        </Pressable>
      );
    },
    [colors, savedReelsMeta, refreshingId, handleRefreshInfo, handleRemove, router]
  );

  return (
    <SafeAreaView
      style={[styles.safe, { backgroundColor: colors.background }]}
      edges={['top']}
    >
      <View style={styles.header}>
        <Text style={[styles.title, { color: colors.textPrimary }]}>Saved</Text>
        <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
          {bookmarks.length} {bookmarks.length === 1 ? 'bookmark' : 'bookmarks'}
        </Text>
      </View>

      {bookmarks.length === 0 ? (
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
          data={bookmarks}
          keyExtractor={(id) => id}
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
  refreshBtn: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: 34,
    paddingHorizontal: spacing.sm + 2,
    borderRadius: radii.pill,
    borderWidth: HAIRLINE_WIDTH,
  },
  refreshText: {
    ...typography.caption,
    fontWeight: '600',
  },
  removeBtn: {
    minWidth: MIN_TOUCH_TARGET,
    minHeight: MIN_TOUCH_TARGET,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
