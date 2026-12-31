import { router } from 'expo-router';

import { useT } from '@/i18n';
import { Button, EmptyState, Screen } from './ui';

export function MissingPage() {
  const t = useT();
  return (
    <Screen maxWidth={520}>
      <EmptyState
        icon="compass-outline"
        title={t('missing.title')}
        message={t('missing.message')}
        action={<Button label={t('common.home')} onPress={() => router.replace('/')} />}
      />
    </Screen>
  );
}
