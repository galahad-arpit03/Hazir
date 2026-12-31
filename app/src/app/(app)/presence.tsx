import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { AllPresence } from '@/components/admin/presence';
import { forRoles } from '@/components/roles';
import { PRESENCE_LOOK, useEventLine } from '@/components/student';
import { useDesk } from '@/components/warden/desk';
import { StatusCounts } from '@/components/warden/presence-parts';
import { Avatar, Badge, Card, Chips, EmptyState, Field, IconButton, List, ListItem, Screen } from '@/components/ui';
import { useMe } from '@/data/store';
import { STATUSES, presenceBoard, presenceCounts, roomsOf } from '@/data/warden';
import type { PresenceStatus } from '@/data/types';
import { useT } from '@/i18n';
import { call } from '@/lib/phone';

function PresenceBoard() {
  const { db, now, hostel } = useDesk();
  const t = useT();
  const eventLine = useEventLine();
  const params = useLocalSearchParams<{ show?: string }>();
  // Kept in the address, because this screen stays open while links to it change.
  const status = STATUSES.find((s) => s === params.show);
  const setStatus = (show?: PresenceStatus) => router.setParams({ show });
  const [floor, setFloor] = useState('all');
  const [search, setSearch] = useState('');
  const rooms = roomsOf(db, hostel.id);
  const floors = [...new Set(rooms.map((r) => r.floor))].sort();
  const find = search.trim().toLowerCase();
  const rows = presenceBoard(db, hostel.id, now).filter(
    ({ user, ...r }) =>
      (!status || r.status === status) &&
      (floor === 'all' || String(rooms.find((x) => x.number === user.room)?.floor) === floor) &&
      (!find || [user.name, user.room, user.student.rollNo].some((v) => v?.toLowerCase().includes(find))),
  );

  return (
    <Screen title={t('nav.presence')} subtitle={t('board.subtitle')} maxWidth={860} actions={<IconButton icon="download-outline" label={t('nav.headcount')} onPress={() => router.push('/headcount')} />}>
      <StatusCounts counts={presenceCounts(db, hostel.id, now)} selected={status} onPick={(s) => setStatus(s === status ? undefined : s)} />
      <Field icon="search" placeholder={t('common.search')} accessibilityLabel={t('common.search')} value={search} onChangeText={setSearch} />
      <Chips value={floor} onChange={setFloor} options={[{ value: 'all', label: t('board.floors') }, ...floors.map((n) => ({ value: String(n), label: t('common.floor', { floor: n }) }))]} />
      {rows.length === 0 ? (
        <Card>
          <EmptyState icon="people-outline" title={t('common.nothing')} />
        </Card>
      ) : (
        <List>
          {rows.map(({ user, status: s, event }, i) => (
            <ListItem
              key={user.id}
              left={<Avatar name={user.name} />}
              title={`${user.room} · ${user.name}`}
              subtitle={event ? eventLine(event) : t('student.locationOff')}
              right={
                <>
                  <View>
                    <Badge label={t(`presence.${s}`)} tone={PRESENCE_LOOK[s].tone} />
                  </View>
                  <IconButton icon="call-outline" size={36} label={`${t('common.call')} ${user.name}`} onPress={() => call(user.phone)} />
                </>
              }
              onPress={() => router.push(`/students/${user.id}`)}
              chevron={false}
              last={i === rows.length - 1}
            />
          ))}
        </List>
      )}
    </Screen>
  );
}

function AdminPresence() {
  return useMe()?.hostelId === 'all' ? <AllPresence /> : <PresenceBoard />;
}

export default forRoles({ warden: PresenceBoard, admin: AdminPresence });
