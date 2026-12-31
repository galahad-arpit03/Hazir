import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { forRoles } from '@/components/roles';
import { BED_TONE, useDesk } from '@/components/warden/desk';
import { Badge, Button, Card, Chips, Row, Screen, Section, Sheet, Stack, Text } from '@/components/ui';
import { approveSwap, bedStatus, rejectRoomRequest, roomsOf, setBedBlocked, waitingRoomRequests, type BedStatus } from '@/data/warden';
import type { Bed } from '@/components/warden/bed-picker';
import { useT } from '@/i18n';
import { colors, radius, space, tones } from '@/theme';

const KINDS: BedStatus[] = ['vacant', 'reserved', 'occupied', 'blocked'];

function BedMap() {
  const { db, run, now, me, hostel, done } = useDesk();
  const t = useT();
  const [show, setShow] = useState<BedStatus | 'all'>('all');
  const [open, setOpen] = useState<Bed | null>(null);
  const rooms = roomsOf(db, hostel.id).map((r) => ({ ...r, list: r.beds.map((bed) => ({ bed, ...bedStatus(db, hostel.id, r.number, bed, now) })) }));
  const beds = rooms.flatMap((r) => r.list);
  const floors = [...new Set(rooms.map((r) => r.floor))].sort();
  const requests = waitingRoomRequests(db, hostel.id);
  const person = (id?: string) => db.users.find((u) => u.id === id);
  const selected = open && bedStatus(db, hostel.id, open.room, open.bed, now);

  return (
    <Screen title={t('nav.beds')} back="/home" maxWidth={1080} actions={(me.role === 'admin' || hostel.wardensSetRooms) && <Button label={t('nav.rooms')} icon="grid-outline" size="sm" variant="soft" onPress={() => router.push(`/rooms?hostel=${hostel.id}`)} />}>
      <Chips value={show} onChange={setShow} options={[{ value: 'all', label: t('common.all'), count: beds.length }, ...KINDS.map((value) => ({ value, label: t(`bed.${value}`), count: beds.filter((b) => b.status === value).length }))]} />

      {requests.length > 0 && (
        <Section title={t('bed.requests')}>
          {requests.map((r) => {
            const [a, b] = [person(r.userId), person(r.otherId)];
            return (
              <Card key={r.id}>
                <Stack>
                  <Text variant="bodyStrong">
                    {r.kind === 'swap'
                      ? t('bed.swap', { a: a?.name ?? '', roomA: a?.room ?? '', b: b?.name ?? '', roomB: b?.room ?? '' })
                      : t('bed.change', { name: a?.name ?? '', room: a?.room ?? '' })}
                  </Text>
                  <Text variant="small">{r.reason}</Text>
                  <Row>
                    {r.kind === 'swap' ? (
                      <Button label={t('common.approve')} size="sm" onPress={() => done(run(approveSwap, r.id), 'common.saved')} />
                    ) : (
                      <Button label={t('bed.choose')} size="sm" onPress={() => router.push(`/allot?id=${r.userId}`)} />
                    )}
                    <Button label={t('common.reject')} size="sm" variant="secondary" onPress={() => done(run(rejectRoomRequest, r.id), 'common.saved')} />
                  </Row>
                </Stack>
              </Card>
            );
          })}
        </Section>
      )}

      {floors.map((floor) => {
        const shown = rooms.filter((r) => r.floor === floor && (show === 'all' || r.list.some((b) => b.status === show)));
        return (
          shown.length > 0 && (
            <Section key={floor} title={t('common.floor', { floor })}>
              <Row wrap align="stretch" gap={space.md}>
                {shown.map((r) => (
                  <Card key={r.number} style={{ flexGrow: 1, flexBasis: 230, maxWidth: 420 }}>
                    <Stack gap={space.sm}>
                      <Text variant="h3">{t('common.room', { room: r.number })}</Text>
                      {r.list.map((b) => {
                        const tone = tones[BED_TONE[b.status as BedStatus]];
                        return (
                          <Pressable
                            key={b.bed}
                            accessibilityRole="button"
                            accessibilityLabel={`${t('bed.title', { room: r.number, bed: b.bed })}, ${t(`bed.${b.status as BedStatus}`)}${b.name ? `, ${b.name}` : ''}`}
                            onPress={() => (b.userId ? router.push(`/students/${b.userId}`) : setOpen({ room: r.number, bed: b.bed }))}
                            style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, padding: space.sm, borderRadius: radius.sm, backgroundColor: tone.bg, opacity: show === 'all' || b.status === show ? 1 : 0.35 }}>
                            <Text variant="bodyStrong" color={tone.fg}>
                              {b.bed}
                            </Text>
                            <View style={{ flex: 1 }}>
                              <Text variant="small" color={colors.ink} numberOfLines={1}>
                                {b.name ?? t(`bed.${b.status as BedStatus}`)}
                              </Text>
                            </View>
                            {b.name && b.status === 'reserved' && <Badge label={t('bed.reserved')} tone="info" />}
                          </Pressable>
                        );
                      })}
                    </Stack>
                  </Card>
                ))}
              </Row>
            </Section>
          )
        );
      })}

      <Sheet visible={!!open} onClose={() => setOpen(null)} title={open ? t('bed.title', { room: open.room, bed: open.bed }) : ''}>
        {open && selected && selected.status !== 'missing' && (
          <>
            <Badge label={t(`bed.${selected.status}`)} tone={BED_TONE[selected.status]} />
            {selected.name && <Text>{`${selected.name} · ${t('student.invited')}`}</Text>}
            {selected.status === 'vacant' && (
              <>
                <Button
                  label={t('nav.addStudent')}
                  icon="person-add-outline"
                  onPress={() => {
                    setOpen(null);
                    router.push(`/students/new?room=${open.room}&bed=${open.bed}`);
                  }}
                />
                <Button label={t('bed.block')} variant="secondary" onPress={() => done(run(setBedBlocked, open.room, open.bed, true)) && setOpen(null)} />
              </>
            )}
            {selected.status === 'blocked' && <Button label={t('bed.unblock')} onPress={() => done(run(setBedBlocked, open.room, open.bed, false)) && setOpen(null)} />}
          </>
        )}
      </Sheet>
    </Screen>
  );
}

export default forRoles({ warden: BedMap });
