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
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { EmptyState } from '@/components/empty-state';
import { SubjectChip } from '@/components/subject-chip';
import { useStudyReelsContext } from '@/context/study-reels-context';
import { useBookmarks } from '@/hooks/use-bookmarks';
import { useReduceMotion } from '@/hooks/use-reduce-motion';
import { useSettings } from '@/hooks/use-settings';
import { HAIRLINE_WIDTH, MIN_TOUCH_TARGET, radii, spacing } from '@/theme/spacing';
import { typography } from '@/theme/typography';
import { getYouTubeThumbnailUrl, WatchHistoryEntry } from '@/types/video';

type TabMode = 'saved' | 'history';

function formatRelativeTime(timestamp: number): string {
  const diffMs = Math.max(0, Date.now() - timestamp);
  const diffSec = Math.floor(diffMs / 1000);
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 30) return `${diffDays}d ago`;
  const diffMonths = Math.floor(diffDays / 30);
  return `${diffMonths}mo ago`;
}

export default function SavedScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useSettings();
  const {
    bookmarks,
    savedReelsMeta,
    toggleBookmark,
    refreshSavedMetaViaOEmbed,
  } = useBookmarks();
  const { watchHistory, historyMeta, removeHistoryItem, clearWatchHistory } =
    useStudyReelsContext();
  const reduceMotion = useReduceMotion();

  const [mode, setMode] = useState<TabMode>('saved');
  const [refreshingId, setRefreshingId] = useState<string | null>(null);

  const handleRemoveBookmark = useCallback(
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

  const handleRemoveHistory = useCallback(
    (id: string) => {
      removeHistoryItem(id);
      if (!reduceMotion) {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(
          () => undefined
        );
      }
    },
    [removeHistoryItem, reduceMotion]
  );

  const handleClearHistory = useCallback(() => {
    Alert.alert(
      'Clear watch history?',
      'This will remove your watched reels list and saved history metadata from this device.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear history',
          style: 'destructive',
          onPress: () => {
            void clearWatchHistory();
          },
        },
      ]
    );
  }, [clearWatchHistory]);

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

  const renderSavedItem = useCallback(
    ({ item: id }: { item: string }) => {
      const reel = savedReelsMeta[id];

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
              onPress={() => handleRemoveBookmark(id)}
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
            onPress={() => handleRemoveBookmark(reel.id)}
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
    [
      colors,
      savedReelsMeta,
      refreshingId,
      handleRefreshInfo,
      handleRemoveBookmark,
      router,
    ]
  );

  const renderHistoryItem = useCallback(
    ({ item: entry }: { item: WatchHistoryEntry }) => {
      const meta = historyMeta[entry.id];
      const title = meta?.title ?? entry.id;
      const author = meta?.author;
      const thumbnailUrl =
        meta?.thumbnailUrl ?? getYouTubeThumbnailUrl(entry.id);
      const timeLabel = formatRelativeTime(entry.watchedAt);

      return (
        <Pressable
          onPress={() =>
            router.push({
              pathname: '/feed',
              params: { source: 'history', startId: entry.id },
            })
          }
          accessibilityRole="button"
          accessibilityLabel={`Open watched reel: ${title}`}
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
            source={{ uri: thumbnailUrl }}
            style={styles.thumbnail}
            resizeMode="cover"
          />
          <View style={styles.meta}>
            <Text
              style={[styles.rowTitle, { color: colors.textPrimary }]}
              numberOfLines={meta ? 2 : 1}
            >
              {title}
            </Text>
            <Text
              style={[styles.rowAuthor, { color: colors.textSecondary }]}
              numberOfLines={1}
            >
              {author ? `@${author} · ${timeLabel}` : `Watched ${timeLabel}`}
            </Text>
          </View>
          <Pressable
            onPress={() => handleRemoveHistory(entry.id)}
            accessibilityRole="button"
            accessibilityLabel={`Remove ${title} from watch history`}
            style={({ pressed }) => [
              styles.removeBtn,
              { opacity: pressed ? 0.6 : 1 },
            ]}
          >
            <Ionicons name="close-circle-outline" size={22} color={colors.textMuted} />
          </Pressable>
        </Pressable>
      );
    },
    [colors, historyMeta, handleRemoveHistory, router]
  );

  return (
    <SafeAreaView
      style={[styles.safe, { backgroundColor: colors.background }]}
      edges={['top', 'left', 'right']}
    >
      <View style={styles.header}>
        <View style={styles.headerTopRow}>
          <Text style={[styles.title, { color: colors.textPrimary }]}>
            {mode === 'saved' ? 'Saved' : 'History'}
          </Text>
          {mode === 'history' && watchHistory.length > 0 ? (
            <Pressable
              onPress={handleClearHistory}
              accessibilityRole="button"
              accessibilityLabel="Clear watch history"
              style={({ pressed }) => [
                styles.clearBtn,
                { borderColor: colors.border, opacity: pressed ? 0.72 : 1 },
              ]}
            >
              <Ionicons name="trash-outline" size={14} color={colors.danger} />
              <Text style={[styles.clearBtnText, { color: colors.danger }]}>
                Clear history
              </Text>
            </Pressable>
          ) : null}
        </View>

        <View
          style={[
            styles.segmented,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Pressable
            onPress={() => setMode('saved')}
            accessibilityRole="tab"
            accessibilityState={{ selected: mode === 'saved' }}
            accessibilityLabel={`Saved tab, ${bookmarks.length} bookmarks`}
            style={[
              styles.segment,
              mode === 'saved' && { backgroundColor: colors.accent },
            ]}
          >
            <Text
              style={[
                styles.segmentText,
                {
                  color:
                    mode === 'saved' ? '#FFFFFF' : colors.textSecondary,
                },
              ]}
            >
              Saved ({bookmarks.length})
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setMode('history')}
            accessibilityRole="tab"
            accessibilityState={{ selected: mode === 'history' }}
            accessibilityLabel={`History tab, ${watchHistory.length} watched`}
            style={[
              styles.segment,
              mode === 'history' && { backgroundColor: colors.accent },
            ]}
          >
            <Text
              style={[
                styles.segmentText,
                {
                  color:
                    mode === 'history' ? '#FFFFFF' : colors.textSecondary,
                },
              ]}
            >
              History ({watchHistory.length})
            </Text>
          </Pressable>
        </View>
      </View>

      {mode === 'saved' ? (
        bookmarks.length === 0 ? (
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
            renderItem={renderSavedItem}
            contentContainerStyle={[
              styles.listContent,
              { paddingBottom: Math.max(insets.bottom, spacing.lg) + 24 },
            ]}
            showsVerticalScrollIndicator={false}
          />
        )
      ) : watchHistory.length === 0 ? (
        <EmptyState
          icon="time-outline"
          title="No watch history yet"
          message="Reels appear here once they start playing."
          colors={colors}
          ctaLabel="Browse reels"
          onPressCta={() => router.navigate('/')}
        />
      ) : (
        <FlatList
          data={watchHistory}
          keyExtractor={(entry) => entry.id}
          renderItem={renderHistoryItem}
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: Math.max(insets.bottom, spacing.lg) + 24 },
          ]}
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
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
    gap: spacing.md,
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  title: {
    ...typography.screenTitle,
  },
  clearBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: MIN_TOUCH_TARGET,
    paddingHorizontal: spacing.md,
    borderRadius: radii.pill,
    borderWidth: HAIRLINE_WIDTH,
  },
  clearBtnText: {
    ...typography.caption,
    fontWeight: '600',
  },
  segmented: {
    flexDirection: 'row',
    borderRadius: radii.pill,
    borderWidth: HAIRLINE_WIDTH,
    padding: 3,
    gap: 3,
  },
  segment: {
    flex: 1,
    minHeight: MIN_TOUCH_TARGET,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentText: {
    ...typography.caption,
    fontWeight: '700',
  },
  listContent: {
    paddingHorizontal: spacing.lg,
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
