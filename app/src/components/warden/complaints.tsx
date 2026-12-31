import { router } from 'expo-router';
import { useState } from 'react';

import { complaintStatus } from '@/data/student';
import { isLate } from '@/data/warden';
import { useT } from '@/i18n';
import { useFormat } from '@/lib/format';
import { colors } from '@/theme';
import { ComplaintBadge } from '../student';
import { Badge, Card, EmptyState, List, ListItem, Screen, Segmented, Stack, Text } from '../ui';
import { useDesk } from './desk';

export function WardenComplaints() {
  const { db, now, hostel } = useDesk();
  const t = useT();
  const f = useFormat();
  const [tab, setTab] = useState<'open' | 'done'>('open');
  const all = db.complaints.filter((c) => c.hostelId === hostel.id).map((c) => ({ c, status: complaintStatus(c, now), late: isLate(db, c, now) }));
  const open = all.filter((x) => x.status !== 'fixed' && x.status !== 'closed');
  // Late ones first, then the oldest.
  const list = (tab === 'open' ? open : all.filter((x) => !open.includes(x))).sort((a, b) => Number(b.late) - Number(a.late) || a.c.createdAt.localeCompare(b.c.createdAt));
  return (
    <Screen title={t('nav.complaints')} back="/home" maxWidth={860}>
      <Segmented
        value={tab}
        onChange={setTab}
        options={[
          { value: 'open', label: t('desk.complaint.open'), count: open.length },
          { value: 'done', label: t('desk.complaint.done') },
        ]}
      />
      {list.length === 0 ? (
        <Card>
          <EmptyState icon="construct-outline" title={t('common.nothing')} />
        </Card>
      ) : (
        <List>
          {list.map(({ c, status, late }, i) => (
            <ListItem
              key={c.id}
              title={`${t(`complaint.cat.${c.category}`)} · ${c.shared ? t('complaint.inShared') : t('common.room', { room: c.room })}`}
              subtitle={c.text}
              meta={
                <Text variant="small" color={colors.muted}>
                  {f.when(c.createdAt)}
                </Text>
              }
              right={
                <Stack gap={4}>
                  {late && <Badge label={t('desk.complaint.late')} tone="danger" icon="alert" />}
                  <ComplaintBadge status={status} />
                </Stack>
              }
              onPress={() => router.push(`/complaints/${c.id}`)}
              last={i === list.length - 1}
            />
          ))}
        </List>
      )}
    </Screen>
  );
}
