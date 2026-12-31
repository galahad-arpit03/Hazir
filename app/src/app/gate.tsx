import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useWindowDimensions, View } from 'react-native';

import { ChangingCode } from '@/components/changing-code';
import { Button, Screen, Text } from '@/components/ui';
import { mayWork } from '@/data/logic';
import { useMe, useStore } from '@/data/store';
import { useT } from '@/i18n';
import { useFormat, useNow } from '@/lib/format';
import { colors, space } from '@/theme';

/** Fills a tablet at the gate. Outside the signed-in frame, so no menu or name shows to people passing by. */
export default function Gate() {
  const { db } = useStore();
  const me = useMe();
  const t = useT();
  const f = useFormat();
  const now = useNow();
  const { width, height } = useWindowDimensions();
  const params = useLocalSearchParams<{ hostel?: string }>();
  if (!me) return <Redirect href="/login" />;
  const mine = me.user.assignments.find((a) => a.role === me.role)?.hostelIds ?? [];
  const hostel = db.hostels.find((h) => h.id === params.hostel && mine.includes(h.id));
  if ((me.role !== 'admin' && me.role !== 'warden') || !hostel?.gateScan || !mayWork(db, me.user, me.role)) return <Redirect href="/home" />;
  return (
    <Screen maxWidth={720}>
      <View style={{ alignItems: 'center', gap: space.xl, paddingVertical: space.xl }}>
        <View style={{ alignItems: 'center', gap: space.xs }}>
          <Text variant="h1" color={colors.ink} align="center" accessibilityRole="header">
            {hostel.name}
          </Text>
          <Text variant="h2">{f.time(now)}</Text>
        </View>
        <ChangingCode name={hostel.id} size={Math.max(200, Math.min(420, width - 100, height - 420))}>
          {(seconds) => (
            <>
              <Text variant="h2" color={colors.ink} align="center">
                {t('gateScreen.scan')}
              </Text>
              <Text color={colors.muted} align="center">
                {t('gateScreen.changes', { seconds })}
              </Text>
            </>
          )}
        </ChangingCode>
        <Text variant="small" align="center">
          {t('gateScreen.sample')}
        </Text>
        <Button label={t('gateScreen.exit')} variant="ghost" onPress={() => (router.canGoBack() ? router.back() : router.replace('/home'))} />
      </View>
    </Screen>
  );
}
