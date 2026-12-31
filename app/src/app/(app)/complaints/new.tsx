import { router } from 'expo-router';
import { useState } from 'react';

import { forRoles } from '@/components/coming-soon';
import { PhotoPicker } from '@/components/photos';
import { useStudent } from '@/components/student';
import { Banner, Button, Card, Chips, ChoiceList, Field, Screen, Section, Stack, useFeedback } from '@/components/ui';
import { raiseComplaint } from '@/data/student';
import { COMPLAINT_CATEGORIES, type ComplaintCategory } from '@/data/types';
import { useT } from '@/i18n';

function NewComplaint() {
  const { run, user } = useStudent();
  const { toast } = useFeedback();
  const t = useT();
  const [category, setCategory] = useState<ComplaintCategory>('electrical');
  const [place, setPlace] = useState<'room' | 'shared'>('room');
  const [text, setText] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);
  const [error, setError] = useState('');

  const submit = () => {
    if (run(raiseComplaint, { category, text, shared: place === 'shared', photos })) return setError(t('complaint.textError'));
    toast(t('complaint.sent'));
    router.dismissTo('/complaints');
  };

  return (
    <Screen title={t('complaint.new')} back="/complaints" maxWidth={720}>
      <Section title={t('complaint.category')}>
        <Chips value={category} onChange={setCategory} options={COMPLAINT_CATEGORIES.map((value) => ({ value, label: t(`complaint.cat.${value}`) }))} />
      </Section>
      <Section title={t('complaint.where')}>
        <ChoiceList
          value={place}
          onChange={setPlace}
          options={[
            { value: 'room', label: t('complaint.inRoom', { room: user.room ?? '' }), description: t('complaint.inRoomHint'), icon: 'bed-outline' },
            { value: 'shared', label: t('complaint.inShared'), description: t('complaint.inSharedHint'), icon: 'people-outline' },
          ]}
        />
      </Section>
      <Card>
        <Stack>
          <Field
            label={t('complaint.text')}
            value={text}
            onChangeText={(v) => {
              setText(v);
              setError('');
            }}
            error={error}
            multiline
          />
          <PhotoPicker photos={photos} onChange={setPhotos} />
        </Stack>
      </Card>
      <Banner tone="neutral" icon="shield-outline" title={t('complaint.privateHint')} action={<Button label={t('complaint.privateLink')} size="sm" variant="ghost" onPress={() => router.push('/private-report')} />} />
      <Button label={t('complaint.submit')} size="lg" onPress={submit} />
    </Screen>
  );
}

export default forRoles({ student: NewComplaint });
