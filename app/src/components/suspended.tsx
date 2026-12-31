import { router } from 'expo-router';

import { useMe, useStore } from '@/data/store';
import { useT } from '@/i18n';
import { useExports } from './admin/exports';
import { Banner, Button, Screen, Section } from './ui';

/** All a person sees while their institution is suspended. Its admin can still take the data out. */
export function Suspended() {
  const me = useMe();
  const { signOut } = useStore();
  const t = useT();
  return (
    <Screen title={me?.institution?.name ?? t('inst.suspended')} maxWidth={560}>
      <Banner tone="danger" icon="pause-circle-outline" title={t('suspended.title')} message={t(me?.role === 'admin' ? 'suspended.admin' : 'suspended.other')} />
      {me?.role === 'admin' && <ExportSection />}
      <Button
        label={t('more.signOut')}
        variant="secondary"
        onPress={() => {
          signOut();
          router.replace('/login');
        }}
      />
    </Screen>
  );
}

function ExportSection() {
  const t = useT();
  const { exports, save } = useExports(3650);
  return (
    <Section title={t('reports.exports')}>
      {exports.map((e) => (
        <Button key={e.name} label={e.label} icon="download-outline" variant="secondary" onPress={() => save(e)} />
      ))}
    </Section>
  );
}
