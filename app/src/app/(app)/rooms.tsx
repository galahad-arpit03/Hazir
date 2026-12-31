import { Redirect } from 'expo-router';
import { useState } from 'react';

import { HostelChips, NoHostels, useChosenHostel } from '@/components/admin/office';
import { forRoles } from '@/components/roles';
import { Banner, Button, Card, EmptyState, Field, List, ListItem, Row, Screen, Section, Sheet, Stack, Text, useFeedback } from '@/components/ui';
import { useDesk } from '@/components/warden/desk';
import { addRooms, removeRoom, setBeds } from '@/data/admin';
import type { Hostel, Room } from '@/data/types';
import { bedStatus, roomsOf } from '@/data/warden';
import { useT } from '@/i18n';
import { editing } from '@/lib/editing';
import { toNumber } from '@/lib/number';
import { colors } from '@/theme';

function AdminRooms() {
  const { hostel, ...office } = useChosenHostel();
  const t = useT();
  if (!hostel) return <NoHostels title={t('nav.rooms')} />;
  return <RoomSetup key={hostel.id} {...office} hostel={hostel} chips />;
}

function WardenRooms() {
  const desk = useDesk();
  if (!desk.hostel.wardensSetRooms) return <Redirect href="/beds" />;
  return <RoomSetup {...desk} />;
}

type Props = Pick<ReturnType<typeof useDesk>, 'db' | 'run' | 'now' | 'done'> & { hostel: Hostel; chips?: boolean };

function RoomSetup({ db, run, now, done, hostel, chips }: Props) {
  const t = useT();
  const { confirm } = useFeedback();
  const [form, setForm] = useState({ floor: '1', from: '', to: '', beds: '3' });
  const [problem, setProblem] = useState<ReturnType<typeof addRooms>>(null);
  const [open, setOpen] = useState<Room | null>(null);
  const [count, setCount] = useState('');
  const [bedProblem, setBedProblem] = useState<'beds' | 'inUse' | null>(null);
  const edit = editing(() => setProblem(null));
  const field = (key: keyof typeof form) => (
    <Stack style={{ flexGrow: 1, flexBasis: 110 }}>
      <Field label={t(`rooms.${key}`)} value={form[key]} onChangeText={(v) => edit(setForm)((old) => ({ ...old, [key]: v }))} keyboardType="number-pad" />
    </Stack>
  );
  const rooms = roomsOf(db, hostel.id);
  const floors = [...new Set(rooms.map((r) => r.floor))].sort((a, b) => a - b);
  const taken = (r: Room) => r.beds.filter((b) => ['occupied', 'reserved'].includes(bedStatus(db, hostel.id, r.number, b, now).status)).length;

  const add = () => {
    const found = run(addRooms, hostel.id, { floor: toNumber(form.floor), from: toNumber(form.from), to: toNumber(form.to || form.from), beds: toNumber(form.beds) });
    setProblem(found);
    if (!found && done(null, 'common.saved')) setForm((old) => ({ ...old, from: '', to: '' }));
  };
  const saveBeds = () => {
    const found = run(setBeds, hostel.id, open!.number, toNumber(count));
    if (found === 'beds' || found === 'inUse') return setBedProblem(found);
    if (done(found, 'common.saved')) setOpen(null);
  };
  const remove = async () => {
    if (!(await confirm({ title: t('rooms.remove'), message: t('rooms.removeMessage', { room: open!.number }), confirmLabel: t('rooms.remove'), destructive: true }))) return;
    const found = run(removeRoom, hostel.id, open!.number);
    if (found === 'inUse') return setBedProblem(found);
    if (done(found, 'common.saved')) setOpen(null);
  };

  return (
    <Screen title={t('nav.rooms')} subtitle={hostel.name} back maxWidth={860}>
      {chips && <HostelChips value={hostel.id} />}
      <Section title={t('rooms.add')}>
        <Card>
          <Stack>
            <Row wrap align="flex-start">
              {field('floor')}
              {field('from')}
              {field('to')}
              {field('beds')}
            </Row>
            <Text variant="small" color={colors.muted}>
              {t('rooms.hint')}
            </Text>
            {problem && <Banner tone="danger" icon="alert-circle-outline" title={t(`rooms.problem.${problem}`)} />}
            <Button label={t('rooms.add')} icon="add" onPress={add} />
          </Stack>
        </Card>
      </Section>
      {rooms.length === 0 && (
        <Card>
          <EmptyState icon="grid-outline" title={t('hostel.noRooms')} />
        </Card>
      )}
      {floors.map((floor) => {
        const list = rooms.filter((r) => r.floor === floor);
        return (
          <Section key={floor} title={t('common.floor', { floor })}>
            <List>
              {list.map((r, i) => (
                <ListItem
                  key={r.number}
                  title={t('common.room', { room: r.number })}
                  subtitle={t('rooms.counts', { beds: r.beds.length, taken: taken(r) })}
                  onPress={() => {
                    setOpen(r);
                    setCount(String(r.beds.length));
                    setBedProblem(null);
                  }}
                  last={i === list.length - 1}
                />
              ))}
            </List>
          </Section>
        );
      })}
      <Sheet visible={!!open} onClose={() => setOpen(null)} title={open ? t('common.room', { room: open.number }) : ''}>
        <Field label={t('nav.beds')} value={count} onChangeText={editing(() => setBedProblem(null))(setCount)} keyboardType="number-pad" maxLength={2} error={bedProblem ? t(`rooms.problem.${bedProblem}`) : undefined} />
        <Button label={t('common.save')} onPress={saveBeds} />
        <Button label={t('rooms.remove')} variant="ghost" onPress={remove} />
      </Sheet>
    </Screen>
  );
}

export default forRoles({ admin: AdminRooms, warden: WardenRooms });
