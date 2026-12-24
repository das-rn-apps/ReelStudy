import React, { useMemo } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ReelFeed } from '@/components/reel-feed';
import { getReelsBySubject, STUDY_REELS } from '@/data/videos';
import { useBookmarks } from '@/hooks/use-bookmarks';
import { isSubject } from '@/types/video';

export default function FilteredFeedScreen() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{
    subject?: string;
    source?: string;
    startId?: string;
  }>();
  const { bookmarks } = useBookmarks();

  const { videos, title, emptyTitle, emptyMessage } = useMemo(() => {
    if (params.source === 'saved') {
      const byId = new Map(STUDY_REELS.map((r) => [r.id, r]));
      const savedReels = bookmarks
        .map((id) => byId.get(id))
        .filter((r): r is (typeof STUDY_REELS)[number] => r !== undefined);
      return {
        videos: savedReels,
        title: 'Saved Reels',
        emptyTitle: 'No saved reels',
        emptyMessage: 'Bookmark reels from the feed to watch them here.',
      };
    }

    if (isSubject(params.subject)) {
      return {
        videos: getReelsBySubject(params.subject),
        title: params.subject,
        emptyTitle: `No ${params.subject} reels`,
        emptyMessage: `Add ${params.subject} video IDs to src/data/videos.ts.`,
      };
    }

    return {
      videos: STUDY_REELS,
      title: 'StudyReels',
      emptyTitle: 'No study reels yet',
      emptyMessage: 'Add verified YouTube video IDs to src/data/videos.ts.',
    };
  }, [params.source, params.subject, bookmarks]);

  const initialIndex = useMemo(() => {
    if (!params.startId) return 0;
    const found = videos.findIndex((r) => r.id === params.startId);
    return found >= 0 ? found : 0;
  }, [params.startId, videos]);

  return (
    <>
      <StatusBar style="light" />
      <ReelFeed
        videos={videos}
        initialIndex={initialIndex}
        headerTitle={title}
        showBackButton
        overlayBottomInset={insets.bottom}
        emptyTitle={emptyTitle}
        emptyMessage={emptyMessage}
      />
    </>
  );
}
