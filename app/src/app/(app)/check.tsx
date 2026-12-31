import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { forRoles } from '@/components/coming-soon';
import { MissingPage } from '@/components/missing-page';
import { PhotoPicker } from '@/components/photos';
import { useDesk } from '@/components/warden/desk';
import { Button, Card, Field, Screen, Section, Toggle, useFeedback } from '@/components/ui';
import { checkIn, checkOut, studentsOf } from '@/data/warden';
import { useT } from '@/i18n';
import { ITEMS, itemLabel } from '@/lib/items';

/** One checklist for both ends of a stay, so the two can be compared. */
function CheckInOut() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { db, run, hostel, done } = useDesk();
  const { confirm } = useFeedback();
  const t = useT();
  const user = studentsOf(db, hostel.id).find((u) => u.id === id && u.student.stage !== 'left');
  const leaving = user?.student.stage === 'living';
  const items = leaving ? user.student.items : Object.keys(ITEMS);
  const [ticked, setTicked] = useState<string[]>(leaving ? [] : items);
  const [note, setNote] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);
  const [error, setError] = useState('');
  if (!user) return <MissingPage />;

  const save = async () => {
    const input = { items: ticked, note, photos };
    if (leaving) {
      if (items.some((i) => !ticked.includes(i)) && !note.trim()) return setError(t('check.missing'));
      if (!(await confirm({ title: t('check.outTitle', { name: user.name }), message: t('check.outMessage'), confirmLabel: t('student.checkOut'), destructive: true }))) return;
    }
    const problem = leaving ? run(checkOut, id, input) : run(checkIn, id, input);
    if (done(problem, leaving ? 'check.outDone' : 'check.inDone')) router.dismissTo(`/students/${id}`);
  };

  return (
    <Screen title={t(leaving ? 'student.checkOut' : 'student.checkIn')} subtitle={`${user.name} · ${t('bed.title', { room: user.room ?? '', bed: user.student.bed })}`} back maxWidth={720}>
      <Section title={t(leaving ? 'check.itemsBack' : 'check.items')}>
        <Card>
          {items.map((item) => (
            <Toggle key={item} label={itemLabel(t, item)} value={ticked.includes(item)} onChange={(on) => setTicked((old) => (on ? [...old, item] : old.filter((x) => x !== item)))} />
          ))}
        </Card>
      </Section>
      <Section title={t('check.condition')}>
        <Card style={{ gap: 12 }}>
          <Field
            label={t('common.note')}
            hint={t('check.conditionHint')}
            value={note}
            onChangeText={(v) => {
              setNote(v);
              setError('');
            }}
            error={error}
            multiline
          />
          <PhotoPicker photos={photos} onChange={setPhotos} />
        </Card>
      </Section>
      <Button label={t(leaving ? 'student.checkOut' : 'student.checkIn')} size="lg" variant={leaving ? 'danger' : 'primary'} onPress={save} />
    </Screen>
  );
}

export default forRoles({ warden: CheckInOut });
