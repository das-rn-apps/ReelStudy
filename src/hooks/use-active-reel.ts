import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ViewToken } from '@shopify/flash-list';
import { StudyReel } from '@/types/video';

export interface UseActiveReelOptions {
  itemCount: number;
  initialIndex?: number;
  /** Delay before mounting preload neighbors so rapid flinging cancels stale WebViews */
  preloadDebounceMs?: number;
}

const PRELOAD_AHEAD = 3;
const PRELOAD_BEHIND = 1;
const MAX_PRELOAD_COUNT = 5;

export function useActiveReel({
  itemCount,
  initialIndex = 0,
  preloadDebounceMs = 0,
}: UseActiveReelOptions) {
  const safeInitial =
    itemCount > 0 ? Math.max(0, Math.min(initialIndex, itemCount - 1)) : 0;

  const [activeIndex, setActiveIndex] = useState<number>(safeInitial);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [preloadState, setPreloadState] = useState<{
    center: number;
    direction: 1 | -1;
  }>({ center: safeInitial, direction: 1 });

  const activeIndexRef = useRef<number>(safeInitial);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const schedulePreloadUpdate = useCallback(
    (nextIndex: number, nextDirection: 1 | -1) => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
      if (preloadDebounceMs <= 0) {
        setPreloadState({ center: nextIndex, direction: nextDirection });
        return;
      }
      debounceTimerRef.current = setTimeout(() => {
        setPreloadState({ center: nextIndex, direction: nextDirection });
        debounceTimerRef.current = null;
      }, preloadDebounceMs);
    },
    [preloadDebounceMs]
  );

  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, []);

  const setActive = useCallback(
    (nextIndex: number) => {
      if (itemCount === 0) return;
      const clamped = Math.max(0, Math.min(nextIndex, itemCount - 1));
      const prev = activeIndexRef.current;
      if (clamped === prev) return;

      const nextDir: 1 | -1 = clamped > prev ? 1 : -1;
      activeIndexRef.current = clamped;
      setDirection(nextDir);
      setActiveIndex(clamped);
      schedulePreloadUpdate(clamped, nextDir);
    },
    [itemCount, schedulePreloadUpdate]
  );

  // If the dataset shrinks (e.g. bookmark removed in filtered saved feed), clamp index
  useEffect(() => {
    if (itemCount === 0) {
      activeIndexRef.current = 0;
      setActiveIndex(0);
      setPreloadState({ center: 0, direction: 1 });
      return;
    }
    if (activeIndexRef.current >= itemCount) {
      const clamped = itemCount - 1;
      activeIndexRef.current = clamped;
      setActiveIndex(clamped);
      setPreloadState({ center: clamped, direction });
    }
  }, [itemCount, direction]);

  const onViewableItemsChanged = useCallback(
    ({ viewableItems }: { viewableItems: ViewToken<StudyReel>[] }) => {
      const first = viewableItems.find(
        (token) => token.isViewable && typeof token.index === 'number'
      );
      if (first && typeof first.index === 'number') {
        setActive(first.index);
      }
    },
    [setActive]
  );

  const preloadIndices = useMemo<ReadonlySet<number>>(() => {
    const indices = new Set<number>();
    if (itemCount === 0) return indices;

    // Always mount the currently active reel immediately
    indices.add(activeIndex);

    const { center, direction: dir } = preloadState;
    if (center === activeIndex) {
      // Keep 1 behind and up to 3 ahead in scroll direction (max 5 total)
      const candidates: number[] = [];
      for (let step = 1; step <= PRELOAD_BEHIND; step++) {
        candidates.push(center - dir * step);
      }
      for (let step = 1; step <= PRELOAD_AHEAD; step++) {
        candidates.push(center + dir * step);
      }
      for (const idx of candidates) {
        if (indices.size >= MAX_PRELOAD_COUNT) break;
        if (idx >= 0 && idx < itemCount) {
          indices.add(idx);
        }
      }
    }

    return indices;
  }, [activeIndex, itemCount, preloadState]);

  return {
    activeIndex,
    direction,
    preloadIndices,
    setActive,
    onViewableItemsChanged,
  };
}
