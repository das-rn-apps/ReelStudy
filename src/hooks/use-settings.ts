import { useMemo } from 'react';
import { useStudyReelsContext } from '@/context/study-reels-context';
import { getThemeColors } from '@/theme/colors';

export function useSettings() {
  const {
    settings,
    watchHistory,
    storageError,
    hydrated,
    updateSetting,
    clearWatchHistory,
    clearAllData,
  } = useStudyReelsContext();

  const colors = useMemo(
    () => getThemeColors(settings.darkMode),
    [settings.darkMode]
  );

  return {
    settings,
    colors,
    watchHistory,
    storageError,
    hydrated,
    updateSetting,
    clearWatchHistory,
    clearAllData,
  };
}
