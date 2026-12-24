import React from 'react';
import { StatusBar } from 'expo-status-bar';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ReelFeed } from '@/components/reel-feed';
import { STUDY_REELS } from '@/data/videos';

export default function FeedScreen() {
  const [focused, setFocused] = useState(true);

  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, [])
  );

  return (
    <>
      {focused ? <StatusBar style="light" /> : null}
      <ReelFeed videos={STUDY_REELS} />
    </>
  );
}
