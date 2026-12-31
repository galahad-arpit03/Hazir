import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { forRoles } from '@/components/coming-soon';
import { useDesk } from '@/components/warden/desk';
import { Avatar, Badge, Button, Card, Chips, EmptyState, Field, List, ListItem, Screen, Section, useFeedback } from '@/components/ui';
import { cancelInvitation, pendingInvitations, studentsOf, waitingPhoneChanges } from '@/data/warden';
import { useT } from '@/i18n';

const FILTERS = ['living', 'expected', 'left', 'phone'] as const;
type Filter = (typeof FILTERS)[number];

function StudentList() {
  const { db, run, now, hostel, done } = useDesk();
  const { confirm } = useFeedback();
  const t = useT();
  const params = useLocalSearchParams<{ show?: string }>();
  // Kept in the address, because this screen stays open while links to it change.
  const filter = FILTERS.find((x) => x === params.show) ?? 'living';
  const setFilter = (show: Filter) => router.setParams({ show });
  const [search, setSearch] = useState('');
  const all = studentsOf(db, hostel.id);
  const phoneIds = new Set(waitingPhoneChanges(db, hostel.id).map((p) => p.userId));
  const matches = (u: (typeof all)[number], x: Filter) => (x === 'phone' ? phoneIds.has(u.id) : u.student.stage === x);
  const find = search.trim().toLowerCase();
  const list = all.filter((u) => matches(u, filter) && (!find || [u.name, u.room, u.student.rollNo].some((v) => v?.toLowerCase().includes(find))));
  const invited = filter === 'expected' ? pendingInvitations(db, hostel.id, now) : [];

  return (
    <Screen title={t('nav.students')} back="/home" maxWidth={860} actions={<Button label={t('nav.addStudent')} icon="add" size="sm" onPress={() => router.push('/students/new')} />}>
      <Field icon="search" placeholder={t('common.search')} accessibilityLabel={t('common.search')} value={search} onChangeText={setSearch} />
      <Chips
        value={filter}
        onChange={setFilter}
        options={FILTERS.filter((x) => x !== 'phone' || phoneIds.size > 0).map((value) => ({
          value,
          label: value === 'phone' ? t('recover.newPhone') : t(`student.stage.${value}`),
          count: all.filter((u) => matches(u, value)).length,
        }))}
      />
      {list.length === 0 ? (
        <Card>
          <EmptyState icon="school-outline" title={t('common.nothing')} />
        </Card>
      ) : (
        <List>
          {list.map((u, i) => (
            <ListItem
              key={u.id}
              left={<Avatar name={u.name} />}
              title={u.name}
              subtitle={[u.room && t('common.room', { room: u.room }), u.student.rollNo, u.student.course].filter(Boolean).join(' · ')}
              right={u.student.under18 ? <Badge label={t('student.under18')} tone="warning" /> : undefined}
              onPress={() => router.push(`/students/${u.id}`)}
              last={i === list.length - 1}
            />
          ))}
        </List>
      )}
      {invited.length > 0 && (
        <Section title={t('student.invited')}>
          <List>
            {invited.map((inv, i) => (
              <ListItem
                key={inv.code}
                left={<Avatar name={inv.name} />}
                title={inv.name}
                subtitle={`${t('bed.title', { room: inv.room ?? '', bed: inv.student?.bed ?? '' })} · ${inv.code}`}
                right={
                  <Button
                    label={t('common.cancel')}
                    size="sm"
                    variant="ghost"
                    accessibilityLabel={`${t('add.cancel')}: ${inv.name}`}
                    onPress={async () => {
                      if (await confirm({ title: t('add.cancel'), message: t('add.cancelMessage'), confirmLabel: t('add.cancel'), cancelLabel: t('leave.keep'), destructive: true })) done(run(cancelInvitation, inv.code));
                    }}
                  />
                }
                last={i === invited.length - 1}
              />
            ))}
          </List>
        </Section>
      )}
    </Screen>
  );
}

export default forRoles({ warden: StudentList });
