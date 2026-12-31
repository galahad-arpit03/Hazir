import { router, useLocalSearchParams } from 'expo-router';

import { INSTITUTION_STATUSES, InstitutionBadge, useTeam } from '@/components/institution';
import { forRoles } from '@/components/roles';
import { Card, Chips, EmptyState, List, ListItem, Screen } from '@/components/ui';
import { institutionCounts } from '@/data/platform';
import type { InstitutionStatus } from '@/data/types';
import { useT } from '@/i18n';

function Institutions() {
  const { db } = useTeam();
  const t = useT();
  const params = useLocalSearchParams<{ show?: string }>();
  const show = INSTITUTION_STATUSES.find((s) => s === params.show) ?? 'all';
  const list = db.institutions.filter((i) => show === 'all' || i.status === show).sort((a, b) => b.appliedAt.localeCompare(a.appliedAt));
  return (
    <Screen title={t('nav.institutions')} maxWidth={860}>
      <Chips<InstitutionStatus | 'all'>
        value={show}
        onChange={(value) => router.setParams({ show: value })}
        options={[{ value: 'all', label: t('common.all') }, ...INSTITUTION_STATUSES.map((value) => ({ value, label: t(`inst.${value}`), count: db.institutions.filter((i) => i.status === value).length }))]}
      />
      {list.length === 0 ? (
        <Card>
          <EmptyState icon="business-outline" title={t('common.nothing')} />
        </Card>
      ) : (
        <List>
          {list.map((i, n) => {
            const counts = institutionCounts(db, i.id);
            return (
              <ListItem
                key={i.id}
                icon="business-outline"
                title={i.name}
                subtitle={`${i.city}${counts.hostels ? ` · ${t('inst.size', { hostels: counts.hostels, students: counts.students })}` : ''}`}
                meta={<InstitutionBadge status={i.status} />}
                onPress={() => router.push(`/institutions/${i.id}`)}
                last={n === list.length - 1}
              />
            );
          })}
        </List>
      )}
    </Screen>
  );
}

export default forRoles({ platform: Institutions });
