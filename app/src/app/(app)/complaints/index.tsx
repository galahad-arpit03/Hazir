import { router } from 'expo-router';
import { useState } from 'react';

import { forRoles } from '@/components/coming-soon';
import { ComplaintBadge, useStudent } from '@/components/student';
import { Button, Card, EmptyState, List, ListItem, Screen, Segmented } from '@/components/ui';
import { WardenComplaints } from '@/components/warden/complaints';
import { complaintStatus, visibleComplaints } from '@/data/student';
import { useT } from '@/i18n';
import { useFormat } from '@/lib/format';

function MyComplaints() {
  const { db, id, now } = useStudent();
  const t = useT();
  const f = useFormat();
  const [tab, setTab] = useState<'mine' | 'shared'>('mine');
  const list = visibleComplaints(db, id).filter((c) => (tab === 'mine' ? c.userId === id : c.shared));

  return (
    <Screen title={t('nav.complaints')} back="/home" maxWidth={720} actions={<Button label={t('complaint.new')} icon="add" size="sm" onPress={() => router.push('/complaints/new')} />}>
      <Segmented
        value={tab}
        onChange={setTab}
        options={[
          { value: 'mine', label: t('complaint.mine') },
          { value: 'shared', label: t('complaint.shared') },
        ]}
      />
      {list.length === 0 ? (
        <Card>
          <EmptyState icon="construct-outline" title={t('complaint.empty')} />
        </Card>
      ) : (
        <List>
          {list.map((c, i) => (
            <ListItem
              key={c.id}
              title={t(`complaint.cat.${c.category}`)}
              subtitle={`${c.text}\n${f.when(c.createdAt)}`}
              right={<ComplaintBadge status={complaintStatus(c, now)} />}
              onPress={() => router.push(`/complaints/${c.id}`)}
              last={i === list.length - 1}
            />
          ))}
        </List>
      )}
    </Screen>
  );
}

export default forRoles({ student: MyComplaints, warden: WardenComplaints });
