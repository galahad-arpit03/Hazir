import { router } from 'expo-router';
import { useState } from 'react';

import { useOffice } from '@/components/admin/office';
import { forRoles } from '@/components/roles';
import { Badge, Card, EmptyState, List, ListItem, Screen, Segmented } from '@/components/ui';
import { isUnanswered, reportsOf } from '@/data/admin';
import { useT } from '@/i18n';
import { useFormat } from '@/lib/format';

function PrivateReports() {
  const { db, hostels } = useOffice();
  const t = useT();
  const f = useFormat();
  const [tab, setTab] = useState<'open' | 'closed'>('open');
  const all = reportsOf(db, hostels.map((h) => h.id));
  // Unanswered first.
  const list = all.filter((r) => !!r.closed === (tab === 'closed')).sort((a, b) => Number(isUnanswered(b)) - Number(isUnanswered(a)));
  return (
    <Screen title={t('nav.privateReports')} subtitle={t('private.subtitle')} maxWidth={860}>
      <Segmented
        value={tab}
        onChange={setTab}
        options={[
          { value: 'open', label: t('desk.complaint.open'), count: all.filter((r) => !r.closed).length },
          { value: 'closed', label: t('private.closed') },
        ]}
      />
      {list.length === 0 ? (
        <Card>
          <EmptyState icon="shield-checkmark-outline" title={t('common.nothing')} />
        </Card>
      ) : (
        <List>
          {list.map((r, i) => (
            <ListItem
              key={r.id}
              icon="shield-outline"
              iconTone={isUnanswered(r) ? 'danger' : 'neutral'}
              title={t(`report.kind.${r.kind}`)}
              subtitle={`${hostels.find((h) => h.id === r.hostelId)?.name} · ${f.when(r.at)}`}
              meta={isUnanswered(r) && <Badge label={t('private.unanswered')} tone="danger" />}
              onPress={() => router.push(`/private-reports/${r.id}`)}
              last={i === list.length - 1}
            />
          ))}
        </List>
      )}
    </Screen>
  );
}

export default forRoles({ admin: PrivateReports });
