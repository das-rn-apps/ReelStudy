import React, { useCallback, useState } from 'react';
import {
  Alert,
  Linking,
  Modal,
  Pressable,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { LinearGradient } from 'expo-linear-gradient';
import { SubjectChip } from '@/components/subject-chip';
import { MIN_TOUCH_TARGET, radii, spacing } from '@/theme/spacing';
import { typography } from '@/theme/typography';
import { getYouTubeWatchUrl, Subject } from '@/types/video';

interface ReelOverlayProps {
  videoId: string;
  title: string;
  author: string;
  subject: Subject;
  durationLabel: string;
  isLiked: boolean;
  isBookmarked: boolean;
  isMuted: boolean;
  showUnmuteHint: boolean;
  bottomInset: number;
  onToggleLike: () => void;
  onToggleBookmark: () => void;
  onToggleMute: () => void;
}

export const ReelOverlay = React.memo(function ReelOverlay({
  videoId,
  title,
  author,
  subject,
  durationLabel,
  isLiked,
  isBookmarked,
  isMuted,
  showUnmuteHint,
  bottomInset,
  onToggleLike,
  onToggleBookmark,
  onToggleMute,
}: ReelOverlayProps) {
  const [menuVisible, setMenuVisible] = useState(false);
  const [copiedNotice, setCopiedNotice] = useState(false);

  const watchUrl = getYouTubeWatchUrl(videoId);

  const handleShare = useCallback(async () => {
    try {
      await Share.share({
        message: `${title} — ${watchUrl}`,
        url: watchUrl,
        title,
      });
    } catch {
      // User dismissed or share unavailable
    }
  }, [title, watchUrl]);

  const handleCopyLink = useCallback(async () => {
    try {
      await Clipboard.setStringAsync(watchUrl);
      setCopiedNotice(true);
      setTimeout(() => {
        setCopiedNotice(false);
        setMenuVisible(false);
      }, 650);
    } catch {
      setMenuVisible(false);
      Alert.alert('Copy failed', 'Could not copy the YouTube link.');
    }
  }, [watchUrl]);

  const handleReport = useCallback(async () => {
    setMenuVisible(false);
    const subjectLine = encodeURIComponent(`StudyReels Report: ${videoId}`);
    const body = encodeURIComponent(
      `Reporting issue with video "${title}" (${watchUrl}).\n\nIssue:`
    );
    const mailtoUrl = `mailto:support@studyreels.local?subject=${subjectLine}&body=${body}`;
    try {
      const canMail = await Linking.canOpenURL(mailtoUrl);
      if (canMail) {
        await Linking.openURL(mailtoUrl);
      } else {
        await Share.share({
          message: `StudyReels video report: "${title}" (${watchUrl})`,
          title: 'Report video',
        });
      }
    } catch {
      Alert.alert(
        'Report video',
        `To report "${title}", share or note the YouTube ID: ${videoId}.`
      );
    }
  }, [title, videoId, watchUrl]);

  const bottomPadding = Math.max(bottomInset, spacing.lg) + spacing.sm;

  return (
    <>
      <LinearGradient
        colors={['transparent', 'rgba(0,0,0,0.45)', 'rgba(0,0,0,0.82)']}
        locations={[0, 0.45, 1]}
        style={[styles.gradient, { paddingBottom: bottomPadding }]}
        pointerEvents="box-none"
      >
        <View style={styles.row} pointerEvents="box-none">
          {/* Bottom-left metadata */}
          <View style={styles.metaColumn} pointerEvents="box-none">
            {showUnmuteHint ? (
              <Pressable
                onPress={onToggleMute}
                accessibilityRole="button"
                accessibilityLabel={isMuted ? 'Unmute video' : 'Mute video'}
                style={({ pressed }) => [
                  styles.muteHint,
                  { opacity: pressed ? 0.75 : 1 },
                ]}
              >
                <Ionicons
                  name={isMuted ? 'volume-mute' : 'volume-high'}
                  size={14}
                  color="#FFFFFF"
                />
                <Text style={styles.muteHintText}>
                  {isMuted ? 'Tap to unmute' : 'Sound on'}
                </Text>
              </Pressable>
            ) : null}

            <Text style={styles.author} numberOfLines={1}>
              @{author}
            </Text>
            <Text style={styles.title} numberOfLines={2} ellipsizeMode="tail">
              {title}
            </Text>
            <View style={styles.chipRow}>
              <SubjectChip label={subject} onOverlay />
              <Text style={styles.duration}>{durationLabel}</Text>
            </View>
          </View>

          {/* Right-side action rail */}
          <View style={styles.actionRail}>
            <Pressable
              onPress={onToggleLike}
              accessibilityRole="button"
              accessibilityLabel={isLiked ? 'Like, liked' : 'Like, not liked'}
              accessibilityState={{ selected: isLiked }}
              style={({ pressed }) => [
                styles.actionButton,
                { opacity: pressed ? 0.7 : 1 },
              ]}
            >
              <Ionicons
                name={isLiked ? 'heart' : 'heart-outline'}
                size={28}
                color={isLiked ? '#FF4757' : '#FFFFFF'}
              />
              <Text style={styles.actionLabel}>
                {isLiked ? 'Liked' : 'Like'}
              </Text>
            </Pressable>

            <Pressable
              onPress={onToggleBookmark}
              accessibilityRole="button"
              accessibilityLabel={
                isBookmarked ? 'Save, saved' : 'Save, not saved'
              }
              accessibilityState={{ selected: isBookmarked }}
              style={({ pressed }) => [
                styles.actionButton,
                { opacity: pressed ? 0.7 : 1 },
              ]}
            >
              <Ionicons
                name={isBookmarked ? 'bookmark' : 'bookmark-outline'}
                size={26}
                color={isBookmarked ? '#6C5CE7' : '#FFFFFF'}
              />
              <Text style={styles.actionLabel}>
                {isBookmarked ? 'Saved' : 'Save'}
              </Text>
            </Pressable>

            <Pressable
              onPress={handleShare}
              accessibilityRole="button"
              accessibilityLabel="Share video link"
              style={({ pressed }) => [
                styles.actionButton,
                { opacity: pressed ? 0.7 : 1 },
              ]}
            >
              <Ionicons name="share-social-outline" size={26} color="#FFFFFF" />
              <Text style={styles.actionLabel}>Share</Text>
            </Pressable>

            <Pressable
              onPress={() => setMenuVisible(true)}
              accessibilityRole="button"
              accessibilityLabel="More options"
              style={({ pressed }) => [
                styles.actionButton,
                { opacity: pressed ? 0.7 : 1 },
              ]}
            >
              <Ionicons name="ellipsis-horizontal" size={24} color="#FFFFFF" />
              <Text style={styles.actionLabel}>More</Text>
            </Pressable>
          </View>
        </View>
      </LinearGradient>

      {/* Plain RN Modal bottom sheet — no bottom-sheet library */}
      <Modal
        visible={menuVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setMenuVisible(false)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setMenuVisible(false)}
          accessibilityRole="button"
          accessibilityLabel="Close menu"
        >
          <Pressable
            style={[
              styles.sheet,
              { paddingBottom: Math.max(bottomInset, spacing.xl) },
            ]}
            onPress={(e) => e.stopPropagation()}
          >
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle} numberOfLines={1}>
              {title}
            </Text>

            <Pressable
              onPress={handleCopyLink}
              accessibilityRole="button"
              accessibilityLabel="Copy YouTube link"
              style={({ pressed }) => [
                styles.sheetRow,
                { opacity: pressed ? 0.7 : 1 },
              ]}
            >
              <Ionicons
                name={copiedNotice ? 'checkmark-circle' : 'link-outline'}
                size={22}
                color={copiedNotice ? '#4ADE80' : '#F5F5F7'}
              />
              <Text style={styles.sheetRowText}>
                {copiedNotice ? 'Link copied' : 'Copy link'}
              </Text>
            </Pressable>

            <Pressable
              onPress={handleReport}
              accessibilityRole="button"
              accessibilityLabel="Report video"
              style={({ pressed }) => [
                styles.sheetRow,
                styles.sheetRowBorder,
                { opacity: pressed ? 0.7 : 1 },
              ]}
            >
              <Ionicons name="flag-outline" size={22} color="#FCA5A5" />
              <Text style={[styles.sheetRowText, { color: '#FCA5A5' }]}>
                Report
              </Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
});

const styles = StyleSheet.create({
  gradient: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingTop: 120,
    paddingHorizontal: spacing.lg,
    zIndex: 10,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  metaColumn: {
    flex: 1,
    gap: spacing.sm,
    paddingBottom: spacing.xs,
  },
  muteHint: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    backgroundColor: 'rgba(10, 10, 10, 0.72)',
    borderColor: 'rgba(255, 255, 255, 0.25)',
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radii.pill,
    minHeight: 32,
  },
  muteHintText: {
    ...typography.caption,
    color: '#FFFFFF',
    fontWeight: '600',
  },
  author: {
    ...typography.reelAuthor,
    color: 'rgba(255, 255, 255, 0.88)',
  },
  title: {
    ...typography.reelTitle,
    color: '#FFFFFF',
  },
  chipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  duration: {
    ...typography.caption,
    color: 'rgba(255, 255, 255, 0.75)',
    fontWeight: '500',
  },
  actionRail: {
    alignItems: 'center',
    gap: spacing.md,
  },
  actionButton: {
    minWidth: MIN_TOUCH_TARGET,
    minHeight: MIN_TOUCH_TARGET,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  actionLabel: {
    ...typography.actionLabel,
    color: '#FFFFFF',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#141416',
    borderTopLeftRadius: radii.lg,
    borderTopRightRadius: radii.lg,
    borderTopWidth: 1,
    borderColor: '#26262B',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
  },
  sheetHandle: {
    alignSelf: 'center',
    width: 36,
    height: 4,
    borderRadius: radii.pill,
    backgroundColor: '#3F3F46',
    marginBottom: spacing.md,
  },
  sheetTitle: {
    ...typography.caption,
    color: '#A1A1AA',
    marginBottom: spacing.sm,
  },
  sheetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: MIN_TOUCH_TARGET + 8,
  },
  sheetRowBorder: {
    borderTopWidth: 1,
    borderTopColor: '#26262B',
  },
  sheetRowText: {
    ...typography.rowTitle,
    color: '#F5F5F7',
  },
});
