import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useState } from 'react';

import { useOffice } from '@/components/admin/office';
import { MissingPage } from '@/components/missing-page';
import { forRoles } from '@/components/roles';
import { Banner, Button, Card, Field, List, ListItem, Row, Screen, Section, Stack, Toggle, type IconName } from '@/components/ui';
import { saveHostel, wardensOf, type HostelInput } from '@/data/admin';
import { useStore } from '@/data/store';
import { MEALS, type Hostel } from '@/data/types';
import { roomsOf } from '@/data/warden';
import { useT } from '@/i18n';
import { editing } from '@/lib/editing';
import { useFormat } from '@/lib/format';
import { toNumber } from '@/lib/number';

function HostelPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { db, allHostels } = useOffice();
  const { switchContext } = useStore();
  const t = useT();
  const f = useFormat();
  const hostel = allHostels.find((h) => h.id === id);
  if (!hostel) return <MissingPage />;
  const rooms = roomsOf(db, id);
  const wardens = wardensOf(db, [id]);
  const steps: { title: string; subtitle: string; ready: boolean; icon: IconName; href: Href }[] = [
    { title: t('nav.rooms'), subtitle: rooms.length ? t('hostel.rooms', { rooms: rooms.length, beds: rooms.reduce((n, r) => n + r.beds.length, 0) }) : t('hostel.noRooms'), ready: rooms.length > 0, icon: 'grid-outline', href: `/rooms?hostel=${id}` },
    { title: t('nav.wardens'), subtitle: wardens.map((w) => w.name).join(', ') || t('hostel.noWarden'), ready: wardens.length > 0, icon: 'person-add-outline', href: '/wardens' },
    { title: t('nav.boundaries'), subtitle: `${t(hostel.boundary ? 'hostel.boundary' : 'hostel.noBoundary')} · ${hostel.curfewOff ? t('curfew.off') : t('desk.curfewAt', { time: f.clock(hostel.curfew) })}`, ready: !!hostel.boundary, icon: 'map-outline', href: `/boundaries?hostel=${id}` },
    { title: t('nav.import'), subtitle: t('import.subtitle'), ready: true, icon: 'cloud-upload-outline', href: `/import?hostel=${id}` },
  ];
  const work = () => {
    switchContext({ role: 'admin', hostelId: id });
    router.push('/home');
  };
  return (
    <Screen title={hostel.name} back="/hostels" maxWidth={860} actions={<Button label={t('hostel.work')} size="sm" variant="soft" onPress={work} />}>
      <Section title={t('office.setup')}>
        <List>
          {steps.map((s, i) => (
            <ListItem key={s.title} icon={s.icon} iconTone={s.ready ? 'success' : 'warning'} title={s.title} subtitle={s.subtitle} onPress={() => router.push(s.href)} last={i === steps.length - 1} />
          ))}
        </List>
      </Section>
      <DetailsForm key={id} hostel={hostel} />
    </Screen>
  );
}

function DetailsForm({ hostel }: { hostel: Hostel }) {
  const { run, done } = useOffice();
  const t = useT();
  const [input, setInput] = useState<HostelInput>({ name: hostel.name, mealTimes: hostel.mealTimes, mealCutoffHours: hostel.mealCutoffHours, staff: hostel.staff, gateScan: hostel.gateScan, wardensSetRooms: !!hostel.wardensSetRooms });
  const [cutoff, setCutoff] = useState(String(hostel.mealCutoffHours));
  const [staff, setStaff] = useState(hostel.staff.join(', '));
  const [problem, setProblem] = useState<ReturnType<typeof saveHostel>>(null);
  const edit = editing(() => setProblem(null));
  const set = (change: Partial<HostelInput>) => edit(setInput)((old) => ({ ...old, ...change }));
  const save = () => {
    const found = run(saveHostel, hostel.id, { ...input, mealCutoffHours: toNumber(cutoff), staff: staff.split(',') });
    setProblem(found);
    if (!found) done(null, 'common.saved');
  };
  return (
    <Section title={t('hostel.details')}>
      <Card>
        <Stack>
          <Field label={t('hostel.name')} value={input.name} onChangeText={(name) => set({ name })} error={problem === 'name' || problem === 'nameInUse' ? t(`hostel.problem.${problem}`) : undefined} />
          <Row wrap align="flex-start">
            {MEALS.map((meal) => (
              <Stack key={meal} style={{ flexGrow: 1, flexBasis: 130 }}>
                <Field label={t(`meal.${meal}`)} value={input.mealTimes[meal]} onChangeText={(time) => set({ mealTimes: { ...input.mealTimes, [meal]: time } })} maxLength={5} />
              </Stack>
            ))}
          </Row>
          {problem === 'mealTimes' && <Banner tone="danger" icon="alert-circle-outline" title={t('hostel.problem.mealTimes')} />}
          <Field label={t('hostel.cutoff')} value={cutoff} onChangeText={edit(setCutoff)} keyboardType="number-pad" maxLength={2} error={problem === 'cutoff' ? t('hostel.problem.cutoff') : undefined} />
          <Field label={t('hostel.staff')} hint={t('hostel.staffHint')} value={staff} onChangeText={edit(setStaff)} />
          <Toggle label={t('hostel.wardensSetRooms')} value={input.wardensSetRooms} onChange={(wardensSetRooms) => set({ wardensSetRooms })} />
          <Toggle label={t('hostel.gateScan')} description={t('hostel.gateScanHint')} value={input.gateScan} onChange={(gateScan) => set({ gateScan })} />
          {hostel.gateScan && <Button label={t('gateScreen.open')} icon="qr-code-outline" variant="secondary" onPress={() => router.push(`/gate?hostel=${hostel.id}`)} />}
          <Button label={t('common.save')} onPress={save} />
        </Stack>
      </Card>
    </Section>
  );
}

export default forRoles({ admin: HostelPage });
