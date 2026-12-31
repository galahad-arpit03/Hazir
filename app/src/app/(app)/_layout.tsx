import { Redirect, Stack } from 'expo-router';

import { AppShell } from '@/components/shell';
import { useIsWide } from '@/components/ui';
import { useMe } from '@/data/store';
import { colors } from '@/theme';

/** Everything in this folder needs a signed-in person. */
export default function AppLayout() {
  const me = useMe();
  const wide = useIsWide();
  if (!me) return <Redirect href="/login" />;
  return (
    <AppShell>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg }, animation: wide ? 'none' : 'default' }} />
    </AppShell>
  );
}
