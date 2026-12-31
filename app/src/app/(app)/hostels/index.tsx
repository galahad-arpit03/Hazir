import { router } from 'expo-router';
import { useState } from 'react';

import { useOffice } from '@/components/admin/office';
import { forRoles } from '@/components/roles';
import { Button, Card, EmptyState, Field, List, ListItem, Screen, Sheet } from '@/components/ui';
import { createHostel, wardensOf } from '@/data/admin';
import { residentsOf, roomsOf } from '@/data/warden';
import { useT } from '@/i18n';

function Hostels() {
  const { db, run, allHostels } = useOffice();
  const t = useT();
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [problem, setProblem] = useState<'name' | 'nameInUse' | null>(null);
  const add = () => {
    const id = `h-${Date.now().toString(36)}`;
    const found = run(createHostel, id, name);
    if (found) return setProblem(found);
    setAdding(false);
    setName('');
    router.push(`/hostels/${id}`);
  };
  return (
    <Screen title={t('nav.hostels')} maxWidth={860} actions={<Button label={t('hostel.new')} icon="add" size="sm" onPress={() => setAdding(true)} />}>
      {allHostels.length === 0 ? (
        <Card>
          <EmptyState icon="business-outline" title={t('hostel.none')} message={t('hostel.noneHint')} />
        </Card>
      ) : (
        <List>
          {allHostels.map((h, i) => (
            <ListItem
              key={h.id}
              icon="business-outline"
              iconTone="brand"
              title={h.name}
              subtitle={`${t('hostel.counts', { beds: roomsOf(db, h.id).reduce((n, r) => n + r.beds.length, 0), students: residentsOf(db, h.id).length })}\n${wardensOf(db, [h.id]).map((w) => w.name).join(', ') || t('hostel.noWarden')}`}
              onPress={() => router.push(`/hostels/${h.id}`)}
              last={i === allHostels.length - 1}
            />
          ))}
        </List>
      )}
      <Sheet visible={adding} onClose={() => setAdding(false)} title={t('hostel.new')}>
        <Field
          label={t('hostel.name')}
          value={name}
          onChangeText={(v) => {
            setName(v);
            setProblem(null);
          }}
          error={problem ? t(`hostel.problem.${problem}`) : undefined}
          onSubmitEditing={add}
        />
        <Button label={t('common.save')} onPress={add} />
      </Sheet>
    </Screen>
  );
}

export default forRoles({ admin: Hostels });
