import { Redirect, router, useLocalSearchParams } from 'expo-router';

import { MissingPage } from '@/components/missing-page';
import { Button, Card, EmptyState, Screen } from '@/components/ui';
import { useMe } from '@/data/store';
import { useT } from '@/i18n';
import { SECTIONS } from '@/lib/sections';

/** Stands in for sections that are not built yet. A real file such as `leave.tsx` replaces it automatically. */
export default function ComingSoon() {
  const { section } = useLocalSearchParams<{ section: string }>();
  const me = useMe();
  const t = useT();
  if (!me) return null;
  const path = `/${section}`;
  const info = SECTIONS[me.role].find((s) => s.path === path);
  if (!info) {
    const belongsToAnotherRole = Object.values(SECTIONS).some((list) => list.some((s) => s.path === path));
    return belongsToAnotherRole ? <Redirect href="/home" /> : <MissingPage />;
  }
  return (
    <Screen title={t(info.label)} back={!info.tab} maxWidth={720}>
      <Card>
        <EmptyState
          icon={info.icon}
          title={t('soon.title', { phase: info.phase })}
          message={t('soon.message')}
          action={<Button label={t('common.home')} variant="soft" onPress={() => router.navigate('/home')} />}
        />
      </Card>
    </Screen>
  );
}
