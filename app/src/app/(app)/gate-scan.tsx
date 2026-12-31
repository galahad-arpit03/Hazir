import { useState } from 'react';

import { forRoles } from '@/components/coming-soon';
import { PRESENCE_LOOK, useStudent } from '@/components/student';
import { Banner, Button, Card, EmptyState, Screen, Stack } from '@/components/ui';
import { presenceOf, scanGate } from '@/data/student';
import { useT } from '@/i18n';

function GateScan() {
  const { db, run, id, now, hostel } = useStudent();
  const t = useT();
  const [result, setResult] = useState<'done' | 'old' | null>(null);
  const { status } = presenceOf(db, id, now);
  const scan = (current: boolean) => setResult(run(scanGate, current) ? 'old' : 'done');

  return (
    <Screen title={t('nav.gateScan')} subtitle={hostel.gateScan ? t('gate.subtitle') : undefined} back maxWidth={720}>
      {hostel.gateScan ? (
        <Card>
          <Stack>
            <Banner tone="neutral" icon="flask-outline" title={t('common.sampleOnly')} message={t('gate.sample')} />
            <Button label={t('gate.scan')} icon="qr-code-outline" size="lg" onPress={() => scan(true)} />
            <Button label={t('gate.scanOld')} variant="secondary" onPress={() => scan(false)} />
            {result === 'done' && <Banner tone="success" icon={PRESENCE_LOOK[status].icon} title={t('gate.done', { status: t(`presence.${status}`) })} />}
            {result === 'old' && <Banner tone="danger" icon="alert-circle-outline" title={t('gate.old')} />}
          </Stack>
        </Card>
      ) : (
        <Card>
          <EmptyState icon="qr-code-outline" title={t('gate.off')} />
        </Card>
      )}
    </Screen>
  );
}

export default forRoles({ student: GateScan });
