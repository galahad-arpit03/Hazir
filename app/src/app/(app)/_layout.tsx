import { Redirect, Stack } from 'expo-router';

import { AppShell } from '@/components/shell';
import { Suspended } from '@/components/suspended';
import { useIsWide } from '@/components/ui';
import { mayWork } from '@/data/logic';
import { useMe, useStore } from '@/data/store';
import { colors } from '@/theme';

/** Everything in this folder needs a signed-in person. */
export default function AppLayout() {
  const { db } = useStore();
  const me = useMe();
  const wide = useIsWide();
  if (!me) return <Redirect href="/login" />;
  if (!mayWork(db, me.user, me.role)) return <Suspended />;
  return (
    <AppShell>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg }, animation: wide ? 'none' : 'default' }} />
    </AppShell>
  );
}
