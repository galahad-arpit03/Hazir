import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { noteOpen } from '@/device/recorder';
import { colors } from '@/ui/kit';

export default function Layout() {
  useEffect(() => {
    if (AppState.currentState === 'active') void noteOpen();
    let away = false;
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'background') away = true;
      if (s === 'active' && away) {
        away = false;
        void noteOpen();
      }
    });
    return () => sub.remove();
  }, []);
  return (
    <>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }} />
    </>
  );
}
