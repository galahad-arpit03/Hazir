import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { forRoles } from '@/components/coming-soon';
import { MissingPage } from '@/components/missing-page';
import { BedPicker, type Bed } from '@/components/warden/bed-picker';
import { useDesk } from '@/components/warden/desk';
import { Banner, Button, Card, Screen, Section, useFeedback } from '@/components/ui';
import { allotBed, studentsOf, waitingRoomRequests } from '@/data/warden';
import { useT } from '@/i18n';

function Allot() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { db, run, hostel, done } = useDesk();
  const { confirm, toast } = useFeedback();
  const t = useT();
  const [bed, setBed] = useState<Bed | null>(null);
  const user = studentsOf(db, hostel.id).find((u) => u.id === id && u.student.stage !== 'left');
  if (!user) return <MissingPage />;
  const request = waitingRoomRequests(db, hostel.id).find((r) => r.kind === 'change' && r.userId === id);

  const move = async () => {
    if (!bed) return;
    if (!(await confirm({ title: t('bed.moveTitle', { name: user.name }), message: t('bed.moveMessage', { from: user.room ?? '–', to: bed.room, bed: bed.bed }), confirmLabel: t('bed.move') }))) return;
    const problem = run(allotBed, id, bed.room, bed.bed);
    if (problem === 'taken') {
      setBed(null);
      return toast(t('bed.taken'), 'danger');
    }
    if (done(problem, 'common.saved')) router.dismissTo(`/students/${id}`);
  };

  return (
    <Screen title={t('nav.allot')} subtitle={`${user.name} · ${t('bed.title', { room: user.room ?? '–', bed: user.student.bed })}`} back maxWidth={720}>
      {request && <Banner icon="swap-horizontal" title={t('bed.change', { name: user.name, room: user.room ?? '' })} message={request.reason} />}
      <Section title={t('bed.choose')}>
        <Card>
          <BedPicker value={bed} onChange={setBed} />
        </Card>
      </Section>
      <Button label={t('bed.move')} size="lg" disabled={!bed} onPress={move} />
    </Screen>
  );
}

export default forRoles({ warden: Allot });
