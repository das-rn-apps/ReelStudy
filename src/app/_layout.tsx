import 'react-native-gesture-handler';
import React from 'react';
import { StyleSheet } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StudyReelsProvider } from '@/context/study-reels-context';
import { useSettings } from '@/hooks/use-settings';

export const unstable_settings = {
  anchor: '(tabs)',
};

function RootNavigator() {
  const { colors } = useSettings();

  return (
    <>
      <StatusBar style={colors.isDark ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Screen name="(tabs)" />
        <Stack.Screen
          name="feed"
          options={{
            animation: 'slide_from_right',
            contentStyle: { backgroundColor: '#0A0A0A' },
          }}
        />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <StudyReelsProvider>
          <RootNavigator />
        </StudyReelsProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#0A0A0A',
  },
});
